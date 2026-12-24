"use server";

// Reads for the workspace shell (spec §1.1, §3.4). They run as the visitor,
// so RLS applies.
import { z } from "zod";
import { readBrandAd, readBrandLive } from "@/lib/brand-live/load";
import type { BrandAd, BrandLiveData } from "@/lib/brand-live/types";
import { sweepStaleBriefing } from "@/lib/chat/run-stale";
import { sweepStaleJobs } from "@/lib/jobs/sweep";
import { packshotUrl } from "@/lib/products/catalog";
import { createClient } from "@/lib/supabase/server";

/**
 * Every ad and run of the brand, oldest first, or null if the read failed.
 * Runs the stale sweeps first (spec §5.3, §2.4), so a job lost to a crash
 * shows as failed with Retry instead of drawing forever, and a run stuck in
 * `briefing` opens its editor with Retry instead of a spinner. The page's own
 * first read skips them: they write, and a render shouldn't.
 */
export async function loadBrandLive(brandId: string): Promise<BrandLiveData | null> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  await Promise.all([claims?.claims.sub ? sweepStaleJobs(supabase, claims.claims.sub) : null, sweepStaleBriefing(supabase, brandId)]);
  return readBrandLive(supabase, brandId);
}

/** One ad, after a Realtime event that needs its brief or new image (R10 D10). */
export async function loadBrandAd(adId: string): Promise<BrandAd | null> {
  return readBrandAd(await createClient(), adId);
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
