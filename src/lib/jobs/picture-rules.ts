// The picture check's verdict (spec §4.4, R11 D4), in code: what the vision
// model saw plus what the pixels measure. Pure, so it has unit tests.
import { HEADLINE_ZONE, type TextTone } from "../ads/text-layer.ts";

export type PictureRead = {
  /** Lettering that isn't printed on the product. */
  strayText: string[];
  /** The product's top edge, in percent of the height. Null when it isn't visible. */
  productTopPct: number | null;
  /** A flat or pasted-looking panel behind where the headline goes. */
  pastedBand: boolean;
};

/** Measured by code: the best tone for text over the headline area, and its contrast there. */
export type ToneMeasure = { tone: TextTone; contrast: number };

export type PictureCheck = {
  layered: true;
  extra_text: string[];
  product_top: number | null;
  pasted_band: boolean;
  tone: TextTone;
  contrast: number;
  problems: string[];
  model: string;
  cost_usd: number | null;
  attempts?: number;
};

export const MIN_CONTRAST = 4.5;

/** The headline covers at most this much; a product that starts lower is clear of it. */
const CLEAR_TOP_PCT = HEADLINE_ZONE.bottomTypical * 100;

export function judgePicture(read: PictureRead, measure: ToneMeasure, model = "", cost: number | null = null): PictureCheck {
  const stray = read.strayText.map((t) => t.trim()).filter(Boolean);
  const problems: string[] = [];
  if (stray.length) problems.push(`text appeared in the photo (${stray.map((t) => `"${t}"`).join(", ")}); show no added text`);
  // A vision model's box is a few points off, and one it can't have meant is ignored.
  const top = read.productTopPct;
  if (top !== null && top >= 0 && top <= 100 && top < CLEAR_TOP_PCT)
    problems.push("the product reached into the top third of the frame; step further back so its top edge is near the centre");
  if (measure.contrast < MIN_CONTRAST) problems.push("the background at the top was too busy; make it calmer and more even");
  if (read.pastedBand) problems.push("the top looked like a flat panel pasted over the photo; carry the scene's real background up to the top edge");
  return {
    layered: true,
    extra_text: stray,
    product_top: top,
    pasted_band: read.pastedBand,
    tone: measure.tone,
    contrast: Math.round(measure.contrast * 10) / 10,
    problems,
    model,
    cost_usd: cost,
  };
}

export const picturePassed = (c: PictureCheck) => c.problems.length === 0;

/** Strict order (spec §4.4): no stray text > product clear > contrast > no band. */
export function pictureScore(c: PictureCheck): number {
  const clear = c.product_top === null || c.product_top >= CLEAR_TOP_PCT;
  return (c.extra_text.length ? 0 : 8) + (clear ? 4 : 0) + (c.contrast >= MIN_CONTRAST ? 2 : 0) + (c.pasted_band ? 0 : 1);
}

/** The card's plain-language warning: the first miss in the same order. */
export function pictureWarning(c: PictureCheck): string | null {
  if (c.extra_text.length) return "The picture may show stray text.";
  if (c.product_top !== null && c.product_top < CLEAR_TOP_PCT) return "The headline may cover part of the product.";
  if (c.contrast < MIN_CONTRAST) return "The headline may be hard to read on this picture.";
  if (c.pasted_band) return "The background may look flat behind the headline.";
  return null;
}
