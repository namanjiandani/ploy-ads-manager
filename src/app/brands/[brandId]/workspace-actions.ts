"use server";

// Reads for the workspace shell (spec §1.1, §3.4). They run as the visitor,
// so RLS applies.
import { readBrandAd, readBrandCampaign, readBrandLive } from "@/lib/brand-live/load";
import type { BrandAd, BrandCampaign, BrandLiveData } from "@/lib/brand-live/types";
import { sweepStaleJobs } from "@/lib/jobs/sweep";
import { createClient } from "@/lib/supabase/server";

/**
 * Every campaign and ad of the brand, oldest first, or null if the read
 * failed. Runs the stale sweep first (spec §5.3), so work lost to a crash
 * shows as failed with Retry instead of running forever. The page's own first
 * read skips it: it writes, and a render shouldn't.
 */
export async function loadBrandLive(brandId: string): Promise<BrandLiveData | null> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (claims?.claims.sub) await sweepStaleJobs(supabase, claims.claims.sub);
  return readBrandLive(supabase, brandId);
}

/** One ad, after a Realtime event that needs its new picture (R10 D10). */
export async function loadBrandAd(adId: string): Promise<BrandAd | null> {
  return readBrandAd(await createClient(), adId);
}

/** One campaign with its products, when Realtime names one we don't have. */
export async function loadBrandCampaign(campaignId: string): Promise<BrandCampaign | null> {
  return readBrandCampaign(await createClient(), campaignId);
}
