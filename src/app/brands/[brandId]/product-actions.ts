"use server";

// The product page's reads (spec §1.5). They run as the visitor, so RLS applies.
import { z } from "zod";
import { artifactInputSchema } from "@/lib/artifacts/schema";
import { createArtifact } from "@/lib/artifacts/store";
import { COST_BUFFER, IMAGE_MODELS, MODELS } from "@/lib/config";
import type { Angle } from "@/lib/briefs/rules";
import { packshotUrl } from "@/lib/products/catalog";
import { isSmallPhoto } from "@/lib/products/suitability";
import { createClient } from "@/lib/supabase/server";

export type ProductPageData = {
  id: string;
  title: string;
  price: number | null;
  compareAtPrice: number | null;
  currency: string | null;
  available: boolean;
  packshot: string | null;
  /** Every photo, packshots first: the composer's reference photo choices (R9 D2). */
  images: string[];
  smallPhoto: boolean;
  storeUrl: string | null;
  /** The brand has proof points, so the social-proof angle is allowed. */
  hasProofPoints: boolean;
  /** Per-image price with the buffer, for the composer's estimate (spec §1.5). */
  costPerAd: number;
};

export async function loadProductPage(brandId: string, productId: string): Promise<ProductPageData | null> {
  const supabase = await createClient();
  const [{ data: p }, { data: brand }] = await Promise.all([
    supabase
      .from("products")
      .select("id, title, price, compare_at_price, available, images, handle")
      .eq("id", productId)
      .eq("brand_id", brandId)
      .maybeSingle(),
    supabase.from("brands").select("currency, store_url, brand_kits(proof_points)").eq("id", brandId).maybeSingle(),
  ]);
  if (!p || !brand) return null;
  const list = Array.isArray(p.images) ? (p.images as { url?: string; kind?: string }[]) : [];
  const images = [...new Set([...list.filter((i) => i?.kind === "packshot"), ...list.filter((i) => i?.kind !== "packshot")].flatMap((i) => (i?.url ? [i.url] : [])))];
  const proof = brand.brand_kits?.proof_points;
  return {
    id: p.id,
    title: p.title,
    price: p.price,
    compareAtPrice: p.compare_at_price,
    currency: brand.currency,
    available: p.available,
    packshot: packshotUrl(p.images),
    images,
    smallPhoto: isSmallPhoto(p),
    storeUrl: brand.store_url && p.handle ? `${brand.store_url.replace(/\/+$/, "")}/products/${p.handle}` : null,
    hasProofPoints: Array.isArray(proof) && proof.length > 0,
    costPerAd: IMAGE_MODELS[MODELS.imageGenerate as keyof typeof IMAGE_MODELS].pricePerImage * COST_BUFFER,
  };
}

/** A run of the product, for the ads' group labels and the runs switcher (spec §1.5). */
export type ProductRun = {
  id: string;
  createdAt: string;
  /** The saved artifact it used, or null: "Custom". */
  artifactName: string | null;
  ideasCount: number;
};

export async function loadProductRuns(productId: string): Promise<ProductRun[]> {
  if (!z.uuid().safeParse(productId).success) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("ad_runs")
    .select("id, created_at, ideas_count, ad_artifacts(name)")
    .eq("product_id", productId)
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    artifactName: r.ad_artifacts?.name ?? null,
    ideasCount: r.ideas_count,
  }));
}

/**
 * Save as artifact in the run header (spec §1.5): the run's settings, with
 * the angles now in its briefs as `preferred_angles` and their count.
 */
export async function saveRunAsArtifact(runId: string, name: string): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  if (!z.uuid().safeParse(runId).success) return { ok: false, error: "That run isn't valid." };
  const supabase = await createClient();
  const [{ data: run }, { data: briefs }] = await Promise.all([
    supabase
      .from("ad_runs")
      .select("brand_id, artifact_id, goal_preset, goal, offer, ideas_count, preferred_angles, rules")
      .eq("id", runId)
      .maybeSingle(),
    supabase.from("briefs").select("angle").eq("run_id", runId).neq("status", "discarded"),
  ]);
  if (!run) return { ok: false, error: "This run wasn't found." };
  const angles = [...new Set((briefs ?? []).map((b) => b.angle as Angle))];
  const parsed = artifactInputSchema.safeParse({
    name: name.trim(),
    goalPreset: run.goal_preset,
    goal: run.goal,
    offer: run.offer,
    ideasCount: angles.length || run.ideas_count,
    preferredAngles: angles.length ? angles : run.preferred_angles,
    rules: run.rules,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Those settings aren't valid." };
  const r = await createArtifact(supabase, run.brand_id, parsed.data);
  if (!r.ok) return r;
  if (!run.artifact_id) await supabase.from("ad_runs").update({ artifact_id: r.artifact.id }).eq("id", runId);
  return { ok: true, name: r.artifact.name };
}
