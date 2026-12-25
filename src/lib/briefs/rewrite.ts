// One ad's scene rewritten (spec §4.3): from the user's feedback (the ad
// chat's regenerateAd, Try a different picture) or to fit another product
// photo (Change photo). The angle and the words never change here. The
// briefs model gets the same context as ad writing, and the same code checks
// run, with one rewrite on a miss (draft.ts). Nothing is saved here.
import "server-only";
import { TextCallError } from "@/lib/ai/text";
import { loadCampaignContext, type Supabase } from "@/lib/campaigns/context";
import { priceText } from "@/lib/price";
import { draftRewrite, type CurrentBrief, type RewriteMode, type Sibling } from "./draft";
import { loadProductFacts } from "./product-facts";

export type { CurrentBrief } from "./draft";

export type RewriteResult = { ok: true; scene: string } | { ok: false; error: string };

export const REWRITE_FAILED = "We couldn't work out a new picture. The ad is unchanged; try again in a moment.";

export async function rewriteScene(
  supabase: Supabase,
  input: {
    campaignId: string;
    productId: string;
    current: CurrentBrief;
    mode: RewriteMode;
    /** The user's words; empty for photo. */
    feedback?: string;
    /** The campaign's other ads, so the new scene doesn't repeat them (R9 D5, #226). */
    siblings?: Sibling[];
    /** The photo it's drawn from; the model sees it so the scene fits it (#255). */
    photoUrl: string | null;
  },
): Promise<RewriteResult> {
  const ctx = await loadCampaignContext(supabase, input.campaignId);
  const product = ctx?.products.find((p) => p.id === input.productId);
  if (!ctx || !product) return { ok: false, error: REWRITE_FAILED };
  const facts = await loadProductFacts(supabase, ctx.storeUrl, product);
  try {
    const r = await draftRewrite(
      {
        base: {
          brand: ctx.kit,
          campaign: ctx.campaign,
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
          avoid: ctx.avoid,
          rules: ctx.rules,
        },
        current: input.current,
        mode: input.mode,
        feedback: input.feedback ?? "",
        direction: ctx.campaign.prompt,
        siblings: input.siblings,
      },
      {
        trace: { skill: "brief_rewrite", brandId: ctx.campaign.brandId, campaignId: ctx.campaign.id },
        label: product.title,
        photoUrl: input.photoUrl ?? facts.referenceImageUrl,
      },
    );
    if (r.finalProblems.length) return { ok: false, error: REWRITE_FAILED };
    return { ok: true, scene: r.drafts[0].scene.trim() };
  } catch (error) {
    console.error(`[rewrite] ${product.title} failed`, error instanceof TextCallError ? error.attempts : error);
    return { ok: false, error: REWRITE_FAILED };
  }
}
