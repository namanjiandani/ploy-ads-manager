// Brief writing (spec §4.2 `writeBriefs`, §4.3): per product, in parallel,
// the briefs model writes `perProduct` briefs with distinct angles. Code
// checks them, asks for one rewrite if any check fails, and saves them as
// `proposed` rows that the brief editor shows (pause 2).
import "server-only";
import { TextCallError } from "@/lib/ai/text";
import type { KitAudience, KitVoice, ProofPoint } from "@/lib/brand-kit";
import { LIMITS } from "@/lib/limits";
import { priceText } from "@/lib/price";
import type { createClient } from "@/lib/supabase/server";
import { loadProductFacts, type ProductRow } from "./product-facts";
import { draftBriefs, setAngles } from "./draft";
import type { BriefDraft } from "./prompt";
import { allowedAngles, type Angle } from "./rules";

export { findProblems } from "./draft";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** What brief writing works on: a run (one product, R10 D1). */
export type BriefSubject = { runId: string };

/** Everything about a run that brief writing and the editor's checks need. */
export type BriefContext = {
  /** `name` is the run's artifact name, if it came from one. */
  run: {
    id: string;
    brandId: string;
    name: string | null;
    goal: string | null;
    offer: string | null;
    ideasPerProduct: number;
    /** The user's saved words for this run's briefs (`ad_runs.direction`, #226). */
    direction: string | null;
  };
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
  /** Kit `voice.avoid` plus the brand's active `avoid` notes (spec §2.3). */
  avoid: string[];
  /** Active `rule` notes, then the run's own rules. */
  rules: string[];
  /** A run's preferred angles, used first and in order (spec §4.3). */
  preferredAngles: Angle[];
  /** Angles a run must not use (More angles, spec §2.4). */
  excludeAngles: Angle[];
  /** The run's reference photo, used instead of the packshot brief writing picks. */
  referenceImageUrl: string | null;
  /** The run's one product. */
  products: ProductRow[];
};

const KIT_COLUMNS = "store_url, currency, brand_kits(name, one_liner, audience, voice, imagery_style, default_cta, proof_points)";
const PRODUCT_COLUMNS = "id, handle, title, product_type, tags, price, compare_at_price, images, page_copy";

/** A run (R10 D1): its settings snapshot, its one product, brand notes and its own rules. */
export async function loadBriefContext(supabase: Supabase, subject: BriefSubject): Promise<BriefContext | null> {
  const { data: run } = await supabase
    .from("ad_runs")
    .select(
      `id, brand_id, goal, offer, ideas_count, direction, preferred_angles, rules, reference_image_url, exclude_angles, ad_artifacts(name), brands(${KIT_COLUMNS}), products(${PRODUCT_COLUMNS})`,
    )
    .eq("id", subject.runId)
    .maybeSingle();
  if (!run?.brands || !run.products) return null;

  const parts = brandParts(run.brands, await loadNotes(supabase, run.brand_id));
  return {
    run: {
      id: run.id,
      brandId: run.brand_id,
      name: run.ad_artifacts?.name ?? null,
      goal: run.goal,
      offer: offerLine(run.offer),
      ideasPerProduct: run.ideas_count,
      direction: run.direction,
    },
    ...parts,
    rules: [...parts.rules, ...run.rules],
    preferredAngles: run.preferred_angles,
    excludeAngles: run.exclude_angles,
    referenceImageUrl: run.reference_image_url,
    products: [run.products as ProductRow],
  };
}

type NoteLite = { kind: "avoid" | "rule"; text: string };

async function loadNotes(supabase: Supabase, brandId: string): Promise<NoteLite[]> {
  const { data } = await supabase
    .from("standing_notes")
    .select("kind, text")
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
  runId: string;
  productIds?: string[];
  perProduct?: number;
  /** Angles not to use, e.g. the ones a product already has ("More", spec §2.4). */
  excludeAngles?: Angle[];
  /** Add angle in the editor: write one brief with exactly this angle, next to the existing ones. */
  angle?: Angle;
  /**
   * The user's own words about what they want (a run's first message, R10-5).
   * Saved on the run; without it, the run's saved direction is used (#226).
   */
  direction?: string;
};

export type ProductResult = { productId: string; title: string; angles: Angle[]; error?: string };
export type WriteBriefsResult = { ok: boolean; briefIds: string[]; perProduct: ProductResult[]; error?: string };

export async function writeBriefs(supabase: Supabase, brandId: string, input: WriteBriefsInput): Promise<WriteBriefsResult> {
  const ctx = await loadBriefContext(supabase, { runId: input.runId });
  if (!ctx || ctx.run.brandId !== brandId) return { ok: false, briefIds: [], perProduct: [], error: "That run isn't in this brand." };
  const products = input.productIds?.length
    ? ctx.products.filter((p) => input.productIds!.includes(p.id))
    : ctx.products;
  if (!products.length) return { ok: false, briefIds: [], perProduct: [], error: "That product isn't in this run." };

  // New words replace the run's direction; later sets and rewrites reuse it (#226).
  const direction = input.direction?.trim() || ctx.run.direction || undefined;
  if (input.direction?.trim() && input.direction.trim() !== ctx.run.direction) {
    const { error } = await supabase.from("ad_runs").update({ direction: input.direction.trim() }).eq("id", ctx.run.id);
    if (error) console.error("[briefs] saving the direction failed", error);
  }

  // The call can ask for a count; else the run's setting (R9 D5).
  const perProduct = clamp(input.perProduct ?? ctx.run.ideasPerProduct);
  const results = await Promise.all(products.map((p) => writeForProduct(supabase, ctx, p, perProduct, { ...input, direction })));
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

  const { data: existing } = await supabase
    .from("briefs")
    .select("id, angle, status, set_no")
    .eq("run_id", ctx.run.id)
    .eq("product_id", product.id)
    .neq("status", "discarded");
  const proposed = (existing ?? []).filter((b) => b.status === "proposed");

  const allowed = allowedAngles({ hasOffer: !!ctx.run.offer, hasProofPoints: ctx.kit.proofPoints.length > 0 });
  let angles: Angle[];
  let count: number;
  let required: Angle[] = [];
  if (input.angle) {
    // Add angle: next to the proposed briefs, which stay.
    if (!allowed.includes(input.angle)) return fail(`The ${input.angle} angle isn't allowed for this run.`);
    if (proposed.some((b) => b.angle === input.angle)) return fail(`${product.title} already has a ${input.angle} brief.`);
    if (proposed.length >= LIMITS.briefsPerProduct.max) return fail(`${product.title} already has ${LIMITS.briefsPerProduct.max} briefs.`);
    angles = [input.angle];
    count = 1;
  } else {
    // A run's preferred angles come first, in order (spec §4.3); the model picks the rest.
    ({ angles, count, required } = setAngles(allowed, [...ctx.excludeAngles, ...(input.excludeAngles ?? [])], perProduct, ctx.preferredAngles));
    if (count === 0) return fail(`Every allowed angle has been used for ${product.title}.`);
  }

  const facts = await loadProductFacts(supabase, ctx.storeUrl, product);
  const priceLine = priceText(product.price, product.compare_at_price, ctx.currency);
  // Chosen before drafting, so the model writes scenes that fit it (#255).
  const photoUrl = ctx.referenceImageUrl ?? facts.referenceImageUrl;

  let drafts: BriefDraft[];
  let model: string;
  try {
    const r = await draftBriefs(
      {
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
        allowedAngles: angles,
        preferredAngles: required,
        direction: input.direction,
        count,
        avoid: ctx.avoid,
        rules: ctx.rules,
      },
      { trace: { skill: "briefs", brandId: ctx.run.brandId, runId: ctx.run.id }, label: product.title, photoUrl },
    );
    drafts = r.drafts;
    model = r.model;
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
  // The set number is per product across runs (spec §2.4).
  const setNo = proposed.length ? proposed[0].set_no : (await highestSetNo(supabase, product.id)) + 1;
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
        run_id: ctx.run.id,
        brand_id: ctx.run.brandId,
        product_id: product.id,
        angle: d.angle,
        headline: d.headline.trim(),
        cta: d.cta.trim(),
        show_price: priceLine ? d.show_price : false,
        scene: d.scene.trim(),
        reference_image_url: photoUrl,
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
