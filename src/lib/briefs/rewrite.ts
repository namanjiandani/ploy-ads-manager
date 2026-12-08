// A regenerate's brief rewrite (spec §2.2, §4.2 `regenerateAd`): the briefs
// model gets the same context as brief writing, plus the ad's current brief
// and the user's feedback, and returns one brief. The same code checks as
// brief writing run, with one rewrite on a miss. Nothing is saved here.
import "server-only";
import { Output } from "ai";
import { generateTextWithFallback, TextCallError } from "@/lib/ai/text";
import { priceText } from "@/lib/price";
import type { createClient } from "@/lib/supabase/server";
import { loadProductFacts } from "./product-facts";
import { briefPrompt, briefsSchema, BRIEF_INSTRUCTIONS, rewritePrompt, type BriefDraft, type BriefsOutput } from "./prompt";
import { allowedAngles, type Angle } from "./rules";
import { findProblems, loadBriefContext, type BriefSubject } from "./write";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const PRIMARY_TIMEOUT_MS = 60_000;
const FALLBACK_TIMEOUT_MS = 45_000;

export type CurrentBrief = { angle: Angle; headline: string; cta: string; show_price: boolean; scene: string };

export type RewriteResult =
  | { ok: true; brief: BriefDraft }
  | { ok: false; error: string };

export const REWRITE_FAILED = "Couldn't rewrite the brief. The ad is unchanged; try again in a moment.";

export async function rewriteBrief(
  supabase: Supabase,
  input: {
    /** The brief's run. */
    subject: BriefSubject;
    productId: string;
    current: CurrentBrief;
    feedback: string;
    /** Keep the angle (the editor's Rewrite: the product's other briefs hold the other angles). */
    lockAngle?: boolean;
    /** Scenes of the product's other briefs, so the new one doesn't repeat them (R9 D5). */
    otherScenes?: string[];
  },
): Promise<RewriteResult> {
  const ctx = await loadBriefContext(supabase, input.subject);
  const product = ctx?.products.find((p) => p.id === input.productId);
  if (!ctx || !product) return { ok: false, error: REWRITE_FAILED };

  // Any allowed angle: "lead with the sale" can move a lifestyle ad to offer.
  const allowed = allowedAngles({ hasOffer: !!ctx.run.offer, hasProofPoints: ctx.kit.proofPoints.length > 0 });
  const angles = input.lockAngle
    ? [input.current.angle]
    : allowed.includes(input.current.angle)
      ? allowed
      : [input.current.angle, ...allowed];

  const facts = await loadProductFacts(supabase, ctx.storeUrl, product);
  const c = input.current;
  const prompt = briefPrompt({
    brand: ctx.kit,
    run: ctx.run,
    product: {
      title: product.title,
      type: product.product_type,
      tags: product.tags,
      priceLine: priceText(product.price, product.compare_at_price, ctx.currency),
      description: facts.copy.description,
      benefits: facts.copy.benefits,
      imageAlts: facts.copy.image_alts,
      thin: facts.thin,
    },
    allowedAngles: angles,
    count: 1,
    avoid: ctx.avoid,
    rules: ctx.rules,
    task: [
      "CURRENT BRIEF (the ad as it is now)",
      `Angle: ${c.angle}`,
      `Headline: ${c.headline}`,
      `CTA: ${c.cta}`,
      `Show price: ${c.show_price}`,
      `Scene: ${c.scene}`,
      "",
      "FEEDBACK FROM THE MARKETER",
      `"${input.feedback}"`,
      "",
      ...(input.otherScenes?.length
        ? ["SCENES OF THIS PRODUCT'S OTHER ADS (use a clearly different setting)", ...input.otherScenes.map((s) => `- ${s}`), ""]
        : []),
      "Rewrite this one brief so the new ad follows the feedback. Change what the feedback asks for, usually the scene (setting, pose, angle, how the product appears); change the headline, CTA or angle only if the feedback asks for a different message. Keep everything else as it is.",
    ].join("\n"),
  });
  const schema = briefsSchema(angles, 1);
  const call = (p: string) =>
    generateTextWithFallback<BriefsOutput>(
      "briefs",
      { instructions: BRIEF_INSTRUCTIONS, prompt: p, output: Output.object({ schema, name: "ad_brief" }) },
      {
        timeoutMs: PRIMARY_TIMEOUT_MS,
        fallbackTimeoutMs: FALLBACK_TIMEOUT_MS,
        trace: { skill: "brief_rewrite", brandId: ctx.run.brandId, runId: ctx.run.id },
      },
    );

  let draft: BriefDraft;
  try {
    draft = (await call(prompt)).output.briefs[0];
    const problems = findProblems([draft], angles, ctx.avoid);
    if (problems.length) {
      console.info(`[rewrite] ${product.title}: rewriting once (${problems.join("; ")})`);
      try {
        draft = (await call(rewritePrompt(prompt, [draft], problems))).output.briefs[0];
      } catch (error) {
        console.warn("[rewrite] second try failed", error instanceof TextCallError ? error.attempts : error);
      }
    }
  } catch (error) {
    console.error(`[rewrite] ${product.title} failed`, error instanceof TextCallError ? error.attempts : error);
    return { ok: false, error: REWRITE_FAILED };
  }

  // Still over a limit or using an avoid term after the rewrite: the image
  // would draw it, so don't start a job with it.
  if (findProblems([draft], angles, ctx.avoid).length) return { ok: false, error: REWRITE_FAILED };
  return {
    ok: true,
    brief: {
      ...draft,
      headline: draft.headline.trim(),
      cta: draft.cta.trim(),
      scene: draft.scene.trim(),
      show_price: priceText(product.price, product.compare_at_price, ctx.currency) ? draft.show_price : false,
    },
  };
}
