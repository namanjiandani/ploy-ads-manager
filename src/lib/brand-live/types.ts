// The brand's campaigns and ads as the workspace keeps them live (spec §3.4,
// R10 D10, R11). Types only, safe in the browser.
import type { AdFont } from "@/lib/ads/text-layer";
import type { CampaignOffer } from "@/lib/campaigns/types";
import type { LibraryAd } from "@/lib/jobs/library-types";
import type { Database } from "@/lib/supabase/database.types";

export type CampaignStatus = Database["public"]["Enums"]["campaign_status"];

/** An ad of the brand: the card's fields plus its campaign, product and current version number. */
export type BrandAd = LibraryAd & {
  campaign_id: string | null;
  product_title: string;
  created_at: string;
  version_no: number | null;
  /** This tab asked for a new picture and the server hasn't started drawing yet: what it's doing meanwhile. Never in the database. */
  starting?: string;
};

export type BrandCampaign = {
  id: string;
  origin: "suggested" | "prompt" | "product";
  status: CampaignStatus;
  title: string;
  description: string;
  prompt: string | null;
  goal: string | null;
  offer: CampaignOffer | null;
  position: number | null;
  /** A product set's templates, in the order picked (R13); empty for the others. */
  templates: string[];
  error: string | null;
  created_at: string;
  /** In the order picked. */
  products: { id: string; title: string; productType: string | null; image: string | null }[];
};

/** One of the brand's own ad styles (#325), used as a template by its id. */
export type BrandStyle = {
  id: string;
  name: string;
  description: string;
  image_url: string | null;
  /** Out of the picker; kept because ads were made from it. */
  removed_at: string | null;
};

export type BrandLiveData = {
  /** Oldest first, both. */
  ads: BrandAd[];
  campaigns: BrandCampaign[];
  /** Newest first, removed ones included. */
  styles: BrandStyle[];
  /** The text layer's font; null until it's ready (the page's own bold stands in). */
  font: AdFont | null;
  /** When the first ideas were started; null when they never were, or failed (spec §5.5). */
  starterClaimedAt: string | null;
  /** Set while unapproved ads still show the old picture style (spec §2.5). */
  pictureStyleChangedAt: string | null;
};

/** R8 D2: no decision yet (running and failed included). */
export function isToReview(a: Pick<BrandAd, "approved_version_id" | "rejected_at">): boolean {
  return !a.approved_version_id && !a.rejected_at;
}
