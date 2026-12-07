"use server";

// Server actions for a failed ad card (spec §1.6): Retry and Dismiss. They
// run as the visitor, so RLS applies.
import { imagesUsedToday } from "@/lib/briefs/generate";
import { startAdJobs, startJobs, type JobInput } from "@/lib/jobs/start";
import { LIMITS } from "@/lib/limits";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

/**
 * Retry on a failed card (spec §1.6, §4.4): a fresh job with a fresh time
 * budget. A failed first draw starts a new generate from the brief as it is
 * now; a failed later job (an edit, E7) reruns that job's kind and input.
 */
export async function retryAd(adId: string): Promise<Result> {
  const supabase = await createClient();
  const { data: ad } = await supabase.from("ads").select("id, status, current_version_id, rejected_at").eq("id", adId).maybeSingle();
  if (!ad) return { ok: false, error: "Ad not found." };
  if (ad.rejected_at) return { ok: false, error: "This ad is rejected. Restore it first." };
  if (ad.status !== "failed") return { ok: false, error: "This ad isn't failed." };

  const used = await imagesUsedToday(supabase);
  if (used >= LIMITS.imagesPerOwnerPerDay) {
    return { ok: false, error: `You've hit today's demo limit of ${LIMITS.imagesPerOwnerPerDay} images.` };
  }

  // Back to "Waiting…" for a first draw; an ad with an image keeps showing it.
  const { data: moved } = await supabase
    .from("ads")
    .update(ad.current_version_id ? { error: null } : { status: "queued", error: null })
    .eq("id", adId)
    .eq("status", "failed")
    .select("id");
  if (!moved?.length) return { ok: false, error: "This ad is already being retried." };

  const { data: lastJob } = await supabase
    .from("jobs")
    .select("kind, input")
    .eq("ad_id", adId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { failed } =
    // A later job (an edit, or a regenerate with its rewritten brief, E8)
    // reruns as it was; a failed first draw starts from the brief as it is now.
    lastJob && lastJob.kind !== "generate"
      ? await startJobs(supabase, [{ ad_id: adId, kind: lastJob.kind, input: lastJob.input as unknown as JobInput }])
      : await startAdJobs(supabase, [adId]);
  return failed.length ? { ok: false, error: "We couldn't start the retry. Try again." } : { ok: true };
}

/**
 * Dismiss on a failed edit (spec §1.6): the previous image stays current
 * and the card goes back to ready.
 */
export async function dismissAdError(adId: string): Promise<Result> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ads")
    .update({ status: "ready", error: null })
    .eq("id", adId)
    .eq("status", "failed")
    .not("current_version_id", "is", null)
    .select("id");
  return data?.length ? { ok: true } : { ok: false, error: "Nothing to dismiss." };
}
