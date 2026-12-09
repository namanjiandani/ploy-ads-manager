// The text check (spec §4.4 "OCR check", D1.1): the OCR model transcribes
// what the image really shows, with boxes, as structured output. Code then
// compares it strictly with the brief and checks the safe band (§6.3), in
// ./ocr-compare (pure, unit-tested). The prompt and the headline/CTA rules
// are S2's (spikes/image-gen/vision.mjs), which scored 60/60 with this
// model; the price line and extra text checks are #83's.
import "server-only";
import { Output } from "ai";
import sharp from "sharp";
import { z } from "zod";
import type { AiTrace } from "@/lib/ai/calls";
import { generateTextWithFallback, TextCallError, type TextAttempt } from "@/lib/ai/text";
import { DEFAULT_PLACEMENT, type AdPlacement } from "@/lib/placement";
import { compare, type Expected, type OcrResult } from "./ocr-compare";

export { ocrScore, passed, sameText, warningFor, type OcrResult } from "./ocr-compare";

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

const PROMPT = `You are an OCR engine checking an ad image. Transcribe every piece of text visible in the image EXACTLY as rendered, character by character. Preserve misspellings, missing or extra letters, capitalisation, punctuation and apostrophe style. Never correct or complete anything. If a glyph is malformed or ambiguous, write your best literal reading and mention it in "notes".

Treat text printed on the product itself (for example a brand logo on the item) separately: put it in "onProduct", not in "texts".

For each separate text block (a headline, a button label, a price, a caption...), give one entry. A headline that wraps over several lines is ONE entry with the lines joined by a single space. Give the block's bounding box as percentages of image width and height.`;

export type OcrOutcome = { ok: true; result: OcrResult; attempts: TextAttempt[] } | { ok: false; error: string; attempts: TextAttempt[] };

/**
 * Reads the image and checks it against the brief (headline, CTA and, when
 * shown, the price line, #83) and the placement's band (spec §6.3). `ok: false` means both OCR models failed: the ad is then
 * shown with "Text not checked". `opts.model` / `opts.fallback` are for the
 * evals' OCR bake-off (#231); the app always uses `MODELS.ocr`.
 */
export async function checkText(
  png: Buffer,
  expected: Expected,
  trace?: Omit<AiTrace, "skill">,
  placement: AdPlacement = DEFAULT_PLACEMENT,
  opts: { model?: string; fallback?: boolean } = {},
): Promise<OcrOutcome> {
  // S2 sent 720x1280 JPEGs: well under the vision model's image limits, and
  // enough for type set at ad sizes.
  const jpg = await sharp(png).resize({ width: 720 }).jpeg({ quality: 90 }).toBuffer();
  try {
    const r = await generateTextWithFallback<z.infer<typeof OcrSchema>>(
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

export const TEXT_NOT_CHECKED = "Text not checked";
