"use server";

// Reads for the workspace shell (spec §1.1, §3.4). They run as the visitor,
// so RLS applies.
import type { BrandAd, BrandRun } from "@/lib/brand-live/types";
import { createClient } from "@/lib/supabase/server";

const AD_COLUMNS =
  "id, product_id, run_id, created_at, status, status_changed_at, current_version_id, approved_version_id, rejected_at, warning, error, briefs(angle, headline), ad_versions!ads_current_version_id_fkey(image_url, created_at)" as const;

type AdRow = {
  id: string;
  product_id: string;
  run_id: string | null;
  created_at: string;
  status: BrandAd["status"];
  status_changed_at: string;
  current_version_id: string | null;
  approved_version_id: string | null;
  rejected_at: string | null;
  warning: string | null;
  error: string | null;
  briefs: { angle: BrandAd["angle"]; headline: string } | null;
  ad_versions: { image_url: string; created_at: string } | null;
};

function toBrandAd(a: AdRow): BrandAd {
  const { briefs, ad_versions, ...rest } = a;
  return {
    ...rest,
    angle: briefs?.angle ?? null,
    headline: briefs?.headline ?? null,
    image_url: ad_versions?.image_url ?? null,
    version_created_at: ad_versions?.created_at ?? null,
  };
}

/** Every ad and run of the brand, oldest first. */
export async function loadBrandLive(brandId: string): Promise<{ ads: BrandAd[]; runs: BrandRun[] }> {
  const supabase = await createClient();
  const [ads, runs] = await Promise.all([
    supabase.from("ads").select(AD_COLUMNS).eq("brand_id", brandId).order("created_at").order("id").range(0, 4999),
    supabase
      .from("ad_runs")
      .select("id, product_id, status, artifact_id, created_at")
      .eq("brand_id", brandId)
      .order("created_at")
      .range(0, 4999),
  ]);
  if (ads.error) console.error("[workspace] ads load failed", ads.error);
  if (runs.error) console.error("[workspace] runs load failed", runs.error);
  return { ads: ((ads.data ?? []) as AdRow[]).map(toBrandAd), runs: runs.data ?? [] };
}

/** One ad, after a Realtime event that needs its brief or new image (R10 D10). */
export async function loadBrandAd(adId: string): Promise<BrandAd | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("ads").select(AD_COLUMNS).eq("id", adId).maybeSingle();
  return data ? toBrandAd(data as AdRow) : null;
}

export type ProductLite = { id: string; title: string; image: string | null; price: number | null };

/** The first products of the brand for the Products tab, and the total. */
export async function loadProductList(brandId: string): Promise<{ products: ProductLite[]; total: number }> {
  const supabase = await createClient();
  const { data, count } = await supabase
    .from("products")
    .select("id, title, images, price", { count: "exact" })
    .eq("brand_id", brandId)
    .order("title")
    .range(0, 47);
  return {
    total: count ?? 0,
    products: (data ?? []).map((p) => {
      const images = Array.isArray(p.images) ? (p.images as { url?: string }[]) : [];
      return { id: p.id, title: p.title, image: images[0]?.url ?? null, price: p.price };
    }),
  };
}
