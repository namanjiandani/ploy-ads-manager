// An ad as the cards and the drawer (spec §1.6, §1.7) show it. Types only, safe in the browser.
import type { Database } from "@/lib/supabase/database.types";

export type AdStatus = Database["public"]["Enums"]["ad_status"];
export type AdAngle = Database["public"]["Enums"]["ad_angle"];

/** An `ads` row plus its brief's angle, its product's price and the current image. */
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
  /** The template a product ad was made from (R13). */
  template: string | null;
  /** True: `image_url` is a picture with no text, and the words below are set over it (R11 D4). */
  layered: boolean;
  headline: string | null;
  cta: string | null;
  show_price: boolean;
  /** The product's price as the ad shows it; null when Shopify has none. */
  price: string | null;
  text_tone: "dark" | "light";
  /** A curated font's id; null for the brand's own font. */
  text_font: string | null;
  image_url: string | null;
  /** The finished file, once approved. */
  final_url: string | null;
  /** A brand edit is rewriting the words (spec §2.5). */
  text_updating_at: string | null;
  text_before: { headline: string; cta: string } | null;
  /** When the current version was made; null for a version seen live in this tab (R7 D4: it can't be older than the kit). */
  version_created_at: string | null;
};
