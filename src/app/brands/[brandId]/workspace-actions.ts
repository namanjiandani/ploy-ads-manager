"use server";

// Reads for the workspace shell (spec §1.1, §3.4). They run as the visitor,
// so RLS applies.
import { z } from "zod";
import type { BrandAd, BrandRun } from "@/lib/brand-live/types";
import { sweepStaleBriefing } from "@/lib/chat/run-stale";
import { sweepStaleJobs } from "@/lib/jobs/sweep";
import { packshotUrl } from "@/lib/products/catalog";
import { createClient } from "@/lib/supabase/server";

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

/**
 * Every ad and run of the brand, oldest first. Runs the stale sweeps first
 * (spec §5.3, §2.4), so a job lost to a crash shows as failed with Retry
 * instead of drawing forever, and a run stuck in `briefing` opens its
 * editor with Retry instead of a spinner.
 */
export async function loadBrandLive(brandId: string): Promise<{ ads: BrandAd[]; runs: BrandRun[] }> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  await Promise.all([claims?.claims.sub ? sweepStaleJobs(supabase, claims.claims.sub) : null, sweepStaleBriefing(supabase, brandId)]);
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
  return { ads: ((ads.data ?? []) as AdRow[]).map(toBrandAd), runs: runs.data ?? [] };
}

/** One ad, after a Realtime event that needs its brief or new image (R10 D10). */
export async function loadBrandAd(adId: string): Promise<BrandAd | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("ads").select(AD_COLUMNS).eq("id", adId).maybeSingle();
  return data ? toBrandAd(data as AdRow) : null;
}

/** The Ads tab's names (spec §1.9): the titles of products with ads, and every artifact name (archived too) of the brand. */
export async function loadAdsTabNames(brandId: string): Promise<{ products: Record<string, string>; artifacts: Record<string, string> }> {
  const supabase = await createClient();
  const [{ data: products }, { data: artifacts }] = await Promise.all([
    // Only products with ads (the inner join filters; it returns no ad columns).
    supabase.from("products").select("id, title, ads!inner()").eq("brand_id", brandId),
    supabase.from("ad_artifacts").select("id, name").eq("brand_id", brandId),
  ]);
  return {
    products: Object.fromEntries((products ?? []).map((p) => [p.id, p.title])),
    artifacts: Object.fromEntries((artifacts ?? []).map((a) => [a.id, a.name])),
  };
}

/** What an In progress row shows beside its state (spec §1.5, §1.9): the run's product and label. */
export type RunRowInfo = { productId: string; productTitle: string; packshot: string | null; artifactName: string | null; createdAt: string };

/** The In progress rows' product and artifact names, for these runs of the visitor's. */
export async function loadRunRows(runIds: string[]): Promise<Record<string, RunRowInfo>> {
  const ids = runIds.filter((id) => z.uuid().safeParse(id).success).slice(0, 200);
  if (!ids.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.from("ad_runs").select("id, created_at, product_id, products(title, images), ad_artifacts(name)").in("id", ids);
  return Object.fromEntries(
    (data ?? []).map((r) => [
      r.id,
      {
        productId: r.product_id,
        productTitle: r.products?.title ?? "",
        packshot: r.products ? packshotUrl(r.products.images) : null,
        artifactName: r.ad_artifacts?.name ?? null,
        createdAt: r.created_at,
      },
    ]),
  );
}
