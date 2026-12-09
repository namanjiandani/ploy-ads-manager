// The text check's compare step (spec §4.4 "OCR check", #83): what the OCR
// model read, checked against the brief in code. Kept apart from ocr.ts (AI
// SDK, sharp, server-only) so it has unit tests, like placement.ts.
//
// - The headline, the CTA and, when the brief shows one, the price line
//   must each appear as one block, exactly (curly = straight quotes,
//   whitespace collapsed).
// - Every block must sit inside the placement's band (§6.3).
// - Any other block (not the headline, CTA or price, and not text on the
//   product itself) is "extra text": the prompt forbids it.
import { bandWarning, checkBand, DEFAULT_PLACEMENT, type AdPlacement, type BandEdge } from "../placement.ts";

/** One text block as the OCR model returns it, in percent of the image. */
export type TextBox = {
  text: string;
  role: "headline" | "button" | "price" | "other";
  xLeftPct: number;
  xRightPct: number;
  yTopPct: number;
  yBottomPct: number;
};

/** The OCR model's structured output (OcrSchema in ocr.ts). */
export type OcrRead = { texts: TextBox[]; onProduct: string[]; notes: string };

export type Box = { x0: number; y0: number; x1: number; y1: number };
export type FieldCheck = { text: string | null; exact: boolean; box: Box | null };

/** What the image must show. `price` is the code-formatted price line, null when the brief hides it. */
export type Expected = { headline: string; cta: string; price: string | null };

/** Stored in `ad_versions.ocr` (spec §3.2), plus what the retry prompt needs. */
export type OcrResult = {
  headline: FieldCheck;
  cta: FieldCheck;
  /** The price line (#83): null when the brief hides the price. Missing on rows from before #83: not checked. */
  price?: FieldCheck | null;
  /** Blocks that are not the headline, CTA or price (#83). Missing on rows from before #83. */
  extra_text?: string[];
  in_safe_band: boolean;
  /** The band this was checked against (#231). Missing on rows from before placements: Instagram's band. */
  placement?: AdPlacement;
  /** Image attempts this job made (1 or 2). Set when the version is saved. */
  attempts?: number;
  /** Plain descriptions of what missed, for the retry prompt and the warning. */
  problems: string[];
  /** Which band edge a box crossed, for the warning text. */
  out_of_band: BandEdge[];
  texts: TextBox[];
  model: string;
  cost_usd: number | null;
};

// Curly and straight apostrophes and quotes count as equal; whitespace is collapsed.
export const strict = (s: string) =>
  s
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

/** Strict text equality as the check uses it. */
export const sameText = (a: string, b: string) => strict(a) === strict(b);

function toBox(t: TextBox): Box {
  return { x0: t.xLeftPct / 100, y0: t.yTopPct / 100, x1: t.xRightPct / 100, y1: t.yBottomPct / 100 };
}

export function compare(
  read: OcrRead,
  expected: Expected,
  placement: AdPlacement = DEFAULT_PLACEMENT,
  model = "",
  cost: number | null = null,
): OcrResult {
  // The model sometimes adds an empty placeholder block.
  const texts = (read.texts ?? []).filter((t) => t.text.trim() !== "");
  const used = new Set<TextBox>();
  const field = (target: string, role: TextBox["role"]): FieldCheck => {
    const hit = texts.find((t) => !used.has(t) && sameText(t.text, target));
    // When nothing matches, report the block the model labelled with this
    // role, so the retry prompt can say what was drawn instead.
    const shown = hit ?? texts.find((t) => !used.has(t) && t.role === role) ?? null;
    if (shown) used.add(shown);
    return { text: shown?.text ?? null, exact: !!hit, box: shown ? toBox(shown) : null };
  };
  // Exact hits first, so a near-miss block of one field can't take another's.
  const headline = field(expected.headline, "headline");
  const cta = field(expected.cta, "button");
  const price = expected.price ? field(expected.price, "price") : null;

  // Extra text: a block none of the fields took. A piece of an expected line
  // (a headline the model split into two blocks, the "(was …)" part of a sale
  // price on its own) is not extra: the field's own check already reports it.
  const wanted = [expected.headline, expected.cta, expected.price].filter((s): s is string => !!s).map((s) => strict(s).toLowerCase());
  const extra = texts
    .filter((t) => !used.has(t))
    .map((t) => t.text)
    .filter((s) => !wanted.some((w) => w.includes(strict(s).toLowerCase())));

  const band = checkBand(texts, placement);

  const problems: string[] = [];
  if (!headline.exact) {
    problems.push(
      headline.text
        ? `the headline read "${headline.text}" instead of exactly "${expected.headline}"`
        : `the headline "${expected.headline}" was missing`,
    );
  }
  if (price && !price.exact) {
    problems.push(
      price.text
        ? `the price line read "${price.text}" instead of exactly "${expected.price}"`
        : `the price line "${expected.price}" was missing`,
    );
  }
  if (!cta.exact) {
    problems.push(
      cta.text ? `the button read "${cta.text}" instead of exactly "${expected.cta}"` : `the button text "${expected.cta}" was missing`,
    );
  }
  // Band misses are named per block, with where it was, so the retry prompt is concrete.
  problems.push(...band.problems);
  if (extra.length) {
    problems.push(`extra text ${extra.map((s) => `"${s}"`).join(", ")} appeared; show no text besides the headline, ${expected.price ? "the price line " : ""}and the button`);
  }

  return {
    headline,
    cta,
    price,
    extra_text: extra,
    in_safe_band: band.out.length === 0,
    placement,
    problems,
    out_of_band: band.out,
    texts,
    model,
    cost_usd: cost,
  };
}

// Rows from before #83 have no `price` / `extra_text`: those checks count as passed.
const priceOk = (r: OcrResult) => r.price?.exact ?? true;
const noExtra = (r: OcrResult) => !r.extra_text?.length;

/**
 * Which image the job keeps after a retry (spec §4.4 "keep the better
 * result"): headline > price > CTA > band > no extra text, each worth more
 * than everything below it.
 */
export function ocrScore(r: OcrResult): number {
  return (r.headline.exact ? 16 : 0) + (priceOk(r) ? 8 : 0) + (r.cta.exact ? 4 : 0) + (r.in_safe_band ? 2 : 0) + (noExtra(r) ? 1 : 0);
}

export function passed(r: OcrResult): boolean {
  return r.headline.exact && priceOk(r) && r.cta.exact && r.in_safe_band && noExtra(r);
}

/**
 * The ad's `warning` after two misses: the first problem in the score's order
 * (headline, price, CTA, band, extra text), in the marketer's words.
 * Instagram's chrome is named only for Instagram ads (#231).
 */
export function warningFor(r: OcrResult, placement: AdPlacement = r.placement ?? DEFAULT_PLACEMENT): string {
  if (!r.headline.exact) return "The headline may not read exactly as written.";
  if (r.price && !r.price.exact) return "The price may not read exactly as written.";
  if (!r.cta.exact) return "The button text may not read exactly as written.";
  if (!r.in_safe_band) return bandWarning(r.out_of_band, placement);
  if (r.extra_text?.length) return "The image may show text that isn't in the brief.";
  return bandWarning(r.out_of_band, placement);
}

