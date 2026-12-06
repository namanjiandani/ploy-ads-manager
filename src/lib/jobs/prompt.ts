// The image prompt (spec §4.4 "Generation"). Built on S2's arm A prompt
// (spikes/image-gen/briefs.mjs, `promptA`): the model draws the headline and
// CTA itself. Placement is given in pixels of the model's own output size,
// because S2 found that vague wording caused part of the placement misses.
import "server-only";
import type { KitColors, KitFonts } from "@/lib/brand-kit";
import { SAFE_BAND } from "@/lib/config";

export type ImagePromptInput = {
  product: { title: string; productType: string | null };
  brief: { headline: string; cta: string; scene: string };
  /** Formatted in code from Shopify (spec §4.3); null when the brief hides it. */
  priceText: string | null;
  kit: {
    name: string;
    colors: Partial<KitColors> | null;
    fonts: Partial<KitFonts> | null;
    imageryStyle: string | null;
    voiceAdjectives: string[];
  };
  /** Active `rule` standing notes (spec §2.3). */
  rules: string[];
  /** The model's output size, so the margins are in its own pixels. */
  size: { width: number; height: number };
};

/** The text band in pixels of an image of this size (spec §6.3), rounded inwards to 5 px. */
export function safeBandPx({ width, height }: { width: number; height: number }) {
  const top = Math.ceil((height * SAFE_BAND.top) / 5) * 5;
  const bottom = Math.floor((height * (1 - SAFE_BAND.bottom)) / 5) * 5;
  const side = Math.ceil((width * SAFE_BAND.side) / 5) * 5;
  // The Reels button rail: below railY, text stays left of railX.
  const railX = Math.floor((width * SAFE_BAND.rail.x) / 5) * 5;
  const railY = Math.ceil((height * SAFE_BAND.rail.y) / 5) * 5;
  return { top, bottom, side, railX, railY };
}

/** The band as one prompt sentence, shared by generate and edit. */
function bandSentence(band: ReturnType<typeof safeBandPx>): string {
  return `Every piece of text must sit between y=${band.top} and y=${band.bottom} and at least ${band.side} px from the left and right edges; below y=${band.railY}, keep text left of x=${band.railX}, where the app's side buttons sit.`;
}

export function imagePrompt(input: ImagePromptInput): string {
  const { width, height } = input.size;
  const band = safeBandPx(input.size);
  // S2's arm A layout (Sunburst 10/10 in the band): headline 15-35% of the
  // height, button 45-63%, given here in percent and in this canvas's pixels.
  const at = (pct: number) => Math.round((height * pct) / 100 / 5) * 5;
  const headline = { top: Math.max(band.top, at(15)), bottom: at(35) };
  const button = { top: at(45), bottom: Math.min(band.bottom - 10, at(63)) };
  const c = input.kit.colors ?? {};
  const textColour = c.text ?? "#1f1f1f";
  const buttonColour = c.accent ?? c.primary ?? "#111111";
  const headlineFont = input.kit.fonts?.heading ? `a bold typeface like ${input.kit.fonts.heading}` : "a bold, clean sans-serif";
  const productName = [input.product.title, input.product.productType].filter(Boolean).join(", ");
  const sentence = (s: string) => s.trim().replace(/[.\s]+$/, "") + ".";

  const style = [
    `Photorealistic premium product photography for a vertical 9:16 full-screen social media story ad for ${input.kit.name}.`,
    input.kit.imageryStyle && `Imagery style: ${sentence(input.kit.imageryStyle)}`,
    input.kit.voiceAdjectives.length > 0 && `The ad should feel ${input.kit.voiceAdjectives.join(", ")}.`,
    `Scene: ${sentence(input.brief.scene)}`,
  ]
    .filter(Boolean)
    .join(" ");

  const fidelity = `The product in the reference image is ${productName}. Reproduce it exactly as in the reference: same shape, colours, print and details. Do not redesign or recolour the product, and do not add text to it.`;

  const colours = [c.primary && `primary ${c.primary}`, c.accent && `accent ${c.accent}`, c.background && `background ${c.background}`, c.text && `text ${c.text}`]
    .filter(Boolean)
    .join(", ");

  const text = [
    `Typography is part of the ad. The image is ${width}x${height} pixels. Render exactly this headline, character for character: "${input.brief.headline}". Set it large in ${headlineFont}, in ${textColour} (or white if the background behind it is dark), on one to three lines, centred horizontally, between 15% and 35% of the image height (y=${headline.top} to y=${headline.bottom}).`,
    `Below it, between 45% and 63% of the image height (y=${button.top} to y=${button.bottom}), render a rounded pill-shaped button filled with ${buttonColour} containing exactly the text "${input.brief.cta}" in a clean, legible sans-serif with strong contrast.`,
    input.priceText &&
      `Directly above the button, inside the same area, render exactly this price line in smaller type: "${input.priceText}".`,
    `The app's profile bar covers the top 14% and its buttons cover the bottom 35% of the screen, so text there is hidden. Every piece of text must sit between y=${band.top} and y=${band.bottom} (14% to 65% of the height) and at least ${band.side} px from the left and right edges; below y=${band.railY}, keep text left of x=${band.railX}, where the app's side buttons sit. The bottom 35% (below y=${band.bottom}) shows only the scene, never text: if the product sits in the middle of the frame, place the button over the scene above y=${band.bottom} rather than below the product.`,
    "Integrate the type naturally into the scene lighting.",
    `No other text, logos, watermarks or UI anywhere in the image${input.priceText ? " besides the headline, the button and the price line" : " besides the headline and the button"}.`,
  ]
    .filter(Boolean)
    .join(" ");

  return [
    style,
    fidelity,
    colours && `Brand colours: ${colours}.`,
    text,
    input.rules.length > 0 && `Rules (always follow):\n${input.rules.map((r) => `- ${r}`).join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Added to the prompt for the one retry after an OCR miss (spec §4.4): names the problem. */
export function retryNote(problems: string[]): string {
  return `IMPORTANT, the previous attempt had these problems, fix them: ${problems.join("; ")}.`;
}

// --- Edits (spec §4.4 "Edit") --------------------------------------------------

/**
 * The instruction for a direct headline or CTA change (spec §4.4, D1.1),
 * stored in `ad_versions.instruction` and `feedback.text`. Double quotes,
 * because headlines often hold an apostrophe.
 */
export function fieldInstruction(field: "headline" | "cta", value: string): string {
  return field === "headline" ? `Change only the headline to "${value}"` : `Change only the button text to "${value}"`;
}

/**
 * "Fix text placement" (spec §1.7): what the last text check found, turned
 * into an edit. Null when there is nothing specific to fix.
 */
export function placementInstruction(ocr: {
  headline: { exact: boolean };
  cta: { exact: boolean };
  in_safe_band: boolean;
}, expected: { headline: string; cta: string }): string | null {
  const parts: string[] = [];
  if (!ocr.headline.exact) parts.push(`make the headline read exactly "${expected.headline}"`);
  if (!ocr.cta.exact) parts.push(`make the button read exactly "${expected.cta}"`);
  if (!ocr.in_safe_band) parts.push("move the text into the safe area described below, keeping its words, font and style");
  if (!parts.length) return null;
  const sentence = parts.join(", and ");
  return `Fix the text only: ${sentence}`;
}

/**
 * The edit prompt: the current image is the only input picture. Built on
 * S2's text-edit prompt (spikes/image-gen/briefs.mjs, `promptTextEdit`),
 * which kept the CTA in 18/18 headline edits, made generic for any
 * instruction, plus the spec's "keep everything else the same" and the band
 * in this model's pixels.
 */
export function editPrompt(input: {
  instruction: string;
  /** The text the edited image must show (the instruction's change applied). */
  brief: { headline: string; cta: string };
  priceText: string | null;
  size: { width: number; height: number };
}): string {
  const band = safeBandPx(input.size);
  const sentence = (s: string) => s.trim().replace(/[.\s]+$/, "") + ".";
  const text = [`the headline "${input.brief.headline}"`, `the button text "${input.brief.cta}"`, input.priceText && `the price line "${input.priceText}"`]
    .filter(Boolean)
    .join(", ");
  return [
    `Edit this image. ${sentence(input.instruction)} If you change text, set it in the same font, colour, size and style as the current text.`,
    `Keep the product, scene, lighting, colours, layout and everything else exactly the same. After the edit the image shows exactly this text and no other: ${text}.`,
    `The image is ${input.size.width}x${input.size.height} pixels. ${bandSentence(band)}`,
  ].join("\n\n");
}
