import type { BrandCampaign, BrandAd } from "@/lib/brand-live/types";
import { LIMITS } from "@/lib/limits";

/** How many of a campaign's ads are done, of how many it will have. */
export function progress(campaign: BrandCampaign, ads: BrandAd[]): { ready: number; total: number } {
  const own = ads.filter((a) => a.campaign_id === campaign.id);
  const done = own.filter((a) => a.image_url || a.status === "failed").length;
  return { ready: done, total: campaign.status === "writing" ? Math.max(campaign.templates.length || LIMITS.adsPerCampaign, own.length) : own.length };
}

/** The first ads as a whole, for the brand screen's bar: 12 until we know better. */
export function starterProgress(campaigns: BrandCampaign[], ads: BrandAd[]): { ready: number; total: number } {
  const suggested = campaigns.filter((c) => c.origin === "suggested");
  if (!suggested.length) return { ready: 0, total: LIMITS.starterCampaigns * LIMITS.adsPerCampaign };
  return suggested.map((c) => progress(c, ads)).reduce((a, b) => ({ ready: a.ready + b.ready, total: a.total + b.total }), { ready: 0, total: 0 });
}
