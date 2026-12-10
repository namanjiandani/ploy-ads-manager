// One brief's rewrite (spec §4.3 "Brief rewrites"), for three callers, each
// with its mode: the run chat's reviseBriefs (`revise`), the ad chat's
// regenerateAd (`regenerate`) and the editor's Rewrite (`fresh`). The briefs
// model gets the same context as brief writing (with the run's saved
// direction), the current brief, the user's words and the product's other
// briefs, and returns one brief. The same code checks as brief writing run,
// plus the sibling checks, with one rewrite on a miss (draft.ts). Nothing is
// saved here.
import "server-only";
import { TextCallError } from "@/lib/ai/text";
import { priceText } from "@/lib/price";
import type { createClient } from "@/lib/supabase/server";
import { draftRewrite, type CurrentBrief, type RewriteMode, type Sibling } from "./draft";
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
    mode: RewriteMode;
    /** The user's words (revise, regenerate); empty for fresh. */
    feedback: string;
    /** The product's other briefs in the run, so the new one doesn't repeat them (R9 D5, #226). */
    siblings?: Sibling[];
    /** The brief's own photo (`briefs.reference_image_url`); the model sees it so the scene fits it (#255). */
    referenceImageUrl?: string | null;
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
        mode: input.mode,
        feedback: input.feedback,
        direction: ctx.run.direction,
        siblings: input.siblings,
      },
      {
        trace: { skill: "brief_rewrite", brandId: ctx.run.brandId, runId: ctx.run.id },
        label: product.title,
        photoUrl: input.referenceImageUrl ?? ctx.referenceImageUrl ?? facts.referenceImageUrl,
      },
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

export const REFIT_FAILED = "Couldn't update the scene for the new photo; edit it or click Rewrite.";

/**
 * Scene refit (#267): the brief's scene rewritten to fit a new photo, with
 * angle, headline, CTA and show price kept (`photo` mode). The caller saves
 * it; on a miss the caller keeps the old scene.
 */
export async function refitScene(
  supabase: Supabase,
  input: { subject: BriefSubject; productId: string; current: CurrentBrief; siblings: Sibling[]; photoUrl: string },
): Promise<{ ok: true; scene: string } | { ok: false; error: string }> {
  const r = await rewriteBrief(supabase, {
    subject: input.subject,
    productId: input.productId,
    current: input.current,
    mode: "photo",
    feedback: "",
    siblings: input.siblings,
    referenceImageUrl: input.photoUrl,
  });
  return r.ok ? { ok: true, scene: r.brief.scene } : { ok: false, error: REFIT_FAILED };
}
