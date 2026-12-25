// Everything the text models know about a campaign (spec §4.3): the brand,
// the active rules, the campaign and its products. Runs as the visitor (RLS).
import "server-only";
import type { KitAudience, KitVoice, ProofPoint } from "@/lib/brand-kit";
import type { ProductRow } from "@/lib/briefs/product-facts";
import type { createClient } from "@/lib/supabase/server";
import { offerLine } from "./types";

export type Supabase = Awaited<ReturnType<typeof createClient>>;

export type BrandContext = {
  storeUrl: string;
  currency: string | null;
  kit: {
    name: string;
    oneLiner: string | null;
    audience: string | null;
    voiceAdjectives: string[];
    sampleLines: string[];
    imageryStyle: string | null;
    proofPoints: string[];
  };
  /** Kit `voice.avoid` plus the brand's active `avoid` rules (spec §2.3). */
  avoid: string[];
  /** Active `rule` notes; a campaign adds its own. */
  rules: string[];
};

export type CampaignContext = BrandContext & {
  campaign: { id: string; brandId: string; name: string; about: string | null; goal: string | null; offer: string | null; prompt: string | null };
  /** In the order they were picked. */
  products: ProductRow[];
};

export async function loadBrandContext(supabase: Supabase, brandId: string): Promise<BrandContext | null> {
  const [{ data: brand }, { data: notes }] = await Promise.all([
    supabase
      .from("brands")
      .select("store_url, currency, brand_kits(name, one_liner, audience, voice, imagery_style, proof_points)")
      .eq("id", brandId)
      .maybeSingle(),
    supabase.from("standing_notes").select("kind, text").eq("brand_id", brandId).eq("status", "active"),
  ]);
  if (!brand) return null;
  const kit = brand.brand_kits;
  const voice = (kit?.voice ?? null) as KitVoice | null;
  const audience = (kit?.audience ?? null) as KitAudience | null;
  const proof = (Array.isArray(kit?.proof_points) ? kit.proof_points : []) as ProofPoint[];
  const avoid = [...(voice?.avoid ?? []), ...(notes ?? []).filter((n) => n.kind === "avoid").map((n) => n.text)];
  return {
    storeUrl: brand.store_url,
    currency: brand.currency,
    kit: {
      name: kit?.name ?? "",
      oneLiner: kit?.one_liner ?? null,
      audience: audience ? [audience.summary, audience.segments.join(", ")].filter(Boolean).join(" Segments: ") : null,
      voiceAdjectives: voice?.adjectives ?? [],
      sampleLines: voice?.sample_lines ?? [],
      imageryStyle: kit?.imagery_style ?? null,
      proofPoints: proof.map((p) => p.text).filter(Boolean),
    },
    avoid: [...new Set(avoid.map((a) => a.trim()).filter(Boolean))],
    rules: (notes ?? []).filter((n) => n.kind === "rule").map((n) => n.text),
  };
}

export async function loadCampaignContext(supabase: Supabase, campaignId: string): Promise<CampaignContext | null> {
  const { data: c } = await supabase
    .from("campaigns")
    .select(
      "id, brand_id, title, description, goal, offer, prompt, rules, campaign_products(position, products(id, handle, title, product_type, tags, price, compare_at_price, images, page_copy))",
    )
    .eq("id", campaignId)
    .maybeSingle();
  const brand = c && (await loadBrandContext(supabase, c.brand_id));
  if (!c || !brand) return null;
  return {
    ...brand,
    rules: [...brand.rules, ...c.rules],
    campaign: { id: c.id, brandId: c.brand_id, name: c.title, about: c.description || null, goal: c.goal, offer: offerLine(c.offer), prompt: c.prompt },
    products: [...c.campaign_products].sort((a, b) => a.position - b.position).flatMap((p) => (p.products ? [p.products as ProductRow] : [])),
  };
}
