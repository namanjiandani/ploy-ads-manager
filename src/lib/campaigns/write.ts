// Writing a campaign's ads (spec §4.3 "Ad writing"): one call per product,
// in parallel. Code checks each set, the model gets one rewrite, and the ads
// of a product start drawing as soon as its call is back. Runs inside
// `after()`; the caller has already set the campaign to `writing`.
import "server-only";
import { TextCallError } from "@/lib/ai/text";
import { draftBriefs, findProblems } from "@/lib/briefs/draft";
import { loadProductFacts, type ProductRow } from "@/lib/briefs/product-facts";
import type { BriefDraft } from "@/lib/briefs/prompt";
import { allowedAngles, type Angle } from "@/lib/briefs/rules";
import { imagesLeftToday, limitMessage } from "@/lib/jobs/daily-limit";
import { startAdJobs } from "@/lib/jobs/start";
import { priceText } from "@/lib/price";
import { loadCampaignContext, type CampaignContext, type Supabase } from "./context";
import { planAds, type AdPlan } from "./plan";

const FAILED = "We couldn't write these ads.";

/** Writes and starts up to `count` ads. Ends with the campaign `live`, or `failed` when it has no ads at all. */
export async function writeCampaignAds(supabase: Supabase, campaignId: string, input: { count: number; note?: string }): Promise<number> {
  let made = 0;
  let error: string | null = null;
  try {
    const left = await imagesLeftToday(supabase);
    const count = Math.min(input.count, left);
    if (count < input.count) error = limitMessage(left);
    if (count > 0) made = await write(supabase, campaignId, count, input.note);
    if (count > 0 && made === 0) error = (await imagesLeftToday(supabase)) ? FAILED : limitMessage(0);
  } catch (e) {
    console.error(`[campaigns] writing ${campaignId} failed`, e);
    error = FAILED;
  }
  const { count: total } = await supabase.from("ads").select("id", { count: "exact", head: true }).eq("campaign_id", campaignId);
  // Out of images isn't a failure: the idea stays, with + Add ads for tomorrow.
  const status = total || error !== FAILED ? ("live" as const) : ("failed" as const);
  await supabase.from("campaigns").update({ status, error }).eq("id", campaignId).eq("status", "writing");
  return made;
}

type Existing = { angle: Angle; headline: string; cta: string; scene: string };

async function write(supabase: Supabase, campaignId: string, count: number, note?: string): Promise<number> {
  const ctx = await loadCampaignContext(supabase, campaignId);
  if (!ctx?.products.length) throw new Error("campaign without products");
  const { data: ads } = await supabase.from("ads").select("headline, cta, briefs(angle, scene)").eq("campaign_id", campaignId);
  const existing: Existing[] = (ads ?? []).flatMap((a) =>
    a.briefs ? [{ angle: a.briefs.angle, scene: a.briefs.scene, headline: a.headline ?? "", cta: a.cta ?? "" }] : [],
  );
  const allowed = allowedAngles({ hasOffer: !!ctx.campaign.offer, hasProofPoints: ctx.kit.proofPoints.length > 0 });
  const plans = planAds({ products: ctx.products.length, count, allowed, used: existing.map((e) => e.angle) });
  // `existing` is shared: each product's call adds what it made, so two of them don't end up with the same button.
  const results = await Promise.all(plans.map((p) => writeForProduct(supabase, ctx, ctx.products[p.product], p, existing, note)));
  return results.reduce((n, r) => n + r, 0);
}

async function writeForProduct(supabase: Supabase, ctx: CampaignContext, product: ProductRow, plan: AdPlan, existing: Existing[], note?: string): Promise<number> {
  const facts = await loadProductFacts(supabase, ctx.storeUrl, product);
  const priceLine = priceText(product.price, product.compare_at_price, ctx.currency);
  const kept: BriefDraft[] = [];
  let model = "";
  // A brief that still breaks a rule after its rewrite is dropped, and written once more from scratch.
  for (let pass = 0; pass < 2 && kept.length < plan.count; pass++) {
    const angles = plan.angles.filter((a) => !kept.some((k) => k.angle === a));
    try {
      const r = await draftBriefs(
        {
          brand: ctx.kit,
          campaign: ctx.campaign,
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
          allowedAngles: angles,
          preferredAngles: plan.required.filter((a) => angles.includes(a)),
          direction: [ctx.campaign.prompt, note].filter(Boolean).join("\nFor these new ads: ") || undefined,
          existing: [...existing],
          count: plan.count - kept.length,
          avoid: ctx.avoid,
          rules: ctx.rules,
        },
        { trace: { skill: "briefs", brandId: ctx.campaign.brandId, campaignId: ctx.campaign.id }, label: product.title, photoUrl: facts.referenceImageUrl },
      );
      model = r.model;
      for (const d of r.drafts) {
        const sameCta = pass === 0 && existing.some((e) => e.cta.trim().toLowerCase() === d.cta.trim().toLowerCase());
        if (kept.length < plan.count && !sameCta && !kept.some((k) => k.angle === d.angle) && !findProblems([d], angles, ctx.avoid).length) {
          kept.push(d);
          existing.push(d);
        }
      }
    } catch (error) {
      console.error(`[campaigns] ${product.title} failed`, error instanceof TextCallError ? error.attempts : error);
      break;
    }
  }
  // Another campaign may have used the last images while this one was being written.
  if (kept.length) kept.splice(await imagesLeftToday(supabase));
  if (!kept.length) return 0;

  const text = kept.map((d) => ({ headline: d.headline.trim(), cta: d.cta.trim(), show_price: priceLine ? d.show_price : false }));
  const { data: briefs, error } = await supabase
    .from("briefs")
    .insert(
      kept.map((d, i) => ({
        campaign_id: ctx.campaign.id,
        brand_id: ctx.campaign.brandId,
        product_id: product.id,
        angle: d.angle,
        scene: d.scene.trim(),
        reference_image_url: facts.referenceImageUrl,
        status: "approved" as const,
        model,
        ...text[i],
      })),
    )
    .select("id, angle");
  if (error || !briefs) throw new Error(`briefs insert: ${error?.message}`);
  const { data: ads, error: adsError } = await supabase
    .from("ads")
    .insert(
      kept.map((d, i) => ({
        campaign_id: ctx.campaign.id,
        brand_id: ctx.campaign.brandId,
        brief_id: briefs.find((b) => b.angle === d.angle)!.id,
        product_id: product.id,
        status: "queued" as const,
        layered: true,
        ...text[i],
      })),
    )
    .select("id");
  if (adsError || !ads) throw new Error(`ads insert: ${adsError?.message}`);
  await startAdJobs(supabase, ads.map((a) => a.id));
  return ads.length;
}
