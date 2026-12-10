// The choice behind the `briefing` sweep (spec §2.4, #191, #273), kept apart
// from run-stale.ts (server-only) so it can be unit tested.
import { LIMITS } from "../limits.ts";

export type BriefingRun = {
  id: string;
  created_at: string;
  updated_at: string;
  /** `updated_at` of every message in the run's chat. */
  messageTimes: string[];
};

/**
 * Which `briefing` runs to close, as of `now`:
 * - cancel: no chat message at all and older than `LIMITS.run.phantomMs`.
 *   Its first message never went out, so nothing was ever asked (a phantom).
 * - review: it has messages, but neither the run nor its newest message
 *   changed in `LIMITS.run.briefingStaleMs`: the turn died without writing
 *   briefs, so it opens with Retry.
 */
export function sweepChoice(runs: BriefingRun[], now: number): { cancel: string[]; review: string[] } {
  const cancel: string[] = [];
  const review: string[] = [];
  for (const r of runs) {
    if (!r.messageTimes.length) {
      if (now - Date.parse(r.created_at) > LIMITS.run.phantomMs) cancel.push(r.id);
      continue;
    }
    const newest = Math.max(Date.parse(r.updated_at), ...r.messageTimes.map((t) => Date.parse(t)));
    if (now - newest > LIMITS.run.briefingStaleMs) review.push(r.id);
  }
  return { cancel, review };
}
