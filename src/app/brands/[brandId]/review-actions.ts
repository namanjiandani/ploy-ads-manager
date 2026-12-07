"use server";

// Reviewing a campaign's ads (spec §1.6, R8 D1, D4): Reject and Restore.
// They run as the visitor, so RLS limits them to their own ads. Both take
// several ids, so Reject the rest and its Undo are one call each.
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const Ids = z.array(z.uuid()).min(1).max(200);

type Changed = { ok: true; ids: string[] } | { ok: false; error: string };

/**
 * Reject (R8 D1): ready or failed ads that aren't approved, aren't already
 * rejected and have no job running. Returns the ids it changed, so Undo
 * restores exactly those.
 */
export async function rejectAds(ids: string[]): Promise<Changed> {
  const parsed = Ids.safeParse(ids);
  if (!parsed.success) return { ok: false, error: "Nothing to reject." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ads")
    .update({ rejected_at: new Date().toISOString() })
    .in("id", parsed.data)
    .in("status", ["ready", "failed"])
    .is("approved_version_id", null)
    .is("rejected_at", null)
    .select("id");
  if (error) {
    console.error("[review] reject failed", error);
    return { ok: false, error: "We couldn't reject that. Try again." };
  }
  if (!data.length) return { ok: false, error: "Approved and updating ads can't be rejected." };
  return { ok: true, ids: data.map((a) => a.id) };
}

/** Restore (R8 D1): back to To review. Undo for Reject and Reject the rest. */
export async function restoreAds(ids: string[]): Promise<Changed> {
  const parsed = Ids.safeParse(ids);
  if (!parsed.success) return { ok: false, error: "Nothing to restore." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ads")
    .update({ rejected_at: null })
    .in("id", parsed.data)
    .not("rejected_at", "is", null)
    .select("id");
  if (error) {
    console.error("[review] restore failed", error);
    return { ok: false, error: "We couldn't restore that. Try again." };
  }
  return { ok: true, ids: data.map((a) => a.id) };
}
