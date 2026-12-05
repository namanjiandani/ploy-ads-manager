// Task 2: brief writing. For each of the 3 products, 3 briefs that differ by
// selling angle (R2), with headline + CTA inside fixed limits and a scene for
// the image model that leaves room for text composited in code (S2's hybrid).
import { Output } from "ai";
import { z } from "zod";
import { call } from "./harness.mjs";
import { BRAND_KIT, PRODUCTS, LIMITS } from "./inputs.mjs";

export const ANGLES = ["offer", "problem-solution", "social-proof", "lifestyle", "gift", "feature"];

// Limits are stated in the prompt but deliberately NOT in the schema, so
// check.mjs measures whether the model respects them (instead of a schema
// validation error hiding the answer).
export const Briefs = z.object({
  briefs: z
    .array(
      z.object({
        angle: z.enum(ANGLES),
        angle_idea: z.string().describe("One sentence: the single message this ad sells"),
        headline: z.string(),
        cta: z.string(),
        price_text: z.string().nullable().describe("Price line exactly as it should appear on the ad, or null to show no price"),
        scene_description: z.string().describe("Prompt for the image model"),
      }),
    )
    .describe("Exactly 3 briefs"),
});

export const INSTRUCTIONS = `You write briefs for 9:16 static image ads (Instagram/TikTok stories). An image model renders the scene with the real product photo; our code then draws the headline, price and CTA button on top, so the image must contain NO text, letters, logos or UI.

Layout of the 1080x1920 frame (fixed, do not change it):
- top 14%: platform UI, keep it plain
- 15-35% from the top: headline band, drawn by code
- 35-68%: the product, held or placed, clearly visible
- 68-80%: price and CTA button, drawn by code
- bottom 20%: platform UI, keep it plain

Write exactly 3 briefs for the product. Each brief uses a different selling angle from: ${ANGLES.join(", ")}. The three must sell three genuinely different messages, not the same message reworded.

Hard limits:
- headline: at most ${LIMITS.headlineChars} characters including spaces
- cta: at most ${LIMITS.ctaWords} words and at most ${LIMITS.ctaChars} characters
- scene_description: at most ${LIMITS.sceneChars} characters

Copy rules:
- Write in the brand voice. Be specific to this product and this brand; no generic hype ("revolutionary", "game-changer", "best ever").
- Only use claims from the brand kit's proof_points or the product facts. Never invent numbers, materials or features. Respect voice.avoid.
- price_text: if the product is on sale, show both prices (e.g. "$27.99 (was $39.99)"); otherwise the price or null.

Scene rules:
- Describe one photographic scene: setting, light, how the product appears (in a hand by the loop, on a surface), colors.
- Say explicitly that the headline band (15-35%) and the CTA band (68-80%) are calm, low-detail areas (sky, wall, soft gradient, blurred background) with no objects, faces or text in them.`;

function productPrompt(p) {
  return `Brand kit:\n${JSON.stringify(BRAND_KIT, null, 2)}\n\nProduct:\n${JSON.stringify(p, null, 2)}\n\nWrite the 3 briefs.`;
}

export async function runBriefs(model) {
  const calls = [];
  const outputs = {};
  for (const p of PRODUCTS) {
    const rec = await call({
      model,
      instructions: INSTRUCTIONS,
      prompt: productPrompt(p),
      output: Output.object({ schema: Briefs, name: "ad_briefs" }),
    });
    delete rec.responseMessages;
    rec.product = p.handle;
    calls.push(rec);
    outputs[p.handle] = rec.output ?? null;
  }
  return { task: "briefs", model, calls, output: outputs, outputValid: calls.every((c) => c.outputValid) };
}
