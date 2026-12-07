// An ad as the cards and the drawer (spec §1.6, §1.7) show it. Types only, safe in the browser.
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
