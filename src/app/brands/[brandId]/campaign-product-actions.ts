"use server";

// Add products to a campaign that already exists (spec §1.6, R9 D8). The
// picker sheet loads the catalog here; Add saves the new rows, and the
// browser then asks the agent to write briefs for just those products.
// Runs as the visitor, so RLS applies.
import { z } from "zod";
import { LIMITS } from "@/lib/config";
import { loadAllProducts, toSetupProduct, usedInMap } from "@/lib/products/catalog";
import { matchProductNames } from "@/lib/products/match";
import { isGiftCard } from "@/lib/products/suitability";
import { rankCandidates } from "@/lib/research/candidates";
import type { SetupProduct } from "@/lib/setup/types";
import { createClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string };

export type CampaignPicker = {
  products: SetupProduct[];
  recommendedIds: string[];
  /** Active products of this campaign. */
  inCampaignIds: string[];
  /** Removed from it (R8 D5): offered as Put back. */
  removedIds: string[];
  ideasPerProduct: number;
  currency: string | null;
  /** Products chat named that matched (R9 D10): selected when the sheet opens. */
  preselectIds: string[];
  /** A name that matched nothing: the sheet's search starts with it. */
  searchQuery: string;
};

export async function loadCampaignPicker(
  brandId: string,
  campaignId: string,
  named: string[] = [],
): Promise<{ ok: true; data: CampaignPicker } | Fail> {
  const supabase = await createClient();
  const [{ data: campaign }, { data: brand }, products, { data: campaigns }] = await Promise.all([
    supabase
      .from("campaigns")
      .select("id, brand_id, name, ideas_per_product, campaign_products(product_id, removed_at)")
      .eq("id", campaignId)
      .maybeSingle(),
    supabase.from("brands").select("currency").eq("id", brandId).maybeSingle(),
    loadAllProducts(supabase, brandId),
    supabase
      .from("campaigns")
      .select("name, campaign_products(product_id)")
      .eq("brand_id", brandId)
      .order("created_at", { ascending: false }),
  ]);
  if (!campaign || campaign.brand_id !== brandId) return { ok: false, error: "Campaign not found." };
  if (!products) return { ok: false, error: "We couldn't load the product catalog. Try again." };
  // "In <campaign>" means another campaign: this one says "In this campaign".
  const usedIn = usedInMap(campaigns ?? [], campaign.name);
  const taken = new Set(campaign.campaign_products.map((cp) => cp.product_id));
  const pickable = products.filter((p) => !isGiftCard(p) && !taken.has(p.id) && p.available);
  const match = matchProductNames(named.slice(0, LIMITS.productsPerCampaign.max), pickable);
  return {
    ok: true,
    data: {
      products: products.filter((p) => !isGiftCard(p)).map((p) => toSetupProduct(p, usedIn.get(p.id) ?? null)),
      recommendedIds: rankCandidates(products).map((p) => p.id),
      inCampaignIds: campaign.campaign_products.filter((cp) => !cp.removed_at).map((cp) => cp.product_id),
      removedIds: campaign.campaign_products.filter((cp) => cp.removed_at).map((cp) => cp.product_id),
      ideasPerProduct: campaign.ideas_per_product,
      currency: brand?.currency ?? null,
      preselectIds: match.ids,
      searchQuery: match.unmatched[0] ?? "",
    },
  };
}

const AddInput = z.object({
  brandId: z.uuid(),
  campaignId: z.uuid(),
  productIds: z.array(z.uuid()).min(1).max(LIMITS.productsPerCampaign.max),
});

/**
 * New `campaign_products` rows after the existing ones, with `added_at`
 * now. Refuses products already in the campaign (removed ones go through
 * Put back), products of another brand, and going past 10.
 */
export async function addProductsToCampaign(
  brandId: string,
  campaignId: string,
  productIds: string[],
): Promise<{ ok: true; titles: string[] } | Fail> {
  const parsed = AddInput.safeParse({ brandId, campaignId, productIds });
  if (!parsed.success) return { ok: false, error: "Pick at least one product." };
  const ids = [...new Set(parsed.data.productIds)];
  const supabase = await createClient();

  const [{ data: campaign }, { data: owned }] = await Promise.all([
    supabase
      .from("campaigns")
      .select("brand_id, campaign_products(product_id, position, removed_at)")
      .eq("id", campaignId)
      .maybeSingle(),
    supabase.from("products").select("id, title").eq("brand_id", brandId).in("id", ids),
  ]);
  if (!campaign || campaign.brand_id !== brandId) return { ok: false, error: "Campaign not found." };
  if ((owned ?? []).length !== ids.length) return { ok: false, error: "A product isn't in this store's catalog." };
  const rows = campaign.campaign_products;
  if (rows.some((r) => ids.includes(r.product_id))) return { ok: false, error: "A product is already in this campaign." };
  const active = rows.filter((r) => !r.removed_at).length;
  if (active + ids.length > LIMITS.productsPerCampaign.max) {
    return { ok: false, error: `A campaign takes up to ${LIMITS.productsPerCampaign.max} products.` };
  }

  const start = Math.max(-1, ...rows.map((r) => r.position)) + 1;
  const now = new Date().toISOString();
  const { error } = await supabase.from("campaign_products").insert(
    ids.map((product_id, i) => ({ campaign_id: campaignId, product_id, position: start + i, added_at: now })),
  );
  if (error) {
    console.error("[campaign] add products failed", error);
    return { ok: false, error: "We couldn't add them. Try again." };
  }
  const titleOf = new Map((owned ?? []).map((p) => [p.id, p.title]));
  return { ok: true, titles: ids.map((id) => titleOf.get(id) ?? "") };
}
