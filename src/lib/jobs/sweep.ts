// The stale sweep (spec §5.3): `after()` is best-effort, so a job whose
// instance died never finishes. Any `queued` or `running` job with no
// heartbeat for 330 s is marked failed, and its ad becomes a failed card
// with Retry instead of "Drawing…" forever.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LIMITS } from "@/lib/limits";
import type { Database } from "@/lib/supabase/database.types";

export const TOO_LONG = "This took too long.";

/**
 * Runs with the visitor's client (workspace load, RLS applies) or the admin
 * client (job start). Always filtered by `ownerId`, so the admin client
 * never touches another visitor's rows.
 */
export async function sweepStaleJobs(supabase: SupabaseClient<Database>, ownerId: string): Promise<number> {
  const cutoff = new Date(Date.now() - LIMITS.job.staleAfterMs).toISOString();
  const { data: stale, error } = await supabase
    .from("jobs")
    .select("id, ad_id")
    .eq("owner_id", ownerId)
    .in("status", ["queued", "running"])
    .or(`heartbeat_at.lt.${cutoff},and(heartbeat_at.is.null,created_at.lt.${cutoff})`);
  if (error) {
    console.error("[sweep] read failed", error);
    return 0;
  }
  if (!stale?.length) return 0;

  // Conditional on the status, so a job that finished meanwhile is left alone.
  const { data: failed } = await supabase
    .from("jobs")
    .update({ status: "failed", error: TOO_LONG, finished_at: new Date().toISOString() })
    .in(
      "id",
      stale.map((j) => j.id),
    )
    .in("status", ["queued", "running"])
    .select("ad_id");
  const adIds = [...new Set((failed ?? []).map((j) => j.ad_id))];
  if (!adIds.length) return 0;

  // An ad with another live job (a Retry started since) keeps its state.
  const { data: live } = await supabase.from("jobs").select("ad_id").in("ad_id", adIds).in("status", ["queued", "running"]);
  const busy = new Set((live ?? []).map((j) => j.ad_id));
  const toFail = adIds.filter((id) => !busy.has(id));
  if (toFail.length) {
    await supabase
      .from("ads")
      .update({ status: "failed", error: TOO_LONG })
      .in("id", toFail)
      .eq("owner_id", ownerId)
      .in("status", ["queued", "generating", "checking_text"]);
  }
  console.warn(`[sweep] marked ${failed?.length ?? 0} stale jobs failed for ${ownerId}`);
  return failed?.length ?? 0;
}
