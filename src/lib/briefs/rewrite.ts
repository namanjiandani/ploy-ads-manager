// A regenerate's brief rewrite (spec §2.2, §4.2 `regenerateAd`): the briefs
// model gets the same context as brief writing, plus the ad's current brief
// and the user's feedback, and returns one brief. The same code checks as
// brief writing run, with one rewrite on a miss (draft.ts). Nothing is saved here.
import "server-only";
import { TextCallError } from "@/lib/ai/text";
import { priceText } from "@/lib/price";
import type { createClient } from "@/lib/supabase/server";
import { draftRewrite, type CurrentBrief } from "./draft";
import { loadProductFacts } from "./product-facts";
import type { BriefDraft } from "./prompt";
import { allowedAngles } from "./rules";
import { loadBriefContext, type BriefSubject } from "./write";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type { CurrentBrief } from "./draft";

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

  const facts = await loadProductFacts(supabase, ctx.storeUrl, product);
  const priceLine = priceText(product.price, product.compare_at_price, ctx.currency);
  let draft: BriefDraft;
  try {
    const r = await draftRewrite(
      {
        base: {
          brand: ctx.kit,
          run: ctx.run,
          product: {
            title: product.title,
            type: product.product_type,
            tags: product.tags,
            priceLine,
            description: facts.copy.description,
            benefits: facts.copy.benefits,
            imageAlts: facts.copy.image_alts,
            thin: facts.thin,
          },
          avoid: ctx.avoid,
          rules: ctx.rules,
        },
        allowed: allowedAngles({ hasOffer: !!ctx.run.offer, hasProofPoints: ctx.kit.proofPoints.length > 0 }),
        current: input.current,
        feedback: input.feedback,
        lockAngle: input.lockAngle,
        otherScenes: input.otherScenes,
      },
      { trace: { skill: "brief_rewrite", brandId: ctx.run.brandId, runId: ctx.run.id }, label: product.title },
    );
    // Still over a limit or using an avoid term after the rewrite: the image
    // would draw it, so don't start a job with it.
    if (r.finalProblems.length) return { ok: false, error: REWRITE_FAILED };
    draft = r.drafts[0];
  } catch (error) {
    console.error(`[rewrite] ${product.title} failed`, error instanceof TextCallError ? error.attempts : error);
    return { ok: false, error: REWRITE_FAILED };
  }

  return {
    ok: true,
    brief: {
      ...draft,
      headline: draft.headline.trim(),
      cta: draft.cta.trim(),
      scene: draft.scene.trim(),
      show_price: priceLine ? draft.show_price : false,
    },
  };
}
