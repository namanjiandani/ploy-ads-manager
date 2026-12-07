// What the ads library (spec §1.6) shows. Types only, safe in the browser.
import type { Database } from "@/lib/supabase/database.types";

export type AdStatus = Database["public"]["Enums"]["ad_status"];
export type AdAngle = Database["public"]["Enums"]["ad_angle"];

/** An `ads` row plus its brief's angle and headline and the current image. */
export type LibraryAd = {
  id: string;
  product_id: string;
  status: AdStatus;
  status_changed_at: string;
  current_version_id: string | null;
  approved_version_id: string | null;
  /** R8 D1: set by Reject, cleared by Restore. */
  rejected_at: string | null;
  warning: string | null;
  error: string | null;
  angle: AdAngle | null;
  headline: string | null;
  image_url: string | null;
  /** When the current version was made; null for a version seen live in this tab (R7 D4: it can't be older than the kit). */
  version_created_at: string | null;
};

export type LibraryData = {
  campaign: { id: string; name: string; goal: string | null; offer: string | null };
  products: {
    id: string;
    title: string;
    image: string | null;
    proposedBriefs: number;
    /** R8 D5: removed from this campaign (its approved ads stay). */
    removedAt: string | null;
  }[];
  ads: LibraryAd[];
};

/** One row of the campaign switcher. */
export type CampaignSummary = {
  id: string;
  name: string;
  ads: number;
  approved: number;
  running: number;
  /** R8 D2: no decision yet, running and failed included. */
  toReview: number;
  /** Briefs written and waiting for Generate (pause 2). */
  waiting: number;
  /** R7 D8: archived campaigns sit in the switcher's "Archived" group. */
  archived: boolean;
};

/** One card of the Approved tab (spec §1.9): an approved ad with its campaign. */
export type ApprovedAd = LibraryAd & {
  approved_at: string | null;
  approved_version_no: number | null;
  campaign: { id: string; name: string; archived: boolean };
  product_title: string;
};

/**
 * R8 D6: a campaign is done when nothing is left to review and at least one
 * ad is approved. Derived, never stored, so Restore or new ads from More make
 * it not done again by themselves. Briefs waiting for Generate don't block
 * it: a cancelled Generate can leave them for good. The done card mentions them.
 */
export function isCampaignDone(c: { toReview: number; approved: number }): boolean {
  return c.toReview === 0 && c.approved > 0;
}
