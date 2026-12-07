// What the brief editor (spec §1.5) loads and shows. Shared by the server
// actions and the browser, so no server-only imports.
import type { Angle } from "./rules";

export type EditorBrief = {
  id: string;
  angle: Angle;
  headline: string;
  cta: string;
  show_price: boolean;
  scene: string;
  /** The product photo the image model gets (R9 D2): Change picks another. */
  reference_image_url: string | null;
};

export type EditorProduct = {
  id: string;
  title: string;
  image: string | null;
  /** The product's photos, packshots first, for Change photo. */
  images: string[];
  /** Formatted in code from Shopify (spec §4.3); null when the product has no price. */
  priceLine: string | null;
  /** The product's `proposed` briefs: the ones Generate approves. */
  briefs: EditorBrief[];
  /** Angles of its approved briefs in this campaign, so Add angle doesn't repeat them. */
  approvedAngles: Angle[];
};

export type EditorData = {
  campaign: { id: string; name: string; offer: string | null };
  products: EditorProduct[];
  /** Angles this campaign allows (offer only with an offer, social proof only with proof points). */
  allowedAngles: Angle[];
  avoid: string[];
  /** pricePerImage × COST_BUFFER of the generate model (spec §1.5). */
  costPerAd: number;
  usedToday: number;
  dailyLimit: number;
};
