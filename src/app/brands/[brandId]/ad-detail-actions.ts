"use server";

// Server actions of the ad drawer (spec §1.7): direct field edits, Fix text
// placement, Change photo, Restore, Approve and Unapprove. They run as the visitor, so RLS
// applies. None of them asks the agent [D1.5, D2.3].
import { SAFE_BANDS } from "@/lib/config";
import { checkBriefFields } from "@/lib/briefs/rules";
import { productPhotoUrls } from "@/lib/briefs/photo";
import { loadBriefContext } from "@/lib/briefs/write";
import type { AdDetail, AdVersionItem } from "@/lib/jobs/detail-types";
import { EDIT_REFUSALS, startEdit, type StoredOcr } from "@/lib/jobs/edit";
import { passed, TEXT_NOT_CHECKED, warningFor, type OcrResult } from "@/lib/jobs/ocr";
import { fieldInstruction, placementInstruction } from "@/lib/jobs/prompt";
import { startPhotoSwap } from "@/lib/jobs/regenerate";
import type { BriefSnapshot } from "@/lib/jobs/start";
import { toPlacement } from "@/lib/placement";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

/** The ad's brief text, versions (newest first) and what the drawer needs to validate edits. */
export async function loadAdDetail(adId: string): Promise<AdDetail | null> {
  const supabase = await createClient();
  const { data: ad } = await supabase
    .from("ads")
    .select("id, run_id, brand_id, current_version_id, briefs(angle, headline, cta, reference_image_url), products(title, handle, images), ad_runs(placement)")
    .eq("id", adId)
    .maybeSingle();
  if (!ad || !ad.briefs || !ad.products) return null;

  const [{ data: versions }, { data: jobs }, ctx, { data: brand }] = await Promise.all([
    supabase
      .from("ad_versions")
      .select("id, version_no, kind, image_url, instruction, ocr, brief_snapshot, created_at, latency_ms, feedback(text)")
      .eq("ad_id", adId)
      .order("version_no", { ascending: false }),
    // Which job made which version: the chat's edit lines link to them.
    supabase.from("jobs").select("id, result_version_id").eq("ad_id", adId).not("result_version_id", "is", null),
    ad.run_id ? loadBriefContext(supabase, { runId: ad.run_id }) : null,
    // For the Story preview's top bar: the brand's name and logo.
    supabase.from("brands").select("domain, brand_kits(name, logo, default_cta)").eq("id", ad.brand_id ?? "").maybeSingle(),
  ]);
  const kit = brand?.brand_kits;
  const logo = kit?.logo as { url?: string } | null | undefined;

  const jobOf = new Map((jobs ?? []).map((j) => [j.result_version_id, j.id]));
  const current = (versions ?? []).find((v) => v.id === ad.current_version_id);
  const snapshot = current?.brief_snapshot as unknown as BriefSnapshot | undefined;
  // The placement the current image was drawn for, else the run's (spec §6.3).
  const placement = toPlacement(snapshot?.placement ?? ad.ad_runs?.placement);
  const band = SAFE_BANDS[placement];
  return {
    id: ad.id,
    productTitle: ad.products.title,
    productHandle: ad.products.handle,
    angle: ad.briefs.angle,
    headline: ad.briefs.headline,
    cta: ad.briefs.cta,
    photos: productPhotoUrls(ad.products.images),
    photoUrl: ad.briefs.reference_image_url,
    avoid: ctx?.avoid ?? [],
    versions: (versions ?? []).map(
      (v): AdVersionItem => ({
        id: v.id,
        version_no: v.version_no,
        kind: v.kind,
        image_url: v.image_url,
        label: v.feedback?.text ?? v.instruction ?? null,
        created_at: v.created_at,
        job_id: jobOf.get(v.id) ?? null,
        latency_ms: v.latency_ms,
      }),
    ),
    placement,
    safeBand: { top: band.top, bottom: band.bottom, side: band.side, rail: band.rail },
    brand: {
      name: kit?.name || brand?.domain || "Your brand",
      logoUrl: logo?.url ?? null,
      defaultCta: kit?.default_cta ?? null,
    },
    canFixText: !!current && !!snapshot && !!fixInstruction(current.ocr as unknown as StoredOcr, snapshot),
  };
}

/**
 * Headline or CTA Apply (spec §1.7, D1.5): no agent. Same limits as the
 * brief editor (§1.5), then an edit job on the model that made the current
 * version.
 */
export async function applyFieldEdit(adId: string, field: "headline" | "cta", value: string): Promise<Result> {
  const supabase = await createClient();
  const text = value.trim();
  const { data: ad } = await supabase.from("ads").select("run_id, briefs(headline, cta, scene)").eq("id", adId).maybeSingle();
  if (!ad?.briefs) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (text === ad.briefs[field]) return { ok: false, error: "That's already the text." };
  const ctx = ad.run_id ? await loadBriefContext(supabase, { runId: ad.run_id }) : null;
  const errors = checkBriefFields({ ...ad.briefs, [field]: text }, ctx?.avoid ?? []);
  if (errors[field]) return { ok: false, error: errors[field] };

  const instruction = fieldInstruction(field, text);
  return startEdit(supabase, {
    adId,
    instruction,
    briefPatch: { [field]: text },
    feedback: { text: instruction, source: "field" },
  });
}

/**
 * Change photo (#267): refit the scene to another of the product's photos
 * and draw a new version from it (`startPhotoSwap`). One image against the
 * daily limit; same guards as any edit.
 */
export async function changeAdPhoto(adId: string, url: string): Promise<Result & { note?: string }> {
  const supabase = await createClient();
  const { data: ad } = await supabase.from("ads").select("brand_id").eq("id", adId).maybeSingle();
  if (!ad?.brand_id) return { ok: false, error: EDIT_REFUSALS.notFound };
  const res = await startPhotoSwap(supabase, ad.brand_id, { adId, photoUrl: url });
  if (!res.ok) return res;
  return res.sceneRefit ? { ok: true } : { ok: true, note: REFIT_FAILED_AD };
}

const REFIT_FAILED_AD = "Couldn't update the scene for the new photo, so the new version keeps the old scene.";

/** "Fix text placement" on a warning (spec §1.7): an edit that names what the check found. */
export async function fixTextPlacement(adId: string): Promise<Result> {
  const supabase = await createClient();
  const { data: ad } = await supabase
    .from("ads")
    .select("ad_versions!ads_current_version_id_fkey(ocr, brief_snapshot)")
    .eq("id", adId)
    .maybeSingle();
  const v = ad?.ad_versions;
  const instruction = v ? fixInstruction(v.ocr as unknown as StoredOcr, v.brief_snapshot as unknown as BriefSnapshot) : null;
  if (!instruction) return { ok: false, error: "There's nothing specific to fix in this version." };
  return startEdit(supabase, {
    adId,
    instruction,
    feedback: { text: "Fix text placement", source: "field" },
  });
}

/**
 * Restore (spec §1.7): that version becomes current, nothing is generated.
 * The brief's text and photo follow the version (so the card and later
 * edits read what the image shows), and the warning is recomputed from its check.
 */
export async function restoreVersion(adId: string, versionId: string): Promise<Result> {
  const supabase = await createClient();
  const { data: ad } = await supabase.from("ads").select("id, brief_id, status, approved_version_id, rejected_at").eq("id", adId).maybeSingle();
  if (!ad) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (ad.approved_version_id) return { ok: false, error: EDIT_REFUSALS.approved };
  if (ad.rejected_at) return { ok: false, error: EDIT_REFUSALS.rejected };
  if (ad.status !== "ready" && ad.status !== "failed") return { ok: false, error: EDIT_REFUSALS.running };
  const { data: v } = await supabase
    .from("ad_versions")
    .select("id, ocr, brief_snapshot")
    .eq("id", versionId)
    .eq("ad_id", adId)
    .maybeSingle();
  if (!v) return { ok: false, error: "That version isn't part of this ad." };

  const snap = v.brief_snapshot as unknown as BriefSnapshot;
  await supabase
    .from("briefs")
    .update({
      headline: snap.headline,
      cta: snap.cta,
      scene: snap.scene,
      show_price: snap.show_price,
      // The photo it was drawn from follows too (#267), so a later regenerate draws from it.
      ...(snap.reference_image_url ? { reference_image_url: snap.reference_image_url } : {}),
    })
    .eq("id", ad.brief_id);
  const { data: moved } = await supabase
    .from("ads")
    .update({ current_version_id: v.id, status: "ready", error: null, warning: warningOf(v.ocr as unknown as StoredOcr) })
    .eq("id", adId)
    .in("status", ["ready", "failed"])
    .is("approved_version_id", null)
    .is("rejected_at", null)
    .select("id");
  return moved?.length ? { ok: true } : { ok: false, error: EDIT_REFUSALS.running };
}

/** Approve (spec §1.7, D2.3): locks the current version. Not while a job runs. */
export async function approveAd(adId: string): Promise<Result> {
  const supabase = await createClient();
  const { data: ad } = await supabase.from("ads").select("id, status, current_version_id, rejected_at").eq("id", adId).maybeSingle();
  if (!ad) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (ad.rejected_at) return { ok: false, error: "This ad is rejected. Restore it first." };
  if (!ad.current_version_id) return { ok: false, error: EDIT_REFUSALS.noImage };
  if (ad.status !== "ready") return { ok: false, error: "Wait for the ad to finish updating, or dismiss the error first." };
  const { data } = await supabase
    .from("ads")
    .update({ approved_version_id: ad.current_version_id, approved_at: new Date().toISOString() })
    .eq("id", adId)
    .eq("status", "ready")
    .is("rejected_at", null)
    .eq("current_version_id", ad.current_version_id)
    .select("id");
  return data?.length ? { ok: true } : { ok: false, error: "The ad changed meanwhile. Try again." };
}

/** Unapprove (D2.3): unlocks the edit controls. */
export async function unapproveAd(adId: string): Promise<Result> {
  const supabase = await createClient();
  const { data } = await supabase.from("ads").update({ approved_version_id: null, approved_at: null }).eq("id", adId).select("id");
  return data?.length ? { ok: true } : { ok: false, error: EDIT_REFUSALS.notFound };
}

function fixInstruction(ocr: StoredOcr | null, snap: BriefSnapshot): string | null {
  if (!ocr || ocr.checked === false) return null;
  return placementInstruction(ocr, { headline: snap.headline, cta: snap.cta });
}

function warningOf(ocr: StoredOcr | null): string | null {
  if (!ocr || ocr.checked === false) return TEXT_NOT_CHECKED;
  const r = ocr as unknown as OcrResult;
  return passed(r) ? null : warningFor(r);
}
