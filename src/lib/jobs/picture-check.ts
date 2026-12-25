// The picture check for layered ads (spec §4.4, R11 D4): the vision model
// looks for stray text, the product's top edge and a pasted-looking band;
// sharp measures the headline area and picks dark or light text. The verdict
// is code, in ./picture-rules.
import "server-only";
import { Output } from "ai";
import sharp from "sharp";
import { z } from "zod";
import type { AiTrace } from "@/lib/ai/calls";
import { generateTextWithFallback, TextCallError, type TextAttempt } from "@/lib/ai/text";
import { contrastRatio, HEADLINE_ZONE, hexToRgb, luminance, SHADE, TONES, type TextTone } from "@/lib/ads/text-layer";
import { judgePicture, type PictureCheck, type ToneMeasure } from "./picture-rules";

const Schema = z.object({
  strayText: z
    .array(z.string())
    .describe("Every piece of readable lettering that is NOT physically part of the product or its packaging: captions, headlines, watermarks, buttons, signs. Empty when there is none"),
  productVisible: z.boolean(),
  productTopPct: z.number().describe("The product's highest point, as a percent of the image height measured from the top edge (0 = top, 100 = bottom). Ignore hands, people and props. 0 if the product isn't visible"),
  pastedBand: z
    .boolean()
    .describe("True only when the upper part looks like a separate flat panel, colour block or gradient laid over the photo, usually with a visible horizontal edge. A real plain wall, clear sky or blurred room that belongs to the scene is false"),
});

const PROMPT = `You are checking a product photo before a headline is placed over its upper third. Look at the whole image and answer the questions in the schema. Lettering printed on the product, its label or its packaging is part of the product: never report it as stray text.`;

export type PictureOutcome =
  | { ok: true; check: PictureCheck; attempts: TextAttempt[] }
  | { ok: false; error: string; tone: TextTone; attempts: TextAttempt[] };

export async function checkPicture(png: Buffer, trace?: Omit<AiTrace, "skill">): Promise<PictureOutcome> {
  const measured = measureTone(png);
  const jpg = await sharp(png).resize({ width: 720 }).jpeg({ quality: 88 }).toBuffer();
  try {
    const [measure, r] = await Promise.all([
      measured,
      generateTextWithFallback<z.infer<typeof Schema>>(
        "ocr",
        {
          messages: [{ role: "user", content: [{ type: "file", data: jpg, mediaType: "image/jpeg" }, { type: "text", text: PROMPT }] }],
          temperature: 0,
          output: Output.object({ schema: Schema, name: "picture_check" }),
        },
        { timeoutMs: 45_000, fallbackTimeoutMs: 30_000, trace: trace && { ...trace, skill: "picture_check" } },
      ),
    ]);
    const o = r.output;
    const read = { strayText: o.strayText, productTopPct: o.productVisible ? o.productTopPct : null, pastedBand: o.pastedBand };
    return { ok: true, check: judgePicture(read, measure, r.model, r.costUsd), attempts: r.attempts };
  } catch (error) {
    const attempts = error instanceof TextCallError ? error.attempts : [];
    const tone = await measured.then((m) => m.tone, () => "dark" as const);
    return { ok: false, error: error instanceof Error ? error.message : String(error), tone, attempts };
  }
}

/**
 * Contrast of dark and light text over the headline area, with the layer's
 * own shade on top. Uses the weak spots (the 10th percentile of a coarse
 * grid), since one dark corner is enough to lose a word.
 */
export async function measureTone(png: Buffer): Promise<ToneMeasure> {
  const W = 24;
  const H = 96;
  const { data, info } = await sharp(png).removeAlpha().resize(W, H, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const scores = (["dark", "light"] as const).map((tone) => {
    const shade = TONES[tone].shade.split(",").map(Number);
    const text = luminance(...hexToRgb(TONES[tone].text)!);
    const cells: number[] = [];
    for (let y = Math.floor(HEADLINE_ZONE.top * H); y < Math.ceil(HEADLINE_ZONE.bottomTypical * H); y++) {
      const at = y / H;
      // The same three stops as shadeCss.
      const mid = SHADE.from * 0.72;
      const a = at < 0.22 ? SHADE.from + ((mid - SHADE.from) * at) / 0.22 : at < SHADE.end ? mid * (1 - (at - 0.22) / (SHADE.end - 0.22)) : 0;
      for (let x = 2; x < W - 2; x++) {
        const i = (y * W + x) * info.channels;
        const px = [0, 1, 2].map((k) => data[i + k] * (1 - a) + shade[k] * a);
        cells.push(contrastRatio(luminance(px[0], px[1], px[2]), text));
      }
    }
    cells.sort((p, q) => p - q);
    return { tone, contrast: cells[Math.floor(cells.length * 0.1)] };
  });
  return scores[0].contrast >= scores[1].contrast ? scores[0] : scores[1];
}
