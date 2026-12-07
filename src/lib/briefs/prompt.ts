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

export const BRIEF_INSTRUCTIONS = `You write briefs for 9:16 static image ads for Instagram and TikTok stories. An image model renders each ad from the real product photo and draws your headline, the CTA button and, if shown, the price line into the image.

Each brief sells ONE message through one selling angle:
${Object.entries(ANGLE_GUIDE)
  .map(([a, g]) => `- ${a}: ${g}`)
  .join("\n")}
Use only the ALLOWED ANGLES, each at most once. The briefs must sell genuinely different messages, not one message reworded.

Hard limits (counted by code; a brief over them is rejected):
- headline: at most ${LIMITS.headlineMaxChars} characters including spaces
- cta: at most ${LIMITS.ctaMaxWords} words and at most ${LIMITS.ctaMaxChars} characters
- scene: at most ${LIMITS.sceneMaxChars} characters
- Never use a word or phrase from AVOID, in any form.
- Follow every RULE.

Copy:
- Write in the brand's voice. Be specific to this product and this brand; no generic hype ("revolutionary", "game-changer", "best ever").
- Only state facts from the brand kit, its proof points, the ad set and the product facts. Never invent numbers, reviews, materials or features.
- Never write a price, a discount amount or a code in the headline or CTA; the price line is drawn separately. Set show_price to true when the price helps the angle (always for an offer or a sale price), otherwise false.

Scene (what the image model photographs):
- One photographic scene: setting, light, colours, and how the product appears (held in a hand, worn, on a surface). Match the brand's imagery style.
- The product must be clearly visible in the middle of the frame. Keep the top third and the lower-middle band calm (a wall, sky, soft gradient, blurred background) so the text drawn there stays legible.
- Do not write the headline, CTA or any other text in the scene; the app adds the text.`;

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
      b.sampleLines.length && `Lines from the brand's site:\n${b.sampleLines.map((l) => `- "${l}"`).join("\n")}`,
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
    i.direction ? ["DIRECTION FROM THE MARKETER (follow it unless it breaks AVOID or a RULE)", `"${i.direction}"`] : [],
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
