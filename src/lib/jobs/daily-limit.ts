// The daily image limit (spec §6.4): a spend guard for anonymous visitors.
import "server-only";
import { LIMITS } from "@/lib/limits";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Images this visitor can still start before midnight UTC: each draw, retry or edit is one job. RLS scopes it to them. */
export async function imagesLeftToday(supabase: Supabase): Promise<number> {
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);
  const since = midnight.toISOString();
  const [jobs, deleted] = await Promise.all([
    supabase.from("jobs").select("id", { count: "exact", head: true }).gte("created_at", since),
    // Jobs go with a deleted ad, but what they drew was still paid for: the call log keeps it, without its job.
    supabase.from("ai_calls").select("id", { count: "exact", head: true }).in("skill", ["image_generate", "image_edit"]).is("job_id", null).eq("ok", true).gte("created_at", since),
  ]);
  const error = jobs.error ?? deleted.error;
  if (error) throw new Error(`imagesLeftToday: ${error.message}`);
  return Math.max(0, LIMITS.imagesPerOwnerPerDay - (jobs.count ?? 0) - (deleted.count ?? 0));
}

export function limitMessage(left: number): string {
  return left > 0
    ? `Only ${left} of today's ${LIMITS.imagesPerOwnerPerDay} images ${left === 1 ? "is" : "are"} left.`
    : `You've hit today's limit of ${LIMITS.imagesPerOwnerPerDay} images.`;
}
