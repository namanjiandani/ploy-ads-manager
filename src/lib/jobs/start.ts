// How a job starts (spec §5.1): the caller inserts a `jobs` row per ad and
// POSTs `/api/jobs/run` for each, in parallel, awaiting only the 202. Each
// call is its own function invocation with its own 300 s budget (D1.6).
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import type { ArtDirectionPlan } from "@/lib/briefs/art-direction-rules";
import { toPlacement, type AdPlacement } from "@/lib/placement";
import type { Database, Json, Tables } from "@/lib/supabase/database.types";

type JsonValue = NonNullable<Json>;

type Kind = Database["public"]["Enums"]["job_kind"];

/** `jobs.input` (spec §3.2). */
export type JobInput = {
  brief_snapshot: BriefSnapshot;
  instruction?: string;
  source_version_id?: string | null;
  /** The `feedback` row behind an edit; the new version points back to it (spec §3.2). */
  feedback_id?: string | null;
};
export type BriefSnapshot = Pick<
  Tables<"briefs">,
  "id" | "angle" | "headline" | "cta" | "show_price" | "scene" | "reference_image_url" | "product_id"
> & {
  /** The run's placement when the job started (spec §6.3, #231); edits copy it with the snapshot. Missing on older rows: the run's. */
  placement?: AdPlacement;
  /**
   * The brief's art-direction plan (Track 5), when art direction ran before
   * the job. Edits copy it with the snapshot and a regenerate keeps it (minus
   * its scene), so the ad keeps its look. Missing: image_generate@3.
   */
  art_direction?: ArtDirectionPlan | null;
};
const SNAPSHOT_COLUMNS = "id, angle, headline, cta, show_price, scene, reference_image_url, product_id" as const;

export const COULD_NOT_START = "We couldn't start this ad. Try again.";

/**
 * Starts one `generate` job per ad, with the ad's brief as it is now. Runs
 * as the visitor (RLS applies; `jobs.owner_id` defaults to them). An ad
 * whose job can't be started is marked failed with Retry; the rest go ahead
 * (spec §4.2).
 */
export async function startAdJobs(
  supabase: SupabaseClient<Database>,
  adIds: string[],
  kind: Kind = "generate",
  /** Brief id → its art-direction plan (Track 5); briefs without one draw with image_generate@3. */
  artDirection?: Map<string, ArtDirectionPlan>,
): Promise<{ started: string[]; failed: string[] }> {
  if (!adIds.length) return { started: [], failed: [] };
  const { data: ads, error } = await supabase
    .from("ads")
    .select(`id, current_version_id, briefs(${SNAPSHOT_COLUMNS}), ad_runs(placement)`)
    .in("id", adIds);
  if (error || !ads) {
    console.error("[jobs] loading ads failed", error);
    await markFailed(supabase, adIds);
    return { started: [], failed: adIds };
  }

  const rows = ads
    .filter((a) => a.briefs)
    .map((a) => ({
      ad_id: a.id,
      kind,
      input: {
        brief_snapshot: {
          ...a.briefs!,
          placement: toPlacement(a.ad_runs?.placement),
          ...(artDirection?.get(a.briefs!.id) ? { art_direction: artDirection.get(a.briefs!.id) } : {}),
        },
        source_version_id: a.current_version_id,
      } satisfies JobInput,
    }));
  const result = await startJobs(supabase, rows);
  const missing = adIds.filter((id) => !rows.some((r) => r.ad_id === id));
  if (missing.length) await markFailed(supabase, missing);
  return { started: result.started, failed: [...result.failed, ...missing] };
}

/**
 * Inserts the `jobs` rows and calls the job route for each, in parallel.
 * Used directly by Retry of a later job (an edit), which reruns its input.
 */
export async function startJobs(
  supabase: SupabaseClient<Database>,
  rows: { ad_id: string; kind: Kind; input: JobInput }[],
): Promise<{ started: string[]; failed: string[]; jobIds: Record<string, string> }> {
  const adIds = rows.map((r) => r.ad_id);
  if (!rows.length) return { started: [], failed: [], jobIds: {} };
  const { data: jobs, error: insertError } = await supabase
    .from("jobs")
    .insert(rows.map((r) => ({ ...r, input: r.input as unknown as JsonValue })))
    .select("id, ad_id");
  if (insertError || !jobs) {
    console.error("[jobs] insert failed", insertError);
    await markFailed(supabase, adIds);
    return { started: [], failed: adIds, jobIds: {} };
  }

  const origin = await requestOrigin();
  const results = await Promise.all(jobs.map(async (j) => ({ ...j, ok: await callRunRoute(origin, j.id) })));
  const failedJobs = results.filter((r) => !r.ok);
  if (failedJobs.length) {
    await supabase
      .from("jobs")
      .update({ status: "failed", error: "The job route didn't answer.", finished_at: new Date().toISOString() })
      .in(
        "id",
        failedJobs.map((r) => r.id),
      )
      .eq("status", "queued");
    await markFailed(
      supabase,
      failedJobs.map((r) => r.ad_id),
    );
  }
  return {
    started: results.filter((r) => r.ok).map((r) => r.ad_id),
    failed: failedJobs.map((r) => r.ad_id),
    /** Ad id → its new job's id, for the jobs that started. */
    jobIds: Object.fromEntries(results.filter((r) => r.ok).map((r) => [r.ad_id, r.id])),
  };
}

/**
 * One POST to the job route. A 202 (claimed) or 200 (already claimed) means
 * it's running. Waits for that answer only, which takes well under a second.
 */
async function callRunRoute(origin: string, jobId: string): Promise<boolean> {
  const secret = process.env.JOB_SECRET;
  if (!secret) {
    console.error("[jobs] JOB_SECRET is not set");
    return false;
  }
  const h: Record<string, string> = { "content-type": "application/json", "x-job-secret": secret };
  // Previews behind Vercel Deployment Protection (spec §5.1, §6.5).
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  if (bypass) h["x-vercel-protection-bypass"] = bypass;
  try {
    const res = await fetch(`${origin}/api/jobs/run`, {
      method: "POST",
      headers: h,
      body: JSON.stringify({ jobId }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (res.status === 202 || res.status === 200) return true;
    console.error(`[jobs] run route answered ${res.status} for ${jobId}: ${(await res.text()).slice(0, 200)}`);
    return false;
  } catch (error) {
    console.error(`[jobs] run route call failed for ${jobId}`, error);
    return false;
  }
}

/** The origin this request came in on (spec §5.1), so a preview calls its own deployment. */
async function requestOrigin(): Promise<string> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // Not inside a request (shouldn't happen: every caller is an action or a route).
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

async function markFailed(supabase: SupabaseClient<Database>, adIds: string[]) {
  if (!adIds.length) return;
  await supabase.from("ads").update({ status: "failed", error: COULD_NOT_START }).in("id", adIds);
}
