// Writing a campaign's ads (spec §4.3 "Ad writing"): one call per product,
// in parallel. Code checks each set, the model gets one rewrite, and the ads
// of a product start drawing as soon as its call is back. Runs inside
// `after()`; the caller has already set the campaign to `writing`.
import "server-only";
import { randomUUID } from "node:crypto";
import { TextCallError } from "@/lib/ai/text";
import { draftBriefs, draftTemplateBriefs, findProblems } from "@/lib/briefs/draft";
import { loadProductFacts, type ProductFacts, type ProductRow } from "@/lib/briefs/product-facts";
import type { BriefDraft, BriefPromptInput } from "@/lib/briefs/prompt";
import { allowedAngles, type Angle } from "@/lib/briefs/rules";
import { imagesLeftToday, limitMessage } from "@/lib/jobs/daily-limit";
import { startAdJobs } from "@/lib/jobs/start";
import { priceText } from "@/lib/price";
import { pickOwnPhoto } from "@/lib/product-ads/photo-pick";
import { loadTemplates } from "@/lib/product-ads/styles";
import { OWN_PHOTO, ownPhotoShot } from "@/lib/product-ads/templates";
import { loadCampaignContext, type CampaignContext, type Supabase } from "./context";
import { planAds, type AdPlan } from "./plan";

const FAILED = "We couldn't write these ads.";

/** `count` ads with an angle each, or one ad for each template of a product set (R13). */
export type WriteInput = { count: number; note?: string } | { templates: string[] };

/** Writes and starts the ads. Ends with the campaign `live`, or `failed` when it has no ads at all. */
export async function writeCampaignAds(supabase: Supabase, campaignId: string, input: WriteInput): Promise<number> {
  let made = 0;
  let error: string | null = null;
  try {
    const left = await imagesLeftToday(supabase);
    const wanted = "templates" in input ? input.templates.length : input.count;
    const count = Math.min(wanted, left);
    if (count < wanted) error = limitMessage(left);
    if (count > 0) made = await ("templates" in input ? writeFromTemplates(supabase, campaignId, input.templates.slice(0, count)) : write(supabase, campaignId, count, input.note));
    if (count > 0 && made === 0) error = (await imagesLeftToday(supabase)) ? FAILED : limitMessage(0);
  } catch (e) {
    console.error(`[campaigns] writing ${campaignId} failed`, e);
    error = FAILED;
  }
  const { data: all } = await supabase.from("ads").select("briefs(template)").eq("campaign_id", campaignId);
  const total = all?.length ?? 0;
  if ("templates" in input && total && (!error || error === FAILED)) {
    // Said here and not worked out by the page, which may hear "live" before it has every ad.
    const missing = input.templates.filter((t) => !all?.some((a) => a.briefs?.template === t));
    const names = missing.length ? (await loadTemplates(supabase, missing).catch(() => [])).map((t) => t.name) : [];
    error = missing.length ? `We couldn't make ${missing.length === 1 ? "the ad" : "the ads"} for ${names.join(", ") || "some templates"}.` : null;
  }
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
  const known = promptContext(ctx, product, facts);
  const kept: BriefDraft[] = [];
  let model = "";
  // A brief that still breaks a rule after its rewrite is dropped, and written once more from scratch.
  for (let pass = 0; pass < 2 && kept.length < plan.count; pass++) {
    const angles = plan.angles.filter((a) => !kept.some((k) => k.angle === a));
    try {
      const r = await draftBriefs(
        {
          ...known,
          allowedAngles: angles,
          preferredAngles: plan.required.filter((a) => angles.includes(a)),
          direction: [ctx.campaign.prompt, note].filter(Boolean).join("\nFor these new ads: ") || undefined,
          existing: [...existing],
          count: plan.count - kept.length,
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
  return saveAds(supabase, ctx, product, facts, model, kept);
}

/**
 * A product set's ads (spec §4.3, R13): one call writes one brief per
 * template, so its headlines can differ from each other. A brief that still
 * breaks a rule after its rewrite is written once more, on its own.
 */
async function writeFromTemplates(supabase: Supabase, campaignId: string, ids: string[]): Promise<number> {
  const ctx = await loadCampaignContext(supabase, campaignId);
  const product = ctx?.products[0];
  if (!ctx || !product) throw new Error("product set without its product");
  const [facts, { data: before }, found, photo] = await Promise.all([
    loadProductFacts(supabase, ctx.storeUrl, product),
    // This product's ads in any set: new headlines should differ from those too.
    supabase.from("ads").select("campaign_id, headline, cta, briefs(angle, scene)").eq("product_id", product.id).order("created_at", { ascending: false }).limit(12),
    loadTemplates(supabase, ids),
    // Already looked at when the page offered it, so this is normally a cache read.
    ids.includes(OWN_PHOTO.id)
      ? pickOwnPhoto(product, ctx.campaign.brandId).catch((e) => {
          console.error(`[product-ads] ${product.title}: own photo failed`, e);
          return null;
        })
      : null,
  ]);
  // Without its photo there is nothing to make, and the set says which template is missing.
  const templates = found.flatMap((t) => (t.id !== OWN_PHOTO.id ? t : photo ? { ...t, shot: ownPhotoShot(photo.shows) } : []));
  const earlier = (before ?? []).flatMap((a) =>
    a.briefs ? [{ here: a.campaign_id === campaignId, angle: a.briefs.angle, scene: a.briefs.scene, headline: a.headline ?? "", cta: a.cta ?? "" }] : [],
  );
  const angles = allowedAngles({ hasOffer: false, hasProofPoints: ctx.kit.proofPoints.length > 0 });
  const kept: SavedDraft[] = [];
  let left = templates;
  let model = "";
  for (let pass = 0; pass < 2 && left.length; pass++) {
    try {
      const mine = [...earlier.filter((e) => e.here), ...kept];
      const r = await draftTemplateBriefs(
        { ...promptContext(ctx, product, facts), allowedAngles: angles, existing: mine },
        left,
        earlier.filter((e) => !e.here).map((e) => e.headline),
        { trace: { skill: "briefs", brandId: ctx.campaign.brandId, campaignId: ctx.campaign.id }, label: product.title, photoUrl: facts.referenceImageUrl },
      );
      model = r.model;
      const again: typeof left = [];
      left.forEach((t, n) => {
        const d = r.drafts[n];
        if (d && !findProblems([d], angles, ctx.avoid).length) kept.push({ ...d, template: t.id, photoUrl: t.id === OWN_PHOTO.id ? photo?.url : undefined });
        else again.push(t);
      });
      left = again;
    } catch (error) {
      console.error(`[product-ads] ${product.title} failed`, error instanceof TextCallError ? error.attempts : error);
      break;
    }
  }
  return saveAds(supabase, ctx, product, facts, model, kept);
}

/** What the writer knows about the brand, the campaign and one product. */
function promptContext(ctx: CampaignContext, product: ProductRow, facts: ProductFacts): Pick<BriefPromptInput, "brand" | "campaign" | "product" | "avoid" | "rules"> {
  return {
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
  };
}

type SavedDraft = BriefDraft & { template?: string; /** Another photo than the product's packshot. */ photoUrl?: string };

/** Saves the briefs and their ads, and starts drawing them. */
async function saveAds(supabase: Supabase, ctx: CampaignContext, product: ProductRow, facts: ProductFacts, model: string, drafts: SavedDraft[]): Promise<number> {
  // Another campaign may have used the last images while this one was being written.
  const kept = drafts.length ? drafts.slice(0, await imagesLeftToday(supabase)) : [];
  if (!kept.length) return 0;
  const hasPrice = !!priceText(product.price, product.compare_at_price, ctx.currency);
  const rows = kept.map((d) => ({
    briefId: randomUUID(),
    draft: d,
    text: { headline: d.headline.trim(), cta: d.cta.trim(), show_price: hasPrice && d.show_price },
  }));
  const shared = { campaign_id: ctx.campaign.id, brand_id: ctx.campaign.brandId, product_id: product.id };
  const { error } = await supabase.from("briefs").insert(
    rows.map(({ briefId, draft, text }) => ({
      ...shared,
      id: briefId,
      angle: draft.angle,
      scene: draft.scene.trim(),
      template: draft.template ?? null,
      reference_image_url: draft.photoUrl ?? facts.referenceImageUrl,
      status: "approved" as const,
      model,
      ...text,
    })),
  );
  if (error) throw new Error(`briefs insert: ${error.message}`);
  const { data: ads, error: adsError } = await supabase
    .from("ads")
    .insert(rows.map(({ briefId, text }) => ({ ...shared, brief_id: briefId, status: "queued" as const, layered: true, ...text })))
    .select("id");
  // A brief without its ad would look like work that is done.
  if (adsError) await supabase.from("briefs").delete().in("id", rows.map((r) => r.briefId));
  if (adsError || !ads) throw new Error(`ads insert: ${adsError?.message}`);
  await startAdJobs(supabase, ads.map((a) => a.id));
  return ads.length;
}
