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

const ProductRef = z.object({ campaignId: z.uuid(), productId: z.uuid() });

type Removed =
  | { ok: true; rejected: number; briefIds: string[] }
  | { ok: false; error: string };

/**
 * Remove from campaign (R8 D5). Marks the product removed, discards its
 * proposed briefs and rejects its unapproved ads, running ones included, so
 * a job that finishes later lands rejected. Approved ads stay approved.
 * Undo finds the ads by that same timestamp. Three updates,
 * not a transaction: each is safe to repeat, and the first one is what
 * the page and the agent read.
 */
export async function removeProductFromCampaign(campaignId: string, productId: string): Promise<Removed> {
  const parsed = ProductRef.safeParse({ campaignId, productId });
  if (!parsed.success) return { ok: false, error: "That product isn't in this campaign." };
  const supabase = await createClient();
  const { data: members } = await supabase
    .from("campaign_products")
    .select("product_id")
    .eq("campaign_id", campaignId)
    .is("removed_at", null);
  if (!members?.some((m) => m.product_id === productId)) return { ok: false, error: "That product isn't in this campaign." };
  if (members.length < 2) return { ok: false, error: "A campaign needs at least one product." };

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("campaign_products")
    .update({ removed_at: now })
    .eq("campaign_id", campaignId)
    .eq("product_id", productId)
    .is("removed_at", null);
  if (error) {
    console.error("[review] remove product failed", error);
    return { ok: false, error: "We couldn't remove that product. Try again." };
  }
  const { data: briefs } = await supabase
    .from("briefs")
    .update({ status: "discarded" })
    .eq("campaign_id", campaignId)
    .eq("product_id", productId)
    .eq("status", "proposed")
    .select("id");
  const { data: ads } = await supabase
    .from("ads")
    .update({ rejected_at: now })
    .eq("campaign_id", campaignId)
    .eq("product_id", productId)
    .is("approved_version_id", null)
    .is("rejected_at", null)
    .select("id");
  return { ok: true, rejected: ads?.length ?? 0, briefIds: (briefs ?? []).map((b) => b.id) };
}

/**
 * Undo for Remove from campaign, from its toast or from the section's Put
 * back later. The ads it rejected are the ones whose `rejected_at` equals
 * the product's `removed_at` (both were set to the same time), so this works
 * after a reload too. Briefs come back only from the toast, which has their ids.
 */
export async function restoreProductToCampaign(
  campaignId: string,
  productId: string,
  briefIds: string[] = [],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = ProductRef.safeParse({ campaignId, productId });
  if (!parsed.success || !z.array(z.uuid()).max(500).safeParse(briefIds).success) {
    return { ok: false, error: "Nothing to put back." };
  }
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("campaign_products")
    .select("removed_at")
    .eq("campaign_id", campaignId)
    .eq("product_id", productId)
    .maybeSingle();
  if (!row?.removed_at) return { ok: true };
  const { error } = await supabase
    .from("campaign_products")
    .update({ removed_at: null })
    .eq("campaign_id", campaignId)
    .eq("product_id", productId);
  if (error) {
    console.error("[review] put back product failed", error);
    return { ok: false, error: "We couldn't put that product back. Try again." };
  }
  await supabase
    .from("ads")
    .update({ rejected_at: null })
    .eq("campaign_id", campaignId)
    .eq("product_id", productId)
    .eq("rejected_at", row.removed_at);
  if (briefIds.length) {
    await supabase.from("briefs").update({ status: "proposed" }).in("id", briefIds).eq("status", "discarded");
  }
  return { ok: true };
}
