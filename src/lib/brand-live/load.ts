// Reading a brand's ads and runs (spec §1.1, §3.4), as the visitor (RLS).
// The brand page reads them for the first render; `loadBrandLive` and
// `loadBrandAd` (workspace-actions.ts) read them again from the browser.
import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { BrandAd, BrandLiveData } from "./types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const AD_COLUMNS =
  "id, product_id, run_id, created_at, status, status_changed_at, current_version_id, approved_version_id, rejected_at, warning, error, briefs(angle, headline), ad_versions!ads_current_version_id_fkey(image_url, created_at, version_no)" as const;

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
  ad_versions: { image_url: string; created_at: string; version_no: number } | null;
};

function toBrandAd(a: AdRow): BrandAd {
  const { briefs, ad_versions, ...rest } = a;
  return {
    ...rest,
    angle: briefs?.angle ?? null,
    headline: briefs?.headline ?? null,
    image_url: ad_versions?.image_url ?? null,
    version_created_at: ad_versions?.created_at ?? null,
    version_no: ad_versions?.version_no ?? null,
  };
}

/** Every ad and run of the brand, oldest first. Null if either read fails, so a failure never looks like "no ads". */
export async function readBrandLive(supabase: Supabase, brandId: string): Promise<BrandLiveData | null> {
  const [ads, runs] = await Promise.all([
    supabase.from("ads").select(AD_COLUMNS).eq("brand_id", brandId).order("created_at").order("id").range(0, 4999),
    supabase
      .from("ad_runs")
      .select("id, product_id, status, artifact_id, created_at, ideas_count")
      .eq("brand_id", brandId)
      .order("created_at")
      .range(0, 4999),
  ]);
  if (ads.error) console.error("[workspace] ads load failed", ads.error);
  if (runs.error) console.error("[workspace] runs load failed", runs.error);
  if (ads.error || runs.error) return null;
  return { ads: (ads.data as AdRow[]).map(toBrandAd), runs: runs.data };
}

export async function readBrandAd(supabase: Supabase, adId: string): Promise<BrandAd | null> {
  const { data } = await supabase.from("ads").select(AD_COLUMNS).eq("id", adId).maybeSingle();
  return data ? toBrandAd(data as AdRow) : null;
}
