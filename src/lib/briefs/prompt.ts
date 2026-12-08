// The brief model's input and output (spec §4.3 "Brief writing"). Built on
// the S3 brief task (spikes/text-model/task-briefs.mjs), changed for v1's
// pipeline: the image model draws the headline and CTA itself (spec §4.4),
// and the price line is formatted in code, so the model only decides
// `show_price`.
import "server-only";
import { z } from "zod";
import { LIMITS } from "@/lib/limits";
import type { Angle } from "./rules";

/**
 * Exactly `count` briefs (min/max in the schema, not only the prompt [S3]),
 * each with an angle from `angles`. String lengths are checked in code, so
 * one long headline doesn't fail the whole call; the rewrite fixes it.
 */
export function briefsSchema(angles: Angle[], count: number) {
  return z.object({
    briefs: z
      .array(
        z.object({
          angle: z.enum(angles as [Angle, ...Angle[]]),
          headline: z.string().describe(`At most ${LIMITS.headlineMaxChars} characters including spaces`),
          cta: z
            .string()
            .describe(`Button text: at most ${LIMITS.ctaMaxWords} words and ${LIMITS.ctaMaxChars} characters`),
          show_price: z.boolean().describe("Whether the ad shows the PRICE LINE exactly as given"),
          scene: z.string().describe(`The photo scene for the image model, at most ${LIMITS.sceneMaxChars} characters`),
        }),
      )
      .min(count)
      .max(count)
      .describe(`Exactly ${count} brief${count === 1 ? "" : "s"}, each with a different angle`),
  });
}
export type BriefsOutput = z.infer<ReturnType<typeof briefsSchema>>;
export type BriefDraft = BriefsOutput["briefs"][number];

const ANGLE_GUIDE: Record<Angle, string> = {
  offer: "leads with the OFFER (only when there is one)",
  "problem-solution": "names a problem the customer has and shows the product solving it",
  "social-proof": "leads with one of the brand's PROOF POINTS (reviews, guarantees, numbers)",
  lifestyle: "shows the product in the customer's life and how it feels to own it",
  gift: "positions the product as a gift and who it is for",
  feature: "sells one concrete feature or material of the product",
};

// briefs@2 (#226): copy craft, a four-part scene, the text zones of the
// image prompt (src/lib/jobs/prompt.ts: headline 15-35% of the height,
// button 45-63%), exact product naming, and the lint findProblems checks.
export const BRIEF_INSTRUCTIONS = `You write briefs for 9:16 static product ads that run on the brand's own website and store (product, collection and landing pages), not social feeds. An image model renders each ad from the real product photo and draws your headline, the CTA button and, if shown, the price line into the image.

Each brief sells ONE message through one selling angle:
${Object.entries(ANGLE_GUIDE)
  .map(([a, g]) => `- ${a}: ${g}`)
  .join("\n")}
Use only the ALLOWED ANGLES, each at most once. The briefs must sell genuinely different messages, not one message reworded. When there is a DIRECTION FROM THE MARKETER, every brief follows it.

Hard limits (checked by code; a brief that breaks one is sent back):
- headline: at most ${LIMITS.headlineMaxChars} characters including spaces
- cta: at most ${LIMITS.ctaMaxWords} words and at most ${LIMITS.ctaMaxChars} characters
- scene: at most ${LIMITS.sceneMaxChars} characters
- Never use a word or phrase from AVOID, in any form.
- Follow every RULE.
- No price, currency amount, discount or promo code in the headline or CTA: the price line and the offer are drawn separately. Set show_price to true when the price helps the angle (always for an offer or a sale price), otherwise false.
- No stock hype ("revolutionary", "game-changer", "must-have", "next-level"). Never copy one of the brand's site lines word for word: they show the voice; they are not copy.

Copy:
- The headline lands one concrete tension, contrast or payoff for this customer (what changes when they have it), in the brand's voice. Don't restate the product's title. A proof point or an offer works best paired with the payoff it backs up.
- The CTA is a short action that fits the angle ("Gift the set", "See the colors", "Find your pair"). Vary CTAs across a set; use the default CTA at most once.
- Only state facts from the brand kit, its proof points, the ad set and the product facts. Never invent numbers, reviews, materials, features, benefits, uses or colorways. Say what the product does and how it's used only as the facts say. A proof point or claim about one product (or one item in a kit) isn't a fact about another.
- Name the exact product: the colorway or finish in its title (or the one the direction picks, if the product facts list it). Show a kit or multi-pack as exactly its items, named as the product facts name them, with no extra packaging or units.

Scene (what the image model photographs), one art direction in four parts:
1. Shot: the framing and shot type (tight close-up, in hand, worn, flat lay, wide in a room) and where the product sits.
2. Light: its source and mood (soft window light, low golden sun, crisp studio light, warm lamp light at dusk).
3. Surface and palette: a setting and colours anchored in the brand's imagery style.
4. Text space: clean, high-contrast negative space (a plain wall, sky, soft gradient or blurred background) in the headline zone (15-35% of the height from the top) and the button zone (45-63%). Never put the product or busy detail there.
- The scene acts out the headline: show its tension or payoff happening, not just the product placed somewhere.
- In a set, every brief gets its own shot type and lighting mood.
- The real product from the photo is clearly visible and in focus. Do not write the headline, CTA or any other text in the scene; the app adds the text.`;

export type BriefPromptInput = {
  brand: {
    name: string;
    oneLiner: string | null;
    audience: string | null;
    voiceAdjectives: string[];
    sampleLines: string[];
    imageryStyle: string | null;
    defaultCta: string | null;
    proofPoints: string[];
  };
  /** The run's settings; `name` is its artifact's. */
  run: { name: string | null; goal: string | null; offer: string | null };
  product: {
    title: string;
    type: string | null;
    tags: string[];
    priceLine: string | null;
    description: string;
    benefits: string[];
    imageAlts: string[];
    thin: boolean;
  };
  allowedAngles: Angle[];
  /** Angles the user prefers: use them first, in this order (spec §4.3). */
  preferredAngles?: Angle[];
  /** The marketer's own words about what they want, if any. */
  direction?: string;
  count: number;
  avoid: string[];
  rules: string[];
  /** Replaces the closing "write exactly N briefs" line (a regenerate's rewrite, E8). */
  task?: string;
};

export function briefPrompt(i: BriefPromptInput): string {
  const b = i.brand;
  const p = i.product;
  const blocks = [
    [
      "BRAND KIT",
      `Name: ${b.name}`,
      b.oneLiner && `One-liner: ${b.oneLiner}`,
      b.audience && `Audience: ${b.audience}`,
      b.voiceAdjectives.length && `Voice: ${b.voiceAdjectives.join(", ")}`,
      b.sampleLines.length && `Lines from the brand's site (for the voice; don't copy them):\n${b.sampleLines.map((l) => `- "${l}"`).join("\n")}`,
      b.imageryStyle && `Imagery style: ${b.imageryStyle}`,
      b.defaultCta && `Default CTA: ${b.defaultCta}`,
    ],
    ["PROOF POINTS", ...(b.proofPoints.length ? b.proofPoints.map((x) => `- ${x}`) : ["(none)"])],
    [
      "AD SET",
      i.run.name && `Name: ${i.run.name}`,
      `Goal: ${i.run.goal ?? "(none)"}`,
      `OFFER: ${i.run.offer ?? "(none: do not mention discounts or codes)"}`,
    ],
    [
      "PRODUCT",
      `Title: ${p.title}`,
      p.type && `Type: ${p.type}`,
      p.tags.length && `Tags: ${p.tags.slice(0, 12).join(", ")}`,
      `PRICE LINE: ${p.priceLine ?? "(no price; set show_price to false)"}`,
      p.thin
        ? "Note: we couldn't read the product page, so the facts below are thin. Stay general rather than inventing details."
        : null,
      p.description && `Description: ${p.description}`,
      p.benefits.length && `Benefits from the product page:\n${p.benefits.map((x) => `- ${x}`).join("\n")}`,
      p.imageAlts.length && `Product photo descriptions: ${p.imageAlts.slice(0, 8).join(" | ")}`,
    ],
    i.direction ? ["DIRECTION FROM THE MARKETER (every brief follows it, unless it breaks AVOID or a RULE)", `"${i.direction}"`] : [],
    ["AVOID", i.avoid.length ? i.avoid.join(", ") : "(none)"],
    ["RULES", ...(i.rules.length ? i.rules.map((r) => `- ${r}`) : ["(none)"])],
    [
      "ALLOWED ANGLES",
      i.allowedAngles.join(", "),
      i.preferredAngles?.length && `Use these first, in this order: ${i.preferredAngles.join(", ")}`,
    ],
  ];
  return `${blocks
    .map((lines) => lines.filter(Boolean).join("\n"))
    .join("\n\n")}\n\n${i.task ?? `Write exactly ${i.count} brief${i.count === 1 ? "" : "s"} for this product, each with a different angle from ALLOWED ANGLES.`}`;
}

/** The one rewrite after a failed code check (spec §4.3): the same prompt plus what was wrong. */
export function rewritePrompt(original: string, previous: BriefDraft[], problems: string[]): string {
  return `${original}

Your previous answer broke these rules:
${problems.map((p) => `- ${p}`).join("\n")}

Previous answer:
${JSON.stringify(previous, null, 2)}

Write the briefs again, fixing every problem and keeping what was good.`;
}
