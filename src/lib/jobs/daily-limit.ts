// The daily image limit (spec §6.4): a spend guard for anonymous visitors.
import "server-only";
import { LIMITS } from "@/lib/limits";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Images this visitor can still start before midnight UTC: each draw, retry or edit is one job. RLS scopes it to them. */
export async function imagesLeftToday(supabase: Supabase): Promise<number> {
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);
  const { count, error } = await supabase.from("jobs").select("id", { count: "exact", head: true }).gte("created_at", midnight.toISOString());
  if (error) throw new Error(`imagesLeftToday: ${error.message}`);
  return Math.max(0, LIMITS.imagesPerOwnerPerDay - (count ?? 0));
}

export function limitMessage(left: number): string {
  return left > 0
    ? `Only ${left} of today's ${LIMITS.imagesPerOwnerPerDay} images ${left === 1 ? "is" : "are"} left.`
    : `You've hit today's limit of ${LIMITS.imagesPerOwnerPerDay} images.`;
}
