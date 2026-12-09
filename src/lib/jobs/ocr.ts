// The text check (spec §4.4 "OCR check", D1.1): the OCR model transcribes
// what the image really shows, with boxes, as structured output. Code then
// compares it strictly with the brief and checks the safe band (§6.3). The
// prompt and the compare rules are S2's (spikes/image-gen/vision.mjs), which
// scored 60/60 with this model.
import "server-only";
import { Output } from "ai";
import sharp from "sharp";
import { z } from "zod";
import type { AiTrace } from "@/lib/ai/calls";
import { generateTextWithFallback, TextCallError, type TextAttempt } from "@/lib/ai/text";
import { bandWarning, checkBand, DEFAULT_PLACEMENT, type AdPlacement, type BandEdge } from "@/lib/placement";

const OcrSchema = z.object({
  texts: z
    .array(
      z.object({
        text: z.string().describe("Exactly as rendered, lines of one block joined by a single space"),
        role: z.enum(["headline", "button", "price", "other"]),
        xLeftPct: z.number().describe("Left edge, percent of image width"),
        xRightPct: z.number().describe("Right edge, percent of image width"),
        yTopPct: z.number().describe("Top edge, percent of image height"),
        yBottomPct: z.number().describe("Bottom edge, percent of image height"),
      }),
    )
    .describe("Every text block outside the product itself"),
  onProduct: z.array(z.string()).describe("Text printed on the product (a logo on the item), kept apart"),
  notes: z.string().describe("Malformed or ambiguous glyphs, else empty"),
});
type OcrRead = z.infer<typeof OcrSchema>;
type TextBox = OcrRead["texts"][number];

const PROMPT = `You are an OCR engine checking an ad image. Transcribe every piece of text visible in the image EXACTLY as rendered, character by character. Preserve misspellings, missing or extra letters, capitalisation, punctuation and apostrophe style. Never correct or complete anything. If a glyph is malformed or ambiguous, write your best literal reading and mention it in "notes".

Treat text printed on the product itself (for example a brand logo on the item) separately: put it in "onProduct", not in "texts".

For each separate text block (a headline, a button label, a price, a caption...), give one entry. A headline that wraps over several lines is ONE entry with the lines joined by a single space. Give the block's bounding box as percentages of image width and height.`;

type Box = { x0: number; y0: number; x1: number; y1: number };
type FieldCheck = { text: string | null; exact: boolean; box: Box | null };

/** Stored in `ad_versions.ocr` (spec §3.2), plus what the retry prompt needs. */
export type OcrResult = {
  headline: FieldCheck;
  cta: FieldCheck;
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

export type OcrOutcome = { ok: true; result: OcrResult; attempts: TextAttempt[] } | { ok: false; error: string; attempts: TextAttempt[] };

/**
 * Reads the image and checks it against the brief and the placement's band
 * (spec §6.3). `ok: false` means both OCR models failed: the ad is then
 * shown with "Text not checked". `opts.model` / `opts.fallback` are for the
 * evals' OCR bake-off (#231); the app always uses `MODELS.ocr`.
 */
export async function checkText(
  png: Buffer,
  expected: { headline: string; cta: string },
  trace?: Omit<AiTrace, "skill">,
  placement: AdPlacement = DEFAULT_PLACEMENT,
  opts: { model?: string; fallback?: boolean } = {},
): Promise<OcrOutcome> {
  // S2 sent 720x1280 JPEGs: well under the vision model's image limits, and
  // enough for type set at ad sizes.
  const jpg = await sharp(png).resize({ width: 720 }).jpeg({ quality: 90 }).toBuffer();
  try {
    const r = await generateTextWithFallback<OcrRead>(
      "ocr",
      {
        messages: [
          {
            role: "user",
            content: [
              { type: "file", data: jpg, mediaType: "image/jpeg" },
              { type: "text", text: PROMPT },
            ],
          },
        ],
        temperature: 0,
        output: Output.object({ schema: OcrSchema, name: "ocr" }),
      },
      { timeoutMs: 45_000, fallbackTimeoutMs: 30_000, trace: trace && { ...trace, skill: "ocr" }, model: opts.model, fallback: opts.fallback },
    );
    return { ok: true, result: compare(r.output, expected, placement, r.model, r.costUsd), attempts: r.attempts };
  } catch (error) {
    const attempts = error instanceof TextCallError ? error.attempts : [];
    return { ok: false, error: error instanceof Error ? error.message : String(error), attempts };
  }
}

// Curly and straight apostrophes and quotes count as equal; whitespace is collapsed.
const strict = (s: string) =>
  s
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();

function compare(read: OcrRead, expected: { headline: string; cta: string }, placement: AdPlacement, model: string, cost: number | null): OcrResult {
  // The model sometimes adds an empty placeholder block.
  const texts = (read.texts ?? []).filter((t) => t.text.trim() !== "");
  const field = (target: string, role: TextBox["role"]): FieldCheck => {
    const hit = texts.find((t) => strict(t.text) === strict(target));
    // When nothing matches, report the block the model labelled with this
    // role, so the retry prompt can say what was drawn instead.
    const shown = hit ?? texts.find((t) => t.role === role) ?? null;
    return { text: shown?.text ?? null, exact: !!hit, box: shown ? toBox(shown) : null };
  };
  const headline = field(expected.headline, "headline");
  const cta = field(expected.cta, "button");
  // Band misses are named per block, with where it was, so the retry prompt is concrete.
  const band = checkBand(texts, placement);

  const problems: string[] = [];
  if (!headline.exact) {
    problems.push(
      headline.text
        ? `the headline read "${headline.text}" instead of exactly "${expected.headline}"`
        : `the headline "${expected.headline}" was missing`,
    );
  }
  if (!cta.exact) {
    problems.push(
      cta.text ? `the button read "${cta.text}" instead of exactly "${expected.cta}"` : `the button text "${expected.cta}" was missing`,
    );
  }
  problems.push(...band.problems);

  return {
    headline,
    cta,
    in_safe_band: band.out.length === 0,
    placement,
    problems,
    out_of_band: band.out,
    texts,
    model,
    cost_usd: cost,
  };
}

function toBox(t: TextBox): Box {
  return { x0: t.xLeftPct / 100, y0: t.yTopPct / 100, x1: t.xRightPct / 100, y1: t.yBottomPct / 100 };
}

/** Exact text first, then inside the band (spec §4.4 "keep the better result"). */
export function ocrScore(r: OcrResult): number {
  return (r.headline.exact ? 4 : 0) + (r.cta.exact ? 2 : 0) + (r.in_safe_band ? 1 : 0);
}

export function passed(r: OcrResult): boolean {
  return r.headline.exact && r.cta.exact && r.in_safe_band;
}

/**
 * The ad's `warning` after two misses: the first problem, in the marketer's
 * words. Instagram's chrome is named only for Instagram ads (#231).
 */
export function warningFor(r: OcrResult, placement: AdPlacement = r.placement ?? DEFAULT_PLACEMENT): string {
  if (!r.headline.exact) return "The headline may not read exactly as written.";
  if (!r.cta.exact) return "The button text may not read exactly as written.";
  return bandWarning(r.out_of_band, placement);
}

/** Strict text equality as the check uses it (curly = straight quotes, whitespace collapsed), for the evals' price check. */
export const sameText = (a: string, b: string) => strict(a) === strict(b);

export const TEXT_NOT_CHECKED = "Text not checked";
