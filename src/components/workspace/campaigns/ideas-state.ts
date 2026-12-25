import type { BrandCampaign, BrandAd } from "@/lib/brand-live/types";
import { LIMITS } from "@/lib/limits";

/** How many of a campaign's ads are done, of how many it will have. */
export function progress(campaign: BrandCampaign, ads: BrandAd[]): { ready: number; total: number } {
  const own = ads.filter((a) => a.campaign_id === campaign.id);
  const done = own.filter((a) => a.image_url || a.status === "failed").length;
  return { ready: done, total: campaign.status === "writing" ? Math.max(campaign.templates.length || LIMITS.adsPerCampaign, own.length) : own.length };
}
