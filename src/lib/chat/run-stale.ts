// Runs stuck in `briefing` (spec §2.4, §4.1, #191). A run leaves `briefing`
// only inside the run agent's writeBriefs. If the turn ends without calling
// it (the model replied in text, or the chat model failed) or the instance
// died mid-turn, the run would show "The agent is writing briefs…" forever.
// Both ways out move it to `review` with no briefs; the editor then shows
// the product with Retry, the same path as a failed write.
import "server-only";
import { LIMITS } from "@/lib/limits";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * After a run session's turn ended: a run still `briefing` didn't get its
 * briefs written this turn, so it moves to `review`. Conditional on the
 * status, so a write that landed (already `review`) is left alone.
 */
export async function settleBriefing(supabase: Supabase, runId: string): Promise<void> {
  const { data, error } = await supabase.from("ad_runs").update({ status: "review" }).eq("id", runId).eq("status", "briefing").select("id");
  if (error) console.error("[run] settle briefing failed", error);
  else if (data?.length) console.warn(`[run] ${runId}: turn ended without writeBriefs, moved to review`);
}

/**
 * The stale rule, like the job sweep (spec §5.3): a `briefing` run of this
 * brand whose row and newest chat message are both older than
 * `LIMITS.run.briefingStaleMs` has no live turn, so it moves to `review`.
 * Runs as the visitor (RLS applies). Returns how many runs moved.
 */
export async function sweepStaleBriefing(supabase: Supabase, brandId: string): Promise<number> {
  const cutoff = new Date(Date.now() - LIMITS.run.briefingStaleMs).toISOString();
  const { data: runs, error } = await supabase
    .from("ad_runs")
    .select("id")
    .eq("brand_id", brandId)
    .eq("status", "briefing")
    .lt("updated_at", cutoff);
  if (error) {
    console.error("[run] stale read failed", error);
    return 0;
  }
  if (!runs?.length) return 0;

  // A run whose chat had a message since the cutoff may still have a turn running.
  const { data: chats } = await supabase.from("chats").select("id, run_id").in("run_id", runs.map((r) => r.id));
  const { data: recent } = chats?.length
    ? await supabase.from("chat_messages").select("chat_id").in("chat_id", chats.map((c) => c.id)).gte("updated_at", cutoff)
    : { data: [] };
  const live = new Set((recent ?? []).map((m) => m.chat_id));
  const busy = new Set((chats ?? []).filter((c) => live.has(c.id)).map((c) => c.run_id));
  const stale = runs.map((r) => r.id).filter((id) => !busy.has(id));
  if (!stale.length) return 0;

  const { data: moved } = await supabase
    .from("ad_runs")
    .update({ status: "review" })
    .in("id", stale)
    .eq("status", "briefing")
    .lt("updated_at", cutoff)
    .select("id");
  if (moved?.length) console.warn(`[run] marked ${moved.length} stale briefing runs for review in ${brandId}`);
  return moved?.length ?? 0;
}
