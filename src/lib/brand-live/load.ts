// Reading a brand's campaigns and ads (spec §1.1, §3.4), as the visitor
// (RLS). The brand page reads them for the first render; `loadBrandLive`,
// `loadBrandAd` and `loadBrandCampaign` (workspace-actions.ts) read them
// again from the browser.
import "server-only";
import type { AdFont } from "@/lib/ads/text-layer";
import type { CampaignOffer } from "@/lib/campaigns/types";
import { priceText } from "@/lib/price";
import { packshotUrl } from "@/lib/products/catalog";
import type { Json } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";
import type { BrandAd, BrandCampaign, BrandLiveData } from "./types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const AD_COLUMNS =
  "id, product_id, campaign_id, created_at, status, status_changed_at, current_version_id, approved_version_id, rejected_at, warning, error, layered, headline, cta, show_price, text_tone, text_font, final_url, text_updating_at, text_before, briefs(angle, template), products(title, price, compare_at_price), brands(currency), ad_versions!ads_current_version_id_fkey(image_url, created_at, version_no)" as const;

const CAMPAIGN_COLUMNS =
  "id, origin, status, title, description, prompt, goal, offer, position, templates, error, created_at, campaign_products(position, products(id, title, product_type, images))" as const;

const adQuery = (s: Supabase) => s.from("ads").select(AD_COLUMNS);
const campaignQuery = (s: Supabase) => s.from("campaigns").select(CAMPAIGN_COLUMNS);
type AdRow = NonNullable<Awaited<ReturnType<typeof adQuery>>["data"]>[number];
type CampaignRow = NonNullable<Awaited<ReturnType<typeof campaignQuery>>["data"]>[number];

function toBrandAd(a: AdRow): BrandAd {
  const { briefs, ad_versions, products, brands, text_tone, text_before, ...rest } = a;
  return {
    ...rest,
    angle: briefs?.angle ?? null,
    template: briefs?.template ?? null,
    product_title: products?.title ?? "",
    price: products ? priceText(products.price, products.compare_at_price, brands?.currency ?? null) : null,
    text_tone: text_tone === "light" ? "light" : "dark",
    text_before: text_before as BrandAd["text_before"],
    image_url: ad_versions?.image_url ?? null,
    version_created_at: ad_versions?.created_at ?? null,
    version_no: ad_versions?.version_no ?? null,
  };
}

function toBrandCampaign(c: CampaignRow): BrandCampaign {
  const { campaign_products, ...rest } = c;
  return {
    ...rest,
    origin: c.origin === "suggested" || c.origin === "product" ? c.origin : "prompt",
    offer: c.offer as CampaignOffer | null,
    products: [...campaign_products]
      .sort((a, b) => a.position - b.position)
      .flatMap((p) => (p.products ? [{ id: p.products.id, title: p.products.title, productType: p.products.product_type, image: packshotUrl(p.products.images as Json) }] : [])),
  };
}

/** Every campaign and ad of the brand. Null if a read fails, so a failure never looks like "no ads". */
export async function readBrandLive(supabase: Supabase, brandId: string): Promise<BrandLiveData | null> {
  const [ads, campaigns, brand, styles] = await Promise.all([
    adQuery(supabase).eq("brand_id", brandId).order("created_at").order("id").range(0, 4999),
    campaignQuery(supabase).eq("brand_id", brandId).order("created_at").order("id").range(0, 999),
    supabase.from("brands").select("starter_claimed_at, brand_kits(ad_font, picture_style_changed_at)").eq("id", brandId).maybeSingle(),
    supabase.from("brand_styles").select("id, name, description, image_url, removed_at").eq("brand_id", brandId).order("created_at", { ascending: false }),
  ]);
  const error = ads.error ?? campaigns.error ?? brand.error;
  if (error || !ads.data || !campaigns.data) {
    console.error("[workspace] live read failed", error);
    return null;
  }
  // Without them only the brand's own styles are missing, so the page still loads.
  if (styles.error) console.error("[workspace] styles read failed", styles.error);
  return {
    styles: styles.data ?? [],
    ads: ads.data.map(toBrandAd),
    campaigns: campaigns.data.map(toBrandCampaign),
    font: (brand.data?.brand_kits?.ad_font ?? null) as AdFont | null,
    starterClaimedAt: brand.data?.starter_claimed_at ?? null,
    pictureStyleChangedAt: brand.data?.brand_kits?.picture_style_changed_at ?? null,
  };
}

export async function readBrandAd(supabase: Supabase, adId: string): Promise<BrandAd | null> {
  const { data } = await adQuery(supabase).eq("id", adId).maybeSingle();
  return data ? toBrandAd(data) : null;
}

export async function readBrandCampaign(supabase: Supabase, campaignId: string): Promise<BrandCampaign | null> {
  const { data } = await campaignQuery(supabase).eq("id", campaignId).maybeSingle();
  return data ? toBrandCampaign(data) : null;
}
