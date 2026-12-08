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
import { SAFE_BAND } from "@/lib/config";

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
  /** Image attempts this job made (1 or 2). Set when the version is saved. */
  attempts?: number;
  /** Plain descriptions of what missed, for the retry prompt and the warning. */
  problems: string[];
  /** Which band edge a box crossed, for the warning text. */
  out_of_band: ("top" | "bottom" | "side" | "rail")[];
  texts: TextBox[];
  model: string;
  cost_usd: number | null;
};

export type OcrOutcome = { ok: true; result: OcrResult; attempts: TextAttempt[] } | { ok: false; error: string; attempts: TextAttempt[] };

/**
 * Reads the image and checks it against the brief. `ok: false` means both
 * OCR models failed: the ad is then shown with "Text not checked".
 */
export async function checkText(
  png: Buffer,
  expected: { headline: string; cta: string },
  trace?: Omit<AiTrace, "skill">,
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
      { timeoutMs: 45_000, fallbackTimeoutMs: 30_000, trace: trace && { ...trace, skill: "ocr" } },
    );
    return { ok: true, result: compare(r.output, expected, r.model, r.costUsd), attempts: r.attempts };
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

function compare(read: OcrRead, expected: { headline: string; cta: string }, model: string, cost: number | null): OcrResult {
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

  const tol = SAFE_BAND.tolerance * 100;
  const top = SAFE_BAND.top * 100 - tol;
  const bottom = (1 - SAFE_BAND.bottom) * 100 + tol;
  const left = SAFE_BAND.side * 100 - tol;
  const right = (1 - SAFE_BAND.side) * 100 + tol;
  const railX = SAFE_BAND.rail.x * 100 + tol;
  const railY = SAFE_BAND.rail.y * 100 + tol;
  const out = new Set<"top" | "bottom" | "side" | "rail">();
  // Named per block, with where it was, so the retry prompt is concrete.
  const placement: string[] = [];
  const name = (t: TextBox) => (t.role === "button" ? "the button" : t.role === "headline" ? "the headline" : t.role === "price" ? "the price line" : `the text "${t.text}"`);
  for (const t of texts) {
    if (t.yTopPct < top) {
      out.add("top");
      placement.push(`${name(t)} started at ${Math.round(t.yTopPct)}% of the height; it must start below ${Math.round(SAFE_BAND.top * 100)}%`);
    }
    if (t.yBottomPct > bottom) {
      out.add("bottom");
      placement.push(
        `${name(t)} ended at ${Math.round(t.yBottomPct)}% of the height, inside the bottom area the app's buttons cover; it must end above ${Math.round((1 - SAFE_BAND.bottom) * 100)}%, so move it up`,
      );
    }
    if (t.xLeftPct < left || t.xRightPct > right) {
      out.add("side");
      placement.push(`${name(t)} came within ${Math.round(Math.min(t.xLeftPct, 100 - t.xRightPct))}% of a side edge; keep ${Math.round(SAFE_BAND.side * 100)}% clear`);
    }
    // The Reels side buttons (spec §6.3): low and far right is covered too.
    if (t.yBottomPct > railY && t.xRightPct > railX) {
      out.add("rail");
      placement.push(
        `${name(t)} reached ${Math.round(t.xRightPct)}% of the width below ${Math.round(SAFE_BAND.rail.y * 100)}% of the height, under the app's side buttons; keep it left of ${Math.round(SAFE_BAND.rail.x * 100)}%`,
      );
    }
  }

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
  problems.push(...placement);

  return {
    headline,
    cta,
    in_safe_band: out.size === 0,
    problems,
    out_of_band: [...out],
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

/** The ad's `warning` after two misses: the first problem, in the marketer's words. */
export function warningFor(r: OcrResult): string {
  if (!r.headline.exact) return "The headline may not read exactly as written.";
  if (!r.cta.exact) return "The button text may not read exactly as written.";
  if (r.out_of_band.includes("top")) return "The headline may sit under Instagram's top bar.";
  if (r.out_of_band.includes("bottom")) return "Some text may sit under Instagram's bottom buttons.";
  if (r.out_of_band.includes("rail")) return "Some text may sit under Instagram's side buttons.";
  return "Some text may sit too close to the edge.";
}

export const TEXT_NOT_CHECKED = "Text not checked";
