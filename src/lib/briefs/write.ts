// Brief writing (spec §4.2 `writeBriefs`, §4.3): per product, in parallel,
// the briefs model writes `perProduct` briefs with distinct angles. Code
// checks them, asks for one rewrite if any check fails, and saves them as
// `proposed` rows that the brief editor shows (pause 2).
import "server-only";
import { Output } from "ai";
import { generateTextWithFallback, TextCallError } from "@/lib/ai/text";
import type { KitAudience, KitVoice, ProofPoint } from "@/lib/brand-kit";
import { LIMITS } from "@/lib/limits";
import { priceText } from "@/lib/price";
import type { createClient } from "@/lib/supabase/server";
import { loadProductFacts, type ProductRow } from "./product-facts";
import { briefPrompt, briefsSchema, BRIEF_INSTRUCTIONS, rewritePrompt, type BriefDraft, type BriefsOutput } from "./prompt";
import { allowedAngles, checkBriefFields, scenesTooSimilar, type Angle } from "./rules";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Astra writes a product's briefs in about 5-12 s (S3).
const PRIMARY_TIMEOUT_MS = 60_000;
const FALLBACK_TIMEOUT_MS = 45_000;

/**
 * What brief writing works on: a campaign (until the R10 contract, #165) or
 * a run (one product, R10 D1). A bare string is a campaign id.
 */
export type BriefSubject = string | { campaignId: string } | { runId: string };

/** Everything about a campaign or run that brief writing and the editor's checks need. */
export type BriefContext = {
  subject: { kind: "campaign" | "run"; id: string };
  campaign: { id: string; brandId: string; name: string | null; goal: string | null; offer: string | null; ideasPerProduct: number };
  storeUrl: string;
  currency: string | null;
  kit: {
    name: string;
    oneLiner: string | null;
    audience: string | null;
    voiceAdjectives: string[];
    sampleLines: string[];
    imageryStyle: string | null;
    defaultCta: string | null;
    proofPoints: string[];
  };
  /** Kit `voice.avoid` plus active `avoid` notes for the brand or this campaign (spec §2.3). */
  avoid: string[];
  /** Active `rule` notes, then the run's own rules. */
  rules: string[];
  /** A run's preferred angles, used first and in order (spec §4.3). */
  preferredAngles: Angle[];
  /** Angles a run must not use (More angles, spec §2.4). */
  excludeAngles: Angle[];
  /** The run's reference photo, used instead of the packshot brief writing picks. */
  referenceImageUrl: string | null;
  /** The campaign's products in their setup order, without removed ones; a run's one product. */
  products: ProductRow[];
};

const KIT_COLUMNS = "store_url, currency, brand_kits(name, one_liner, audience, voice, imagery_style, default_cta, proof_points)";
const PRODUCT_COLUMNS = "id, handle, title, product_type, tags, price, compare_at_price, images, page_copy";

export async function loadBriefContext(supabase: Supabase, subject: BriefSubject): Promise<BriefContext | null> {
  if (typeof subject === "object" && "runId" in subject) return loadRunContext(supabase, subject.runId);
  const campaignId = typeof subject === "string" ? subject : subject.campaignId;
  const { data: campaign } = await supabase
    .from("campaigns")
    .select(
      `id, brand_id, name, goal, offer, ideas_per_product, brands(${KIT_COLUMNS}), campaign_products(position, removed_at, products(${PRODUCT_COLUMNS}))`,
    )
    .eq("id", campaignId)
    .maybeSingle();
  if (!campaign?.brands) return null;

  const notes = await loadNotes(supabase, campaign.brand_id);
  const scoped = notes.filter((n) => n.campaign_id === null || n.campaign_id === campaignId);
  return {
    subject: { kind: "campaign", id: campaign.id },
    campaign: {
      id: campaign.id,
      brandId: campaign.brand_id,
      name: campaign.name,
      goal: campaign.goal,
      offer: offerLine(campaign.offer),
      ideasPerProduct: campaign.ideas_per_product,
    },
    ...brandParts(campaign.brands, scoped),
    preferredAngles: [],
    excludeAngles: [],
    referenceImageUrl: null,
    // A product removed from the campaign (R8 D5) gets no new briefs.
    products: [...campaign.campaign_products]
      .filter((cp) => !cp.removed_at)
      .sort((a, b) => a.position - b.position)
      .map((cp) => cp.products)
      .filter((p): p is ProductRow => !!p),
  };
}

/** A run (R10 D1): its settings snapshot, its one product, brand-wide notes and its own rules. */
async function loadRunContext(supabase: Supabase, runId: string): Promise<BriefContext | null> {
  const { data: run } = await supabase
    .from("ad_runs")
    .select(
      `id, brand_id, goal, offer, ideas_count, preferred_angles, rules, reference_image_url, exclude_angles, ad_artifacts(name), brands(${KIT_COLUMNS}), products(${PRODUCT_COLUMNS})`,
    )
    .eq("id", runId)
    .maybeSingle();
  if (!run?.brands || !run.products) return null;

  // R10 D6: notes are brand-wide. Old campaign notes don't apply to runs.
  const notes = (await loadNotes(supabase, run.brand_id)).filter((n) => n.campaign_id === null);
  const parts = brandParts(run.brands, notes);
  return {
    subject: { kind: "run", id: run.id },
    campaign: {
      id: run.id,
      brandId: run.brand_id,
      name: run.ad_artifacts?.name ?? null,
      goal: run.goal,
      offer: offerLine(run.offer),
      ideasPerProduct: run.ideas_count,
    },
    ...parts,
    rules: [...parts.rules, ...run.rules],
    preferredAngles: run.preferred_angles,
    excludeAngles: run.exclude_angles,
    referenceImageUrl: run.reference_image_url,
    products: [run.products as ProductRow],
  };
}

type NoteLite = { kind: "avoid" | "rule"; text: string; campaign_id: string | null };

async function loadNotes(supabase: Supabase, brandId: string): Promise<NoteLite[]> {
  const { data } = await supabase
    .from("standing_notes")
    .select("kind, text, campaign_id")
    .eq("brand_id", brandId)
    .eq("status", "active");
  return data ?? [];
}

type BrandRow = {
  store_url: string;
  currency: string | null;
  brand_kits: {
    name: string | null;
    one_liner: string | null;
    audience: unknown;
    voice: unknown;
    imagery_style: string | null;
    default_cta: string | null;
    proof_points: unknown;
  } | null;
};

function brandParts(brand: BrandRow, notes: NoteLite[]) {
  const kit = brand.brand_kits;
  const voice = (kit?.voice ?? null) as KitVoice | null;
  const audience = (kit?.audience ?? null) as KitAudience | null;
  const proof = (Array.isArray(kit?.proof_points) ? kit.proof_points : []) as ProofPoint[];
  const avoid = [...(voice?.avoid ?? []), ...notes.filter((n) => n.kind === "avoid").map((n) => n.text)];
  return {
    storeUrl: brand.store_url,
    currency: brand.currency,
    kit: {
      name: kit?.name ?? "",
      oneLiner: kit?.one_liner ?? null,
      audience: audience ? [audience.summary, audience.segments.join(", ")].filter(Boolean).join(" Segments: ") : null,
      voiceAdjectives: voice?.adjectives ?? [],
      sampleLines: voice?.sample_lines ?? [],
      imageryStyle: kit?.imagery_style ?? null,
      defaultCta: kit?.default_cta ?? null,
      proofPoints: proof.map((p) => p.text).filter(Boolean),
    },
    avoid: [...new Set(avoid.map((a) => a.trim()).filter(Boolean))],
    rules: notes.filter((n) => n.kind === "rule").map((n) => n.text),
  };
}

function offerLine(offer: unknown): string | null {
  const o = offer as { text?: string; code?: string; ends_at?: string } | null;
  if (!o?.text) return null;
  return [o.text, o.code && `code ${o.code}`, o.ends_at && `ends ${o.ends_at}`].filter(Boolean).join(", ");
}

export type WriteBriefsInput = {
  /** A campaign id, or `{ runId }`. */
  campaignId: BriefSubject;
  productIds?: string[];
  perProduct?: number;
  /** Angles not to use, e.g. the ones a product already has ("More", spec §2.4). */
  excludeAngles?: Angle[];
  /** Add angle in the editor: write one brief with exactly this angle, next to the existing ones. */
  angle?: Angle;
  /** The user's own words about what they want (a run's first message, R10-5). */
  direction?: string;
};

export type ProductResult = { productId: string; title: string; angles: Angle[]; error?: string };
export type WriteBriefsResult = { ok: boolean; briefIds: string[]; perProduct: ProductResult[]; error?: string };

export async function writeBriefs(supabase: Supabase, brandId: string, input: WriteBriefsInput): Promise<WriteBriefsResult> {
  const ctx = await loadBriefContext(supabase, input.campaignId);
  if (!ctx || ctx.campaign.brandId !== brandId) {
    return { ok: false, briefIds: [], perProduct: [], error: `That ${typeof input.campaignId === "object" && "runId" in input.campaignId ? "run" : "campaign"} isn't in this brand.` };
  }
  const products = input.productIds?.length
    ? ctx.products.filter((p) => input.productIds!.includes(p.id))
    : ctx.products;
  if (!products.length) return { ok: false, briefIds: [], perProduct: [], error: "None of those products is in this campaign." };

  // The call can ask for a count (More for <product>); else the campaign's setting (R9 D5).
  const perProduct = clamp(input.perProduct ?? ctx.campaign.ideasPerProduct);
  const results = await Promise.all(products.map((p) => writeForProduct(supabase, ctx, p, perProduct, input)));
  return {
    ok: results.some((r) => !r.error),
    briefIds: results.flatMap((r) => r.briefIds),
    perProduct: results.map((r) => ({ productId: r.productId, title: r.title, angles: r.angles, error: r.error })),
  };
}

function clamp(n: number) {
  const { min, max } = LIMITS.briefsPerProduct;
  return Math.max(min, Math.min(max, Math.round(n)));
}

async function writeForProduct(
  supabase: Supabase,
  ctx: BriefContext,
  product: ProductRow,
  perProduct: number,
  input: WriteBriefsInput,
): Promise<ProductResult & { briefIds: string[] }> {
  const fail = (error: string) => ({ productId: product.id, title: product.title, angles: [], briefIds: [], error });

  const isRun = ctx.subject.kind === "run";
  const { data: existing } = await supabase
    .from("briefs")
    .select("id, angle, status, set_no")
    .eq(isRun ? "run_id" : "campaign_id", ctx.subject.id)
    .eq("product_id", product.id)
    .neq("status", "discarded");
  const proposed = (existing ?? []).filter((b) => b.status === "proposed");
  const approved = (existing ?? []).filter((b) => b.status === "approved");

  const allowed = allowedAngles({ hasOffer: !!ctx.campaign.offer, hasProofPoints: ctx.kit.proofPoints.length > 0 });
  let angles: Angle[];
  let count: number;
  if (input.angle) {
    // Add angle: next to the proposed briefs, which stay.
    if (!allowed.includes(input.angle)) return fail(`The ${input.angle} angle isn't allowed for this campaign.`);
    if (proposed.some((b) => b.angle === input.angle)) return fail(`${product.title} already has a ${input.angle} brief.`);
    if (proposed.length >= LIMITS.briefsPerProduct.max) return fail(`${product.title} already has ${LIMITS.briefsPerProduct.max} briefs.`);
    angles = [input.angle];
    count = 1;
  } else {
    const exclude = [...ctx.excludeAngles, ...(input.excludeAngles ?? [])];
    angles = allowed.filter((a) => !exclude.includes(a));
    count = Math.min(perProduct, angles.length);
    if (count === 0) return fail(`Every allowed angle has been used for ${product.title}.`);
  }
  // A run's preferred angles come first, in order (spec §4.3); the model picks the rest.
  const required = input.angle ? [] : ctx.preferredAngles.filter((a) => angles.includes(a)).slice(0, count);

  const facts = await loadProductFacts(supabase, ctx.storeUrl, product);
  const priceLine = priceText(product.price, product.compare_at_price, ctx.currency);
  const prompt = briefPrompt({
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
    preferredAngles: required,
    direction: input.direction,
    count,
    avoid: ctx.avoid,
    rules: ctx.rules,
  });
  const schema = briefsSchema(angles, count);

  const call = async (p: string) =>
    generateTextWithFallback<BriefsOutput>(
      "briefs",
      { instructions: BRIEF_INSTRUCTIONS, prompt: p, output: Output.object({ schema, name: "ad_briefs" }) },
      { timeoutMs: PRIMARY_TIMEOUT_MS, fallbackTimeoutMs: FALLBACK_TIMEOUT_MS },
    );

  let drafts: BriefDraft[];
  let model: string;
  try {
    const first = await call(prompt);
    drafts = first.output.briefs;
    model = first.model;
    const problems = findProblems(drafts, angles, ctx.avoid, required);
    if (problems.length) {
      console.info(`[briefs] ${product.title}: rewriting once (${problems.join("; ")})`);
      try {
        const second = await call(rewritePrompt(prompt, drafts, problems));
        drafts = second.output.briefs;
        model = second.model;
      } catch (error) {
        // Keep the first set; the editor flags what's still wrong.
        console.warn("[briefs] rewrite failed", error instanceof TextCallError ? error.attempts : error);
      }
    }
  } catch (error) {
    console.error(`[briefs] ${product.title} failed`, error instanceof TextCallError ? error.attempts : error);
    return fail(`Couldn't write briefs for ${product.title}.`);
  }

  // Angle rules can't be fixed in the editor, so a brief that still breaks
  // them after the rewrite is dropped. Length and avoid-term misses stay and
  // are flagged on the card (spec §2.3).
  const seen = new Set<Angle>();
  const kept = drafts.filter((d) => {
    if (!angles.includes(d.angle) || seen.has(d.angle)) return false;
    seen.add(d.angle);
    return true;
  });
  if (!kept.length) return fail(`Couldn't write briefs for ${product.title}.`);

  // A new set replaces the product's proposed briefs; Add angle joins them.
  // A run's set number is per product across runs (spec §2.4).
  const setNo = (input.angle || isRun) && proposed.length
    ? proposed[0].set_no
    : isRun
      ? (await highestSetNo(supabase, product.id)) + 1
      : Math.max(0, ...approved.map((b) => b.set_no)) + 1;
  if (!input.angle && proposed.length) {
    const { error } = await supabase
      .from("briefs")
      .update({ status: "discarded" })
      .in("id", proposed.map((b) => b.id));
    if (error) console.error("[briefs] discarding old proposals failed", error);
  }

  const { data: rows, error } = await supabase
    .from("briefs")
    .insert(
      kept.map((d) => ({
        ...(isRun ? { run_id: ctx.subject.id, brand_id: ctx.campaign.brandId } : { campaign_id: ctx.campaign.id }),
        product_id: product.id,
        angle: d.angle,
        headline: d.headline.trim(),
        cta: d.cta.trim(),
        show_price: priceLine ? d.show_price : false,
        scene: d.scene.trim(),
        reference_image_url: ctx.referenceImageUrl ?? facts.referenceImageUrl,
        status: "proposed" as const,
        set_no: setNo,
        model,
      })),
    )
    .select("id, angle");
  if (error || !rows) {
    console.error("[briefs] save failed", error);
    return fail(`Couldn't save the briefs for ${product.title}.`);
  }
  return { productId: product.id, title: product.title, angles: rows.map((r) => r.angle), briefIds: rows.map((r) => r.id) };
}

async function highestSetNo(supabase: Supabase, productId: string): Promise<number> {
  const { data } = await supabase
    .from("briefs")
    .select("set_no")
    .eq("product_id", productId)
    .neq("status", "discarded")
    .order("set_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.set_no ?? 0;
}

/** The code checks of spec §4.3, as sentences the model can act on. */
export function findProblems(drafts: BriefDraft[], angles: Angle[], avoid: string[], required: Angle[] = []): string[] {
  const problems: string[] = [];
  const missing = required.filter((a) => !drafts.some((d) => d.angle === a));
  if (missing.length) problems.push(`Use these preferred angles: ${missing.join(", ")}.`);
  const counts = new Map<Angle, number>();
  for (const d of drafts) counts.set(d.angle, (counts.get(d.angle) ?? 0) + 1);
  for (const [angle, n] of counts) if (n > 1) problems.push(`The ${angle} angle is used ${n} times; every brief needs a different angle.`);
  // R9 D5: angle labels alone can still give lookalike images.
  for (let i = 0; i < drafts.length; i++) {
    for (let j = i + 1; j < drafts.length; j++) {
      if (scenesTooSimilar(drafts[i].scene, drafts[j].scene)) {
        problems.push(
          `The ${drafts[i].angle} and ${drafts[j].angle} scenes are nearly the same; give each a clearly different setting (worn, in hand, flat lay; indoors or outdoors).`,
        );
      }
    }
  }
  for (const d of drafts) {
    if (!angles.includes(d.angle)) problems.push(`The ${d.angle} angle isn't allowed here. Use only: ${angles.join(", ")}.`);
    const errors = checkBriefFields(d, avoid);
    for (const [field, reason] of Object.entries(errors)) {
      problems.push(`${d.angle} brief, ${field}: ${reason}${field === "headline" ? ` ("${d.headline}")` : field === "cta" ? ` ("${d.cta}")` : ""}`);
    }
  }
  return problems;
}

