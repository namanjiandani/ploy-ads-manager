// The image prompt (spec §4.4 "Generation"), image_generate@3 / image_edit@3,
// and image_generate@4 when the brief has an art-direction plan (Track 5;
// see planStyle below)
// (#231, #232). Built on S2's arm A prompt (spikes/image-gen/briefs.mjs, `promptA`):
// the model draws the headline and CTA itself. Placement is given in pixels
// of the model's own output size, because S2 found that vague wording caused
// part of the placement misses.
//
// The ad's placement (spec §6.3) sets the layout:
// - website: a balanced three-band editorial layout inside clean 6% margins:
//   headline 8-28% of the height, the hero product 26-70%, then an optional
//   price line and the button 70-84%, whose bottom edge ends above 86% (#232:
//   at 74-92% buttons landed at 91-95%, so the 94% band verdict hung on a
//   point or two of OCR box jitter; Sunburst lands 2-3 points below the
//   stated limit, so the limit sits well above the band's 94%).
// - instagram: S2's proven zones (headline 15-35%, button 45-63%) inside
//   Meta's Stories/Reels band, clear of the Reels button rail.
// Both share the same studio art direction and product-fidelity wording.
import "server-only";
import type { KitColors, KitFonts } from "@/lib/brand-kit";
import type { ArtDirectionPlan } from "@/lib/briefs/art-direction-rules";
import { DEFAULT_PLACEMENT, SAFE_BANDS, type AdPlacement } from "@/lib/placement";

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
  /** Where the ad runs (spec §6.3); website when left out. */
  placement?: AdPlacement;
  /** The model's output size, so the margins are in its own pixels. */
  size: { width: number; height: number };
  /** The brief's art-direction plan (image_generate@4, Track 5). Without one the prompt is exactly image_generate@3. */
  artDirection?: ArtDirectionPlan | null;
};

/**
 * The placement's text band in pixels of an image of this size (spec §6.3),
 * rounded inwards to 5 px. `railX`/`railY` only for Instagram.
 */
export function safeBandPx({ width, height }: { width: number; height: number }, placement: AdPlacement = DEFAULT_PLACEMENT) {
  const b = SAFE_BANDS[placement];
  const top = Math.ceil((height * b.top) / 5) * 5;
  const bottom = Math.floor((height * (1 - b.bottom)) / 5) * 5;
  const side = Math.ceil((width * b.side) / 5) * 5;
  // The Reels button rail: below railY, text stays left of railX.
  const rail = b.rail ? { x: Math.floor((width * b.rail.x) / 5) * 5, y: Math.ceil((height * b.rail.y) / 5) * 5 } : null;
  return { top, bottom, side, rail };
}

/** The band as one or two prompt sentences, shared by generate and edit. */
function bandSentence(size: { width: number; height: number }, placement: AdPlacement): string {
  const band = safeBandPx(size, placement);
  if (placement === "instagram") {
    return `The app's profile bar covers the top 14% and its buttons cover the bottom 35% of the screen, so text there is hidden. Every piece of text must sit between y=${band.top} and y=${band.bottom} (14% to 65% of the height) and at least ${band.side} px from the left and right edges; below y=${band.rail!.y}, keep text left of x=${band.rail!.x}, where the app's side buttons sit.`;
  }
  return `Keep a clean margin of at least 6% on every side: every piece of text, including the whole button, sits between x=${band.side} and x=${size.width - band.side} and between y=${band.top} and y=${band.bottom}.`;
}

const sentence = (s: string) => s.trim().replace(/[.\s]+$/, "") + ".";

export function imagePrompt(input: ImagePromptInput): string {
  const placement = input.placement ?? DEFAULT_PLACEMENT;
  const { width, height } = input.size;
  const at = (pct: number) => Math.round((height * pct) / 100 / 5) * 5;
  const c = input.kit.colors ?? {};
  const textColour = c.text ?? "#1f1f1f";
  const buttonColour = c.accent ?? c.primary ?? "#111111";
  const headlineFont = input.kit.fonts?.heading ? `a refined, bold display typeface like ${input.kit.fonts.heading}` : "a refined, bold sans-serif";
  const productName = [input.product.title, input.product.productType].filter(Boolean).join(", ");
  const format = placement === "instagram" ? "full-screen Instagram Stories / Reels ad" : "website display ad for a product or landing page";

  const plan = input.artDirection ?? null;
  const style = plan
    ? planStyle(plan, input, format)
    : [
        `A studio-grade, art-directed vertical 9:16 ${format} for ${input.kit.name}: premium commercial product photography with the polish of a high-end brand campaign.`,
        input.kit.imageryStyle && `Imagery style: ${sentence(input.kit.imageryStyle)}`,
        input.kit.voiceAdjectives.length > 0 && `The ad should feel ${input.kit.voiceAdjectives.join(", ")}.`,
        `Scene: ${sentence(input.brief.scene)}`,
        "Art direction: one clear focal point, a restrained palette, soft directional key light with gentle fill, and natural contact shadows so the product sits in the scene, not pasted on. Crisp focus on the product, a calm uncluttered background behind the text.",
      ]
        .filter(Boolean)
        .join(" ");

  const fidelity = `The product in the reference image is ${productName}. It is the hero: reproduce it faithfully from the reference, with the exact shape, proportions, colours, materials, print, label and details, lit by the same light as the scene. Do not redesign, recolour, crop or simplify the product, do not add text or logos to it, and keep it unobstructed.`;

  const colours = [c.primary && `primary ${c.primary}`, c.accent && `accent ${c.accent}`, c.background && `background ${c.background}`, c.text && `text ${c.text}`]
    .filter(Boolean)
    .join(", ");

  const button = `a high-contrast rounded pill-shaped button filled with ${buttonColour} containing exactly the text "${input.brief.cta}" in a clean, legible sans-serif`;
  const headline = `Render exactly this headline, character for character: "${input.brief.headline}". Set it large in ${headlineFont}, in ${textColour} (or white if the background behind it is dark), on one to three lines, centred horizontally, with generous letter spacing and line height`;
  let layout: string[];
  if (placement === "website") {
    const head = { top: at(8), bottom: at(28) };
    const hero = { top: at(26), bottom: at(70) };
    const low = { top: at(70), bottom: at(84) };
    const lowLimit = at(86);
    layout = [
      `Typography is part of the design. The image is ${width}x${height} pixels. Use a balanced three-band editorial layout:`,
      `1. Headline zone, ${head.top}-${head.bottom} px from the top (8% to 28% of the height). ${headline}.`,
      plan
        ? `2. Hero zone, y=${hero.top} to y=${hero.bottom} (26% to 70%): the product, about ${plan.product.frame_share}% of the image height, ${POSITION_WORDS[plan.product.position]} and unobstructed, with no text over it. This layout takes precedence over any framing in the scene description.`
        : `2. Hero zone, y=${hero.top} to y=${hero.bottom} (26% to 70%): the product, large, centred and unobstructed, with no text over it. This layout takes precedence over any framing in the scene description.`,
      `3. Lower zone, y=${low.top} to y=${low.bottom} (70% to 84%): ${input.priceText ? `first exactly this price line in smaller type, "${input.priceText}", then below it ` : ""}${button}, centred horizontally. The button's bottom edge ends above y=${lowLimit} (86% of the height); below that is empty scene.`,
      bandSentence(input.size, placement),
    ];
  } else {
    const band = safeBandPx(input.size, placement);
    // S2's arm A layout (Sunburst 10/10 in the band): headline 15-35% of the
    // height, button 45-63%, in percent and in this canvas's pixels.
    const head = { top: Math.max(band.top, at(15)), bottom: at(35) };
    const btn = { top: at(45), bottom: Math.min(band.bottom - 10, at(63)) };
    layout = [
      `Typography is part of the design. The image is ${width}x${height} pixels. ${headline}, between 15% and 35% of the image height (y=${head.top} to y=${head.bottom}).`,
      `Below it, between 45% and 63% of the image height (y=${btn.top} to y=${btn.bottom}), render ${button}.`,
      input.priceText && `Directly above the button, inside the same area, render exactly this price line in smaller type: "${input.priceText}".`,
      bandSentence(input.size, placement),
      `The bottom 35% (below y=${band.bottom}) shows only the scene, never text: if the product sits in the middle of the frame, place the button over the scene above y=${band.bottom} rather than below the product.`,
    ].filter((s): s is string => !!s);
  }

  const text = [
    ...layout,
    plan ? TYPE_PLAN_WORDS[plan.type_plan](plan, textColour) : "Integrate the type cleanly with the scene lighting, with strong contrast against what sits behind it.",
    `No other text, logos, watermarks or UI anywhere in the image${input.priceText ? " besides the headline, the price line and the button" : " besides the headline and the button"}.`,
  ].join(" ");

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

// --- image_generate@4: the art-direction plan (Track 5) --------------------------

const ARCHETYPE_WORDS: Record<ArtDirectionPlan["archetype"], string> = {
  hero_still_life: "a campaign hero still life: the product alone as a sculptural object on a considered surface",
  lifestyle_in_use: "an editorial lifestyle photograph: the product in real use by a person in a real place, candid and unposed",
  flat_lay: "an overhead flat lay: the product arranged on a styled surface with a few objects, shot straight down",
  texture_macro: "a close, tactile detail shot that shows the product's material, finish and contents, the whole product still recognisable",
  color_block: "a bold colour-block studio shot: a flat, saturated seamless backdrop and crisp graphic shadows",
  gift_moment: "a gifting moment: the product as a gift, being given or unwrapped, with wrapping paper and ribbon",
};
const CAMERA_WORDS: Record<ArtDirectionPlan["camera"]["angle"], string> = {
  eye_level: "at eye level",
  three_quarter: "from a three-quarter angle",
  low_angle: "from a low angle looking slightly up",
  high_angle: "from a high angle looking down",
  overhead: "from directly overhead",
};
const DISTANCE_WORDS: Record<ArtDirectionPlan["camera"]["distance"], string> = { close_up: "close up", medium: "a medium shot", wide: "a wide shot" };
const POSITION_WORDS: Record<ArtDirectionPlan["product"]["position"], string> = {
  center: "centred",
  center_left: "just left of centre",
  center_right: "just right of centre",
  lower_center: "centred low in the frame",
};
const TYPE_PLAN_WORDS: Record<ArtDirectionPlan["type_plan"], (p: ArtDirectionPlan, text: string) => string> = {
  negative_space: () => "Set the type straight on the calm, plain backdrop above and below the product, with strong contrast against it.",
  color_band: (p, text) =>
    `Behind the headline, a flat band of ${p.palette_lead === "natural" ? "a colour taken from the scene" : p.palette_lead} spans the full width of the headline zone; set the headline on it in ${text} or white, whichever contrasts more.`,
  darkened_photo: () => "The photo runs full-bleed; gently darken it behind the headline and the lower zone with a soft gradient so the type reads in white.",
};

/** The style paragraph from a plan: it replaces @3's generic "premium product photography" lines. */
function planStyle(plan: ArtDirectionPlan, input: ImagePromptInput, format: string): string {
  const lead = plan.palette_lead === "natural" ? "the scene's own natural colours lead the palette" : `${plan.palette_lead} leads the palette`;
  const props = plan.props.length ? `Props: ${plan.props.join(", ")}; plain, with no text or logos on them.` : "No props: the product stands alone.";
  return [
    `A studio-grade, art-directed vertical 9:16 ${format} for ${input.kit.name}: ${ARCHETYPE_WORDS[plan.archetype]}.`,
    input.kit.imageryStyle && `Imagery style: ${sentence(input.kit.imageryStyle)}`,
    input.kit.voiceAdjectives.length > 0 && `The ad should feel ${input.kit.voiceAdjectives.join(", ")}.`,
    `Scene: ${sentence(plan.scene ?? input.brief.scene)}`,
    `Camera: ${DISTANCE_WORDS[plan.camera.distance]}, ${CAMERA_WORDS[plan.camera.angle]}.`,
    `The product rests on ${sentence(plan.product.resting_surface)} Backdrop: ${sentence(plan.surface)}`,
    `Lighting: ${sentence(plan.lighting)} Natural contact shadows so the product sits in the scene, not pasted on; crisp focus on the product.`,
    props,
    `Colour: ${lead}.`,
  ]
    .filter(Boolean)
    .join(" ");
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
  /** #83; missing on older rows. */
  price?: { exact: boolean } | null;
  extra_text?: string[];
  in_safe_band: boolean;
}, expected: { headline: string; cta: string }): string | null {
  const parts: string[] = [];
  if (!ocr.headline.exact) parts.push(`make the headline read exactly "${expected.headline}"`);
  // The edit prompt lists the exact price line, so the instruction points at it.
  if (ocr.price && !ocr.price.exact) parts.push("make the price line read exactly as listed below");
  if (!ocr.cta.exact) parts.push(`make the button read exactly "${expected.cta}"`);
  if (!ocr.in_safe_band) parts.push("move the text into the safe area described below, keeping its words, font and style");
  if (ocr.extra_text?.length) parts.push(`remove the extra text ${ocr.extra_text.map((t) => `"${t}"`).join(", ")}`);
  if (!parts.length) return null;
  const sentence = parts.join(", and ");
  return `Fix the text only: ${sentence}`;
}

/**
 * The edit prompt: the current image is the only input picture. Built on
 * S2's text-edit prompt (spikes/image-gen/briefs.mjs, `promptTextEdit`),
 * which kept the CTA in 18/18 headline edits, made generic for any
 * instruction, plus "keep everything else exactly the same" and the
 * placement's band in this model's pixels.
 */
export function editPrompt(input: {
  instruction: string;
  /** The text the edited image must show (the instruction's change applied). */
  brief: { headline: string; cta: string };
  priceText: string | null;
  /** Where the ad runs (spec §6.3); website when left out. */
  placement?: AdPlacement;
  size: { width: number; height: number };
}): string {
  const placement = input.placement ?? DEFAULT_PLACEMENT;
  const text = [`the headline "${input.brief.headline}"`, input.priceText && `the price line "${input.priceText}"`, `the button text "${input.brief.cta}"`]
    .filter(Boolean)
    .join(", ");
  const { height } = input.size;
  // Website (#232): the same lower limit as the generate layout, so an edit
  // never pushes the button back down into the bottom margin.
  const lowLimit =
    placement === "website"
      ? ` The button's bottom edge stays above y=${Math.round((height * 0.86) / 5) * 5} (86% of the height): if it sits lower now, move the price line and button up together, keeping their style.`
      : "";
  return [
    `Edit this image. ${sentence(input.instruction)} If you change text, set it in the same typeface, weight, colour, size and position as the current text.`,
    `Keep the exact product (shape, colours, print, label and details), the composition and layout, the camera angle, the lighting and shadows, and every piece of text the instruction does not change exactly as they are. After the edit the image shows exactly this text and no other: ${text}.`,
    `The image is ${input.size.width}x${input.size.height} pixels. ${bandSentence(input.size, placement)}${lowLimit}`,
  ].join("\n\n");
}
