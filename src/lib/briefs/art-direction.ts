// Art direction (art_direction@1, Track 5): one structured call per product
// that turns its briefs into one look per brief (archetype, camera, product
// size and position, light, backdrop, props, lead colour, how the type sits),
// so a product's ads stop looking alike and the image prompt
// (image_generate@4) describes a shot instead of "premium product
// photography". Code checks the plans (art-direction-rules.ts) and asks for
// one repair, like brief writing. Never blocks an ad: callers treat a throw
// as "no plan" and the image prompt falls back to image_generate@3.
import "server-only";
import { Output } from "ai";
import { z } from "zod";
import type { AiTrace } from "@/lib/ai/calls";
import { generateTextWithFallback, TextCallError, type TextAttempt, type TextCallResult } from "@/lib/ai/text";
import type { AdPlacement } from "@/lib/placement";
import {
  ANGLE_ARCHETYPES,
  ARCHETYPES,
  CAMERA_ANGLES,
  CAMERA_DISTANCES,
  checkPlans,
  kitHexes,
  MIN_SHARE,
  POSITIONS,
  PRODUCT_LIMITS,
  TYPE_PLANS,
  type ArtDirectionPlan,
} from "./art-direction-rules";

export type { ArtDirectionPlan } from "./art-direction-rules";

const PRIMARY_TIMEOUT_MS = 45_000;
const FALLBACK_TIMEOUT_MS = 45_000;

export type ArtDirectionInput = {
  brand: {
    name: string;
    imageryStyle: string | null;
    voiceAdjectives: string[];
    colors: Record<string, string | null | undefined> | null;
  };
  product: { title: string; productType: string | null };
  /** The product's briefs, in order. */
  briefs: { angle: string; headline: string; scene: string }[];
  placement: AdPlacement;
  /** Active `rule` notes and the run's rules: the look must follow them too. */
  rules: string[];
};

const planSchema = z.object({
  angle: z.string().describe("The brief's angle, exactly as given"),
  archetype: z.enum(ARCHETYPES),
  camera: z.object({ angle: z.enum(CAMERA_ANGLES), distance: z.enum(CAMERA_DISTANCES) }),
  product: z.object({
    frame_share: z.number().describe("The product's height as a percent of the image height (whole number)"),
    position: z.enum(POSITIONS),
    resting_surface: z.string().describe("What the product rests on or is held by, a few words"),
  }),
  lighting: z.string().describe("The light in a few words: quality, direction, time of day"),
  surface: z.string().describe("The backdrop behind the product, a few words"),
  props: z.array(z.string()).describe("0 to 3 plain generic objects in lowercase; never anything with text, logos or brand names"),
  palette_lead: z.string().describe('One of the kit colours as #rrggbb, or "natural"'),
  type_plan: z.enum(TYPE_PLANS),
  scene: z.string().describe("One sentence: the brief's scene rewritten for this look"),
});
const plansSchema = z.object({ plans: z.array(planSchema) });
type PlansOutput = z.infer<typeof plansSchema>;

export const ART_DIRECTION_INSTRUCTIONS = `You are the art director for a set of 9:16 static product ads. An image model draws each ad from the real product photo and your plan, then adds a headline at the top and a price line and button at the bottom. You plan the look of each ad: one plan per brief, in the briefs' order.

Make the set feel like a campaign, not three copies of one photo: different archetypes, camera angles, light and backdrops across the set, all inside the brand's imagery style.

Archetypes:
- hero_still_life: the product alone as a sculptural object on a considered surface, campaign still life.
- lifestyle_in_use: the product being used by a person in a real place (hands or partial figure), editorial and unposed.
- flat_lay: overhead, the product arranged on a surface with a few objects.
- texture_macro: close and tactile, the product's material, finish or contents up close (the whole product still recognisable).
- color_block: a bold graphic studio shot on a flat saturated backdrop in a kit colour, hard shadows.
- gift_moment: the product as a gift, being given or unwrapped, with wrapping and ribbon.

Defaults by angle (follow them unless the brief's scene clearly asks for another): problem-solution → lifestyle_in_use; social-proof → color_block or hero_still_life; gift → gift_moment or flat_lay; feature → texture_macro or hero_still_life; lifestyle → lifestyle_in_use; offer → color_block.

type_plan, how the text sits on the image:
- negative_space: calm plain backdrop above and below the product, text set straight on it.
- color_band: a flat band of the lead colour behind the headline at the top.
- darkened_photo: a full-bleed photo, gently darkened behind the text so white type reads.

Rules:
- The product is always the hero, shown faithfully and unobstructed; never redesign it.
- frame_share is the product's height in percent of the image height; stay inside the limits given.
- Props: 0 to 3 plain generic objects in lowercase (a linen napkin, a ceramic cup). Nothing with words, numbers, labels, logos or brand names, and no other products.
- palette_lead: one of the kit colours given, or "natural" when the scene's own colours should lead.
- scene: one sentence that keeps the brief's idea and the product, rewritten for this look. Never ask for text in the image.
- Follow the brand's rules.`;

/** The prompt for one product's plans. */
export function artDirectionPrompt(i: ArtDirectionInput): string {
  const hexes = kitHexes(i.brand.colors);
  const limits = PRODUCT_LIMITS[i.placement];
  const zones =
    i.placement === "website"
      ? "WEBSITE AD: headline at 8-28% of the height, the product in the hero zone at 26-70%, price and button at 70-84%."
      : "INSTAGRAM STORY: headline at 15-35% of the height, button at 45-63%, the bottom 35% is scene only, so the product sits low.";
  return [
    [
      "BRAND",
      `Name: ${i.brand.name}`,
      i.brand.imageryStyle && `Imagery style: ${i.brand.imageryStyle}`,
      i.brand.voiceAdjectives.length > 0 && `Voice: ${i.brand.voiceAdjectives.join(", ")}`,
      `Kit colours: ${hexes.length ? hexes.join(", ") : "(none: use \"natural\")"}`,
    ],
    ["PRODUCT", `${i.product.title}${i.product.productType ? ` (${i.product.productType})` : ""}`],
    ["LAYOUT", zones, `frame_share between ${MIN_SHARE} and ${limits.maxShare}; position one of: ${limits.positions.join(", ")}.`],
    ["RULES", ...(i.rules.length ? i.rules.map((r) => `- ${r}`) : ["(none)"])],
    [
      "BRIEFS",
      ...i.briefs.map(
        (b, n) =>
          `${n + 1}. angle: ${b.angle} (default archetype: ${(ANGLE_ARCHETYPES[b.angle] ?? ["hero_still_life"]).join(" or ")})\n   headline: "${b.headline}"\n   scene: ${b.scene}`,
      ),
    ],
  ]
    .map((lines) => lines.filter(Boolean).join("\n"))
    .join("\n\n")
    .concat(`\n\nWrite exactly ${i.briefs.length} plan${i.briefs.length === 1 ? "" : "s"}, one per brief, in this order.`);
}

function repairPrompt(original: string, previous: ArtDirectionPlan[], problems: string[]): string {
  return `${original}

Your previous answer broke these rules:
${problems.map((p) => `- ${p}`).join("\n")}

Previous answer:
${JSON.stringify(previous, null, 2)}

Write the plans again, fixing every problem and keeping what was good.`;
}

export type ArtDirectionCall = { attempts: TextAttempt[]; model: string; costUsd: number | null; usage: TextCallResult<unknown>["usage"] | null; ms: number };

export type ArtDirectionRun = {
  /** The plans to use, or null when the checks still fail after the repair. */
  plans: ArtDirectionPlan[] | null;
  model: string;
  firstPlans: ArtDirectionPlan[];
  firstProblems: string[];
  /** What the kept answer still breaks; empty when `plans` is set. */
  finalProblems: string[];
  calls: ArtDirectionCall[];
  prompt: string;
};

export type ArtDirectionOptions = {
  trace?: AiTrace;
  /** Eval only: the model under test, with no fallback. */
  model?: string;
  noFallback?: boolean;
  quiet?: boolean;
};

/**
 * One product's plans: a call, the code checks, one repair on a miss.
 * Throws `TextCallError` only when the first call fails on every model.
 */
export async function draftArtDirection(input: ArtDirectionInput, opts: ArtDirectionOptions = {}): Promise<ArtDirectionRun> {
  const prompt = artDirectionPrompt(input);
  const calls: ArtDirectionCall[] = [];
  const ctx = { angles: input.briefs.map((b) => b.angle), kitColors: input.brand.colors, brandName: input.brand.name, placement: input.placement };
  const call = async (p: string) => {
    const t = Date.now();
    try {
      const r = await generateTextWithFallback<PlansOutput>(
        "artDirection",
        { instructions: ART_DIRECTION_INSTRUCTIONS, prompt: p, output: Output.object({ schema: plansSchema, name: "art_direction" }) },
        { timeoutMs: PRIMARY_TIMEOUT_MS, fallbackTimeoutMs: FALLBACK_TIMEOUT_MS, trace: opts.trace, model: opts.model, fallback: !opts.noFallback },
      );
      calls.push({ attempts: r.attempts, model: r.model, costUsd: r.costUsd, usage: r.usage, ms: Date.now() - t });
      return r;
    } catch (error) {
      calls.push({ attempts: error instanceof TextCallError ? error.attempts : [], model: opts.model ?? "", costUsd: null, usage: null, ms: Date.now() - t });
      throw error;
    }
  };

  const first = await call(prompt);
  const firstPlans = first.output.plans as ArtDirectionPlan[];
  let plans = firstPlans;
  let model = first.model;
  const firstProblems = checkPlans(plans, ctx);
  if (firstProblems.length) {
    if (!opts.quiet) console.info(`[art_direction] ${input.product.title}: repairing once (${firstProblems.join("; ")})`);
    try {
      const second = await call(repairPrompt(prompt, firstPlans, firstProblems));
      plans = second.output.plans as ArtDirectionPlan[];
      model = second.model;
    } catch (error) {
      if (!opts.quiet) console.warn("[art_direction] repair failed", error instanceof TextCallError ? error.attempts : error);
    }
  }
  const finalProblems = checkPlans(plans, ctx);
  return { plans: finalProblems.length ? null : plans, model, firstPlans, firstProblems, finalProblems, calls, prompt };
}
