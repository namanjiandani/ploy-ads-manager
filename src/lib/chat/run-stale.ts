// Runs stuck in `briefing` (spec §2.4, §4.1, #191). A run leaves `briefing`
// only inside the run agent's writeBriefs. If the turn ends without calling
// it (the model replied in text, or the chat model failed) or the instance
// died mid-turn, the run would show "The agent is writing briefs…" forever.
// Both ways out move it to `review` with no briefs; the editor then shows
// the product with Retry, the same path as a failed write. A run whose first
// message never went out at all is a phantom and is cancelled (#273).
import "server-only";
import { LIMITS } from "@/lib/limits";
import { sweepChoice } from "./briefing-sweep";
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
 * The `briefing` sweep, like the job sweep (spec §5.3, §2.4, #273): of this
 * brand's `briefing` runs older than `LIMITS.run.phantomMs`, one with no chat
 * message at all is a phantom (its first message never went out) and is
 * cancelled silently; one whose run and newest message are both older than
 * `LIMITS.run.briefingStaleMs` has no live turn and moves to `review` (Retry).
 * One read when the brand has none. Runs as the visitor (RLS applies).
 * Returns how many runs moved.
 */
export async function sweepStaleBriefing(supabase: Supabase, brandId: string): Promise<number> {
  const cutoff = new Date(Date.now() - LIMITS.run.phantomMs).toISOString();
  const { data: runs, error } = await supabase
    .from("ad_runs")
    .select("id, created_at, updated_at, chats(chat_messages(updated_at))")
    .eq("brand_id", brandId)
    .eq("status", "briefing")
    .lt("created_at", cutoff);
  if (error) {
    console.error("[run] stale read failed", error);
    return 0;
  }
  if (!runs?.length) return 0;

  const { cancel, review } = sweepChoice(
    runs.map((r) => ({
      id: r.id,
      created_at: r.created_at,
      updated_at: r.updated_at,
      messageTimes: r.chats?.chat_messages.map((m) => m.updated_at) ?? [],
    })),
    Date.now(),
  );
  // Conditional on `briefing`, so a turn that wrote its briefs meanwhile wins.
  const [cancelled, moved] = await Promise.all([
    cancel.length ? supabase.from("ad_runs").update({ status: "cancelled" }).in("id", cancel).eq("status", "briefing").select("id") : null,
    review.length ? supabase.from("ad_runs").update({ status: "review" }).in("id", review).eq("status", "briefing").select("id") : null,
  ]);
  const n = (cancelled?.data?.length ?? 0) + (moved?.data?.length ?? 0);
  if (cancelled?.data?.length) console.warn(`[run] cancelled ${cancelled.data.length} phantom briefing runs in ${brandId}`);
  if (moved?.data?.length) console.warn(`[run] marked ${moved.data.length} stale briefing runs for review in ${brandId}`);
  return n;
}
