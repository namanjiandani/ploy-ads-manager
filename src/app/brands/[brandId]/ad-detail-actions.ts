"use server";

// Server actions of the ad editor (spec §1.7): the words, another photo, a
// different picture, going back to a version, Approve and Edit again. They
// run as the visitor, so RLS applies. None of them asks the agent [D1.5, D2.3].
import { SAFE_BANDS } from "@/lib/config";
import { loadFinishable, removeFinished, storeFinished } from "@/lib/ads/finish";
import { setAdText, type TextPatch } from "@/lib/ads/text";
import { productPhotoUrls } from "@/lib/briefs/photo";
import { loadBrandContext } from "@/lib/campaigns/context";
import type { AdDetail, AdVersionItem } from "@/lib/jobs/detail-types";
import { EDIT_REFUSALS, startEdit, type StoredOcr } from "@/lib/jobs/edit";
import { passed, TEXT_NOT_CHECKED, warningFor, type OcrResult } from "@/lib/jobs/ocr";
import { pictureWarning, type PictureCheck } from "@/lib/jobs/picture-rules";
import { placementInstruction } from "@/lib/jobs/prompt";
import { nextStorePhoto, startPhotoSwap, startRegenerate } from "@/lib/jobs/regenerate";
import { isLayered, PICTURE_NOT_CHECKED } from "@/lib/jobs/run";
import type { BriefSnapshot } from "@/lib/jobs/start";
import { toPlacement } from "@/lib/placement";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

/** The ad's versions (newest first), photos and what the editor needs to validate edits. */
export async function loadAdDetail(adId: string): Promise<AdDetail | null> {
  const supabase = await createClient();
  const { data: ad } = await supabase
    .from("ads")
    .select("id, brand_id, current_version_id, campaign_id, briefs(angle, reference_image_url), products(title, handle, images), campaigns(placement)")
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
    ad.brand_id ? loadBrandContext(supabase, ad.brand_id) : null,
    // For the Story preview's top bar: the brand's name and logo.
    supabase.from("brands").select("domain, brand_kits(name, logo)").eq("id", ad.brand_id ?? "").maybeSingle(),
  ]);
  const kit = brand?.brand_kits;
  const logo = kit?.logo as { url?: string } | null | undefined;

  const jobOf = new Map((jobs ?? []).map((j) => [j.result_version_id, j.id]));
  const current = (versions ?? []).find((v) => v.id === ad.current_version_id);
  const snapshot = current?.brief_snapshot as unknown as BriefSnapshot | undefined;
  // The placement the current image was drawn for, else the campaign's (spec §6.3).
  const placement = toPlacement(snapshot?.placement ?? ad.campaigns?.placement);
  const band = SAFE_BANDS[placement];
  return {
    id: ad.id,
    productTitle: ad.products.title,
    productHandle: ad.products.handle,
    angle: ad.briefs.angle,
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
        layered: isLayered(v.ocr),
        tone: ((v.ocr as { tone?: "dark" | "light" } | null)?.tone ?? "dark"),
      }),
    ),
    placement,
    safeBand: { top: band.top, bottom: band.bottom, side: band.side, rail: band.rail },
    brand: {
      name: kit?.name || brand?.domain || "Your brand",
      logoUrl: logo?.url ?? null,
    },
    canFixText: !!current && !!snapshot && !!fixInstruction(current.ocr as unknown as StoredOcr, snapshot),
  };
}

/**
 * The Headline and Button fields, the font and the price switch (spec §1.7, R11 D7): no
 * agent. Saved as typed on a layered ad; an edit job on one from before R11.
 */
export async function saveAdText(adId: string, patch: TextPatch): Promise<Result> {
  return setAdText(await createClient(), adId, patch);
}

/** Try a different picture (spec §1.6): the same idea and words, a new scene. On a Store photo ad, another of the store's photos. */
export async function tryDifferentPicture(adId: string): Promise<Result> {
  const supabase = await createClient();
  const { data: ad } = await supabase.from("ads").select("brand_id").eq("id", adId).maybeSingle();
  if (!ad?.brand_id) return { ok: false, error: EDIT_REFUSALS.notFound };
  const photoUrl = await nextStorePhoto(supabase, adId);
  if (photoUrl) return startPhotoSwap(supabase, ad.brand_id, { adId, photoUrl });
  return startRegenerate(supabase, ad.brand_id, { adId, feedbackText: "Try a different picture", source: "field" });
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
 * Go back to a version (spec §1.7): that picture becomes current, nothing is
 * generated, and the warning is recomputed from its check.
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
  const check = v.ocr as unknown as StoredCheck;
  const layered = check?.layered === true;
  // The scene and photo it was drawn from follow, so a later new picture starts from them (#267).
  await supabase
    .from("briefs")
    .update({ scene: snap.scene, ...(snap.reference_image_url ? { reference_image_url: snap.reference_image_url } : {}) })
    .eq("id", ad.brief_id);
  const { data: moved } = await supabase
    .from("ads")
    .update({
      current_version_id: v.id,
      status: "ready",
      error: null,
      warning: warningOf(check),
      layered,
      final_path: null,
      final_url: null,
      // A version is a picture: the ad's words stay (R11 D7), unless they are drawn into this one.
      ...(layered ? { text_tone: check.tone ?? "dark" } : { headline: snap.headline, cta: snap.cta }),
    })
    .eq("id", adId)
    .in("status", ["ready", "failed"])
    .is("approved_version_id", null)
    .is("rejected_at", null)
    .select("id");
  return moved?.length ? { ok: true } : { ok: false, error: EDIT_REFUSALS.running };
}

/**
 * Approve (spec §1.7, D2.3, R11 D12): renders and stores the finished file,
 * then locks the ad. Not while a job runs. If the words or picture changed
 * while it rendered, nothing is approved, so the file always matches.
 */
export async function approveAd(adId: string): Promise<Result> {
  const supabase = await createClient();
  const [ad, { data: row }] = await Promise.all([
    loadFinishable(supabase, adId),
    supabase.from("ads").select("status, rejected_at, text_updating_at").eq("id", adId).maybeSingle(),
  ]);
  if (!ad || !row) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (ad.approved_version_id) return { ok: true };
  if (row.rejected_at) return { ok: false, error: "This ad is rejected. Restore it first." };
  if (!ad.current_version_id) return { ok: false, error: EDIT_REFUSALS.noImage };
  if (row.status !== "ready") return { ok: false, error: "Wait for the ad to finish updating, or dismiss the error first." };
  if (row.text_updating_at) return { ok: false, error: "The headline is being updated. Try again in a moment." };
  const file = ad.layered ? await storeFinished(ad) : null;
  if (ad.layered && !file) return { ok: false, error: "Couldn't save the image. Try again." };
  const { data } = await supabase
    .from("ads")
    .update({
      approved_version_id: ad.current_version_id,
      approved_at: new Date().toISOString(),
      text_before: null,
      ...(file ? { final_path: file.path, final_url: file.url } : {}),
    })
    .eq("id", adId)
    .eq("status", "ready")
    .is("rejected_at", null)
    .is("approved_version_id", null)
    .eq("current_version_id", ad.current_version_id)
    // An ad the old app made has no words on its row until the backfill; "=" never matches null.
    .filter("headline", ad.headline === null ? "is" : "eq", ad.headline)
    .filter("cta", ad.cta === null ? "is" : "eq", ad.cta)
    .eq("show_price", ad.show_price)
    .filter("text_font", ad.text_font === null ? "is" : "eq", ad.text_font)
    .select("id");
  if (data?.length) return { ok: true };
  await removeFinished(ad.owner_id, file?.path ?? null);
  return { ok: false, error: "The ad changed meanwhile. Try again." };
}

/** Edit again (D2.3): unlocks the ad. Its finished file goes: the next Approve makes a new one. */
export async function unapproveAd(adId: string): Promise<Result> {
  const supabase = await createClient();
  const { data: before } = await supabase.from("ads").select("owner_id, final_path").eq("id", adId).maybeSingle();
  const { data } = await supabase
    .from("ads")
    .update({ approved_version_id: null, approved_at: null, final_path: null, final_url: null })
    .eq("id", adId)
    .select("id");
  if (!data?.length) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (before) await removeFinished(before.owner_id, before.final_path);
  return { ok: true };
}

/** `ad_versions.ocr`: the picture check on a layered ad, the text check on one from before R11. */
type StoredCheck = (Partial<PictureCheck> & { checked?: boolean }) | null;

function fixInstruction(ocr: StoredOcr | null, snap: BriefSnapshot): string | null {
  if (!ocr || ocr.checked === false || isLayered(ocr as never)) return null;
  return placementInstruction(ocr, { headline: snap.headline, cta: snap.cta });
}

function warningOf(check: StoredCheck): string | null {
  if (check?.layered) return check.checked === false ? PICTURE_NOT_CHECKED : pictureWarning(check as PictureCheck);
  if (!check || check.checked === false) return TEXT_NOT_CHECKED;
  const r = check as unknown as OcrResult;
  return passed(r) ? null : warningFor(r);
}
