"use server";

// Server actions of the brief editor (pause 2, spec §1.5). They run as the
// visitor, so RLS applies. Edits only touch `proposed` briefs: approved ones
// are a snapshot of what was generated. The editor works on a run
// (`{ runId }`, R10 D1).
import { z } from "zod";
import { COST_BUFFER, IMAGE_MODELS, MODELS } from "@/lib/config";
import type { EditorBrief, EditorData } from "@/lib/briefs/editor-types";
import { imagesUsedToday } from "@/lib/briefs/generate";
import { allowedAngles, ANGLE_LABELS, ANGLES, type Angle } from "@/lib/briefs/rules";
import { productPhotoUrls } from "@/lib/briefs/photo";
import { REFIT_FAILED, refitScene, rewriteBrief } from "@/lib/briefs/rewrite";
import { loadBriefContext, writeBriefs, type ProductResult } from "@/lib/briefs/write";
import { LIMITS } from "@/lib/limits";
import { priceText } from "@/lib/price";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string };
type Supabase = Awaited<ReturnType<typeof createClient>>;

/** The run whose briefs the editor shows. */
export type EditorSubject = { runId: string };

const BRIEF_COLUMNS = "id, product_id, angle, headline, cta, show_price, scene, reference_image_url, status" as const;

export async function loadBriefEditor(brandId: string, subject: EditorSubject): Promise<{ ok: true; data: EditorData } | Fail> {
  const supabase = await createClient();
  const ctx = await loadBriefContext(supabase, subject);
  if (!ctx || ctx.run.brandId !== brandId) return { ok: false, error: "Not found." };

  const [{ data: briefs, error }, usedToday] = await Promise.all([
    supabase
      .from("briefs")
      .select(BRIEF_COLUMNS)
      .eq("run_id", subject.runId)
      .in("status", ["proposed", "approved"])
      .order("created_at")
      .order("id"),
    imagesUsedToday(supabase),
  ]);
  if (error || !briefs) return { ok: false, error: "We couldn't load the briefs. Try again." };

  const generateModel = MODELS.imageGenerate as keyof typeof IMAGE_MODELS;
  return {
    ok: true,
    data: {
      run: { id: ctx.run.id, name: ctx.run.name ?? "", offer: ctx.run.offer },
      products: ctx.products.map((p) => ({
        id: p.id,
        title: p.title,
        image: packshotUrl(p.images),
        images: productPhotoUrls(p.images),
        priceLine: priceText(p.price, p.compare_at_price, ctx.currency),
        briefs: briefs.filter((b) => b.product_id === p.id && b.status === "proposed").map(toEditorBrief),
        approvedAngles: briefs.filter((b) => b.product_id === p.id && b.status === "approved").map((b) => b.angle),
      })),
      allowedAngles: allowedAngles({ hasOffer: !!ctx.run.offer, hasProofPoints: ctx.kit.proofPoints.length > 0 }),
      avoid: ctx.avoid,
      costPerAd: IMAGE_MODELS[generateModel].pricePerImage * COST_BUFFER,
      usedToday,
      dailyLimit: LIMITS.imagesPerOwnerPerDay,
    },
  };
}

// Lengths are not limited here: an over-long headline is saved as typed and
// flagged in the editor, so the user's text is never lost. Generate checks.
const BriefPatch = z
  .object({
    headline: z.string().max(500),
    cta: z.string().max(200),
    scene: z.string().max(5000),
    show_price: z.boolean(),
  })
  .partial();

/** Inline edits, debounced in the browser (spec §1.5). */
export async function updateBrief(briefId: string, patch: z.infer<typeof BriefPatch>): Promise<{ ok: true } | Fail> {
  const parsed = BriefPatch.safeParse(patch);
  if (!parsed.success) return { ok: false, error: "That edit isn't valid." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("briefs")
    .update(parsed.data)
    .eq("id", briefId)
    .eq("status", "proposed")
    .select("id");
  if (error) return { ok: false, error: "Couldn't save. Check your connection." };
  if (!data?.length) return { ok: false, error: "This brief can't be edited any more." };
  return { ok: true };
}

/** Remove works down to 1 brief per product (spec §1.5). */
export async function removeBrief(briefId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: brief } = await supabase
    .from("briefs")
    .select("run_id, product_id")
    .eq("id", briefId)
    .eq("status", "proposed")
    .maybeSingle();
  if (!brief?.run_id) return { ok: false, error: "This brief can't be removed any more." };
  const { count } = await supabase
    .from("briefs")
    .select("id", { count: "exact", head: true })
    .eq("run_id", brief.run_id)
    .eq("product_id", brief.product_id)
    .eq("status", "proposed");
  if ((count ?? 0) <= 1) return { ok: false, error: "Each product keeps at least one brief." };
  const { error } = await supabase.from("briefs").update({ status: "discarded" }).eq("id", briefId);
  if (error) return { ok: false, error: "Couldn't remove it. Try again." };
  return { ok: true };
}

/** Add angle: the briefs model writes one brief with this angle for the product. */
export async function addAngle(
  brandId: string,
  subject: EditorSubject,
  productId: string,
  angle: Angle,
): Promise<{ ok: true; brief: EditorBrief } | Fail> {
  if (!ANGLES.includes(angle)) return { ok: false, error: "Unknown angle." };
  const supabase = await createClient();
  const result = await writeBriefs(supabase, brandId, { runId: subject.runId, productIds: [productId], angle });
  const product = result.perProduct[0];
  if (!result.ok || !product || product.error || !result.briefIds.length) {
    return { ok: false, error: product?.error ?? result.error ?? "Couldn't write that brief. Try again." };
  }
  const brief = await loadBrief(supabase, result.briefIds[0]);
  return brief ? { ok: true, brief } : { ok: false, error: "Couldn't load the new brief." };
}

/**
 * Change photo (R9 D2, #267): the brief's reference image, which the image
 * model gets, becomes another of the product's own photos (nothing else is
 * accepted), then its scene is refit to the new photo (`refitScene`):
 * angle, headline, CTA and show price stay. The photo is saved first, so a
 * failed refit keeps the new photo and the old scene, with a note.
 */
export async function setBriefPhoto(
  brandId: string,
  briefId: string,
  url: string,
): Promise<{ ok: true; brief: EditorBrief; note: string | null } | Fail> {
  const supabase = await createClient();
  const { data: brief } = await supabase
    .from("briefs")
    .select(`${BRIEF_COLUMNS}, run_id, brand_id, products(images)`)
    .eq("id", briefId)
    .eq("status", "proposed")
    .maybeSingle();
  if (!brief?.products || !brief.run_id || brief.brand_id !== brandId) return { ok: false, error: "This brief can't be edited any more." };
  if (!productPhotoUrls(brief.products.images).includes(url)) return { ok: false, error: "That photo isn't one of this product's." };
  if (url === brief.reference_image_url) return { ok: true, brief: toEditorBrief(brief), note: null };
  const { data: saved, error } = await supabase
    .from("briefs")
    .update({ reference_image_url: url })
    .eq("id", briefId)
    .eq("status", "proposed")
    .select(BRIEF_COLUMNS)
    .maybeSingle();
  if (error || !saved) return { ok: false, error: "Couldn't change the photo. Try again." };

  const { data: siblings } = await supabase
    .from("briefs")
    .select("angle, scene")
    .eq("run_id", brief.run_id)
    .eq("product_id", brief.product_id)
    .eq("status", "proposed")
    .neq("id", briefId);
  const refit = await refitScene(supabase, {
    subject: { runId: brief.run_id },
    productId: brief.product_id,
    current: saved,
    siblings: siblings ?? [],
    photoUrl: url,
  });
  if (!refit.ok) return { ok: true, brief: toEditorBrief(saved), note: refit.error };
  const { data, error: sceneError } = await supabase
    .from("briefs")
    .update({ scene: refit.scene })
    .eq("id", briefId)
    .eq("status", "proposed")
    .select(BRIEF_COLUMNS)
    .maybeSingle();
  if (sceneError || !data) return { ok: true, brief: toEditorBrief(saved), note: REFIT_FAILED };
  return { ok: true, brief: toEditorBrief(data), note: null };
}

/**
 * Rewrite one brief (R9 D5): `rewriteBrief` in `fresh` mode (#226), a new
 * execution of the same angle, unlike the product's other briefs.
 * The row is updated in place; its photo stays.
 */
export async function rewriteOneBrief(brandId: string, briefId: string): Promise<{ ok: true; brief: EditorBrief } | Fail> {
  const supabase = await createClient();
  const { data: brief } = await supabase
    .from("briefs")
    .select(`${BRIEF_COLUMNS}, run_id, brand_id`)
    .eq("id", briefId)
    .eq("status", "proposed")
    .maybeSingle();
  if (!brief?.run_id || brief.brand_id !== brandId) return { ok: false, error: "This brief can't be rewritten any more." };
  const subject: EditorSubject = { runId: brief.run_id };
  const { data: siblings } = await supabase
    .from("briefs")
    .select("angle, scene")
    .eq("run_id", brief.run_id)
    .eq("product_id", brief.product_id)
    .eq("status", "proposed")
    .neq("id", briefId);
  const result = await rewriteBrief(supabase, {
    subject,
    productId: brief.product_id,
    current: brief,
    mode: "fresh",
    feedback: "",
    siblings: siblings ?? [],
    referenceImageUrl: brief.reference_image_url,
  });
  if (!result.ok) return { ok: false, error: "Couldn't rewrite it. The brief is unchanged; try again." };
  const { headline, cta, scene, show_price } = result.brief;
  const { data, error } = await supabase
    .from("briefs")
    .update({ headline, cta, scene, show_price })
    .eq("id", briefId)
    .eq("status", "proposed")
    .select(BRIEF_COLUMNS)
    .maybeSingle();
  if (error || !data) return { ok: false, error: "Couldn't save the rewrite. Try again." };
  return { ok: true, brief: toEditorBrief(data) };
}

/**
 * Write my own (R9 D5): an empty brief with the angle the user picked, next
 * to the product's other proposed briefs. The editor's usual checks keep
 * Generate off until the headline, CTA and scene are filled in.
 */
export async function writeOwnBrief(
  brandId: string,
  subject: EditorSubject,
  productId: string,
  angle: Angle,
): Promise<{ ok: true; brief: EditorBrief } | Fail> {
  const supabase = await createClient();
  const ctx = await loadBriefContext(supabase, subject);
  const product = ctx?.products.find((p) => p.id === productId);
  if (!ctx || ctx.run.brandId !== brandId || !product) return { ok: false, error: "That product isn't in this run." };
  const allowed = allowedAngles({ hasOffer: !!ctx.run.offer, hasProofPoints: ctx.kit.proofPoints.length > 0 });
  if (!allowed.includes(angle)) return { ok: false, error: "That angle needs an offer or proof points this run doesn't have." };

  const { data: existing } = await supabase
    .from("briefs")
    .select("angle, status, set_no, reference_image_url")
    .eq("run_id", subject.runId)
    .eq("product_id", productId)
    .in("status", ["proposed", "approved"]);
  const proposed = (existing ?? []).filter((b) => b.status === "proposed");
  if (proposed.some((b) => b.angle === angle)) return { ok: false, error: `${product.title} already has a ${ANGLE_LABELS[angle].toLowerCase()} brief.` };
  if (proposed.length >= LIMITS.briefsPerProduct.max) return { ok: false, error: `Up to ${LIMITS.briefsPerProduct.max} briefs per product.` };
  const approved = (existing ?? []).filter((b) => b.status === "approved");

  const { data, error } = await supabase
    .from("briefs")
    .insert({
      run_id: subject.runId,
      brand_id: brandId,
      product_id: productId,
      angle,
      headline: "",
      cta: ctx.kit.defaultCta ?? "",
      scene: "",
      show_price: false,
      // The photo most of its siblings use (the one brief writing picked,
      // unless the user changed several), else the packshot.
      reference_image_url: mostCommon(proposed.map((b) => b.reference_image_url)) ?? packshotUrl(product.images),
      status: "proposed",
      set_no: proposed[0]?.set_no ?? Math.max(0, ...approved.map((b) => b.set_no)) + 1,
      model: null,
    })
    .select(BRIEF_COLUMNS)
    .single();
  if (error || !data) return { ok: false, error: "Couldn't add the brief. Try again." };
  return { ok: true, brief: toEditorBrief(data) };
}

/** Retry for a product whose brief writing failed (spec §1.5). */
export async function retryProductBriefs(
  brandId: string,
  subject: EditorSubject,
  productId: string,
  perProduct?: number,
): Promise<{ ok: true; briefs: EditorBrief[]; angles: Angle[]; briefIds: string[] } | Fail> {
  const supabase = await createClient();
  const result = await writeBriefs(supabase, brandId, { runId: subject.runId, productIds: [productId], perProduct });
  const product: ProductResult | undefined = result.perProduct[0];
  if (!result.ok || !product || product.error) {
    return { ok: false, error: product?.error ?? result.error ?? "Couldn't write briefs. Try again." };
  }
  const { data } = await supabase.from("briefs").select(BRIEF_COLUMNS).in("id", result.briefIds).order("created_at");
  return { ok: true, briefs: (data ?? []).map(toEditorBrief), angles: product.angles, briefIds: result.briefIds };
}

async function loadBrief(supabase: Supabase, id: string): Promise<EditorBrief | null> {
  const { data } = await supabase.from("briefs").select(BRIEF_COLUMNS).eq("id", id).maybeSingle();
  return data ? toEditorBrief(data) : null;
}

function toEditorBrief(b: {
  id: string;
  angle: Angle;
  headline: string;
  cta: string;
  show_price: boolean;
  scene: string;
  reference_image_url: string | null;
}): EditorBrief {
  return {
    id: b.id,
    angle: b.angle,
    headline: b.headline,
    cta: b.cta,
    show_price: b.show_price,
    scene: b.scene,
    reference_image_url: b.reference_image_url,
  };
}

function packshotUrl(images: Json): string | null {
  if (!Array.isArray(images)) return null;
  const list = images as { url?: string; kind?: string }[];
  return (list.find((i) => i?.kind === "packshot") ?? list[0])?.url ?? null;
}

function mostCommon(values: (string | null)[]): string | null {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
