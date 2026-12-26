// Writing a campaign's ads (spec §4.3 "Ad writing"): one call per product,
// in parallel. Code checks each set, the model gets one rewrite, and the ads
// of a product start drawing as soon as its call is back. Runs inside
// `after()`; the caller has already set the campaign to `writing`.
import "server-only";
import { randomUUID } from "node:crypto";
import { TextCallError } from "@/lib/ai/text";
import { draftBriefs, draftTemplateBriefs, findProblems } from "@/lib/briefs/draft";
import { loadProductFacts, type ProductFacts, type ProductRow } from "@/lib/briefs/product-facts";
import { storePhotoTask, type BriefDraft, type BriefPromptInput } from "@/lib/briefs/prompt";
import { allowedAngles, type Angle } from "@/lib/briefs/rules";
import { imagesLeftToday, limitMessage } from "@/lib/jobs/daily-limit";
import { startAdJobs } from "@/lib/jobs/start";
import { priceText } from "@/lib/price";
import { chooseStorePhoto } from "@/lib/product-ads/choose-photo";
import { loadTemplates } from "@/lib/product-ads/styles";
import { STORE_PHOTO } from "@/lib/product-ads/templates";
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
  const { data: ads } = await supabase.from("ads").select("headline, cta, briefs(angle, scene, template)").eq("campaign_id", campaignId);
  const existing: Existing[] = (ads ?? []).flatMap((a) =>
    a.briefs ? [{ angle: a.briefs.angle, scene: a.briefs.scene, headline: a.headline ?? "", cta: a.cta ?? "" }] : [],
  );
  const allowed = allowedAngles({ hasOffer: !!ctx.campaign.offer, hasProofPoints: ctx.kit.proofPoints.length > 0 });
  const plans = planAds({ products: ctx.products.length, count, allowed, used: existing.map((e) => e.angle) });
  // One ad of every campaign is the store's own photo; + Add ads gives one to a campaign from before that.
  const needsStorePhoto = !ads?.some((a) => a.briefs?.template === STORE_PHOTO);
  // `existing` is shared: each product's call adds what it made, so two of them don't end up with the same button.
  const results = await Promise.all(plans.map((p, n) => writeForProduct(supabase, ctx, ctx.products[p.product], p, existing, needsStorePhoto && n === 0, note)));
  return results.reduce((n, r) => n + r, 0);
}

async function writeForProduct(supabase: Supabase, ctx: CampaignContext, product: ProductRow, plan: AdPlan, existing: Existing[], storePhoto: boolean, note?: string): Promise<number> {
  const facts = await loadProductFacts(supabase, ctx.storeUrl, product);
  const photo = storePhoto ? pickStorePhoto(supabase, ctx, product, facts) : null;
  const known = promptContext(ctx, product, facts);
  const kept: SavedDraft[] = [];
  let model = "";
  // A brief that still breaks a rule after its rewrite is dropped, and written once more from scratch.
  for (let pass = 0; pass < 2 && kept.length < plan.count; pass++) {
    const angles = plan.angles.filter((a) => !kept.some((k) => k.angle === a));
    const count = plan.count - kept.length;
    // Brief 1 is the store photo's, until one is kept.
    const first = storePhoto && !kept.some((k) => k.template);
    try {
      const r = await draftBriefs(
        {
          ...known,
          allowedAngles: angles,
          preferredAngles: plan.required.filter((a) => angles.includes(a)),
          direction: [ctx.campaign.prompt, note].filter(Boolean).join("\nFor these new ads: ") || undefined,
          existing: [...existing],
          count,
          task: first ? storePhotoTask(count) : undefined,
        },
        { trace: { skill: "briefs", brandId: ctx.campaign.brandId, campaignId: ctx.campaign.id }, label: product.title, photoUrl: facts.referenceImageUrl },
      );
      model = r.model;
      for (const [n, draft] of r.drafts.entries()) {
        const d: SavedDraft = first && n === 0 ? { ...draft, scene: STORE_PHOTO_SCENE, template: STORE_PHOTO } : draft;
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
  return saveAds(supabase, ctx, product, facts, model, kept, photo);
}

const STORE_PHOTO_SCENE = "The store's own photo of the product, as it is.";

/** The photo for this product's Store photo ad, one its earlier ones don't use where it can. Null: the usual reference photo. */
async function pickStorePhoto(supabase: Supabase, ctx: CampaignContext, product: ProductRow, facts: ProductFacts): Promise<string | null> {
  try {
    const { data } = await supabase.from("briefs").select("reference_image_url").eq("product_id", product.id).eq("template", STORE_PHOTO);
    return await chooseStorePhoto({
      images: product.images,
      main: facts.referenceImageUrl,
      title: product.title,
      used: (data ?? []).flatMap((b) => b.reference_image_url ?? []),
      trace: { brandId: ctx.campaign.brandId, campaignId: ctx.campaign.id },
    });
  } catch (error) {
    console.error(`[store-photo] ${product.title}: no photo picked`, error);
    return null;
  }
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
  const [facts, { data: before }, templates] = await Promise.all([
    loadProductFacts(supabase, ctx.storeUrl, product),
    // This product's ads in any set: new headlines should differ from those too.
    supabase.from("ads").select("campaign_id, headline, cta, briefs(angle, scene)").eq("product_id", product.id).order("created_at", { ascending: false }).limit(12),
    loadTemplates(supabase, ids),
  ]);
  const earlier = (before ?? []).flatMap((a) =>
    a.briefs ? [{ here: a.campaign_id === campaignId, angle: a.briefs.angle, scene: a.briefs.scene, headline: a.headline ?? "", cta: a.cta ?? "" }] : [],
  );
  const photo = ids.includes(STORE_PHOTO) ? pickStorePhoto(supabase, ctx, product, facts) : null;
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
        if (d && !findProblems([d], angles, ctx.avoid).length) kept.push({ ...d, ...(t.id === STORE_PHOTO ? { scene: STORE_PHOTO_SCENE } : {}), template: t.id });
        else again.push(t);
      });
      left = again;
    } catch (error) {
      console.error(`[product-ads] ${product.title} failed`, error instanceof TextCallError ? error.attempts : error);
      break;
    }
  }
  return saveAds(supabase, ctx, product, facts, model, kept, photo);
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

type SavedDraft = BriefDraft & { template?: string };

/** Saves the briefs and their ads, and starts drawing them. */
async function saveAds(supabase: Supabase, ctx: CampaignContext, product: ProductRow, facts: ProductFacts, model: string, drafts: SavedDraft[], storePhoto: Promise<string | null> | null): Promise<number> {
  // Another campaign may have used the last images while this one was being written.
  const kept = drafts.length ? drafts.slice(0, await imagesLeftToday(supabase)) : [];
  if (!kept.length) return 0;
  const photo = kept.some((d) => d.template === STORE_PHOTO) ? await storePhoto : null;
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
      reference_image_url: (draft.template === STORE_PHOTO && photo) || facts.referenceImageUrl,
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
