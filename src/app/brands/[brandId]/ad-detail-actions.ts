"use server";

// Server actions of the ad drawer (spec §1.7): direct field edits, Fix text
// placement, Restore, Approve and Unapprove. They run as the visitor, so RLS
// applies. None of them asks the agent [D1.5, D2.3].
import { SAFE_BAND } from "@/lib/config";
import { checkBriefFields } from "@/lib/briefs/rules";
import { loadBriefContext, type BriefSubject } from "@/lib/briefs/write";
import type { AdDetail, AdVersionItem } from "@/lib/jobs/detail-types";
import { EDIT_REFUSALS, startEdit, type StoredOcr } from "@/lib/jobs/edit";
import { passed, TEXT_NOT_CHECKED, warningFor, type OcrResult } from "@/lib/jobs/ocr";
import { fieldInstruction, placementInstruction } from "@/lib/jobs/prompt";
import type { BriefSnapshot } from "@/lib/jobs/start";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

/** A run ad's briefs read their run's context; an ad from before runs, its campaign's (until #165). */
function subjectOf(ad: { run_id: string | null; campaign_id: string | null }): BriefSubject | null {
  return ad.run_id ? { runId: ad.run_id } : ad.campaign_id;
}

/** The ad's brief text, versions (newest first) and what the drawer needs to validate edits. */
export async function loadAdDetail(adId: string): Promise<AdDetail | null> {
  const supabase = await createClient();
  const { data: ad } = await supabase
    .from("ads")
    .select("id, run_id, campaign_id, brand_id, current_version_id, briefs(angle, headline, cta), products(title, handle), campaigns(brand_id)")
    .eq("id", adId)
    .maybeSingle();
  if (!ad || !ad.briefs || !ad.products) return null;
  const subject = subjectOf(ad);
  const brandId = ad.brand_id ?? ad.campaigns?.brand_id ?? null;

  const [{ data: versions }, ctx, { data: brand }] = await Promise.all([
    supabase
      .from("ad_versions")
      .select("id, version_no, kind, image_url, instruction, ocr, brief_snapshot, created_at, feedback(text)")
      .eq("ad_id", adId)
      .order("version_no", { ascending: false }),
    subject ? loadBriefContext(supabase, subject) : null,
    // For the Story preview's top bar: the brand's name and logo.
    supabase.from("brands").select("domain, brand_kits(name, logo, default_cta)").eq("id", brandId ?? "").maybeSingle(),
  ]);
  const kit = brand?.brand_kits;
  const logo = kit?.logo as { url?: string } | null | undefined;

  const current = (versions ?? []).find((v) => v.id === ad.current_version_id);
  const snapshot = current?.brief_snapshot as unknown as BriefSnapshot | undefined;
  return {
    id: ad.id,
    productTitle: ad.products.title,
    productHandle: ad.products.handle,
    angle: ad.briefs.angle,
    headline: ad.briefs.headline,
    cta: ad.briefs.cta,
    avoid: ctx?.avoid ?? [],
    versions: (versions ?? []).map(
      (v): AdVersionItem => ({
        id: v.id,
        version_no: v.version_no,
        kind: v.kind,
        image_url: v.image_url,
        label: v.feedback?.text ?? v.instruction ?? null,
        created_at: v.created_at,
      }),
    ),
    safeBand: { top: SAFE_BAND.top, bottom: SAFE_BAND.bottom, side: SAFE_BAND.side, rail: SAFE_BAND.rail },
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
  const { data: ad } = await supabase.from("ads").select("run_id, campaign_id, briefs(headline, cta, scene)").eq("id", adId).maybeSingle();
  if (!ad?.briefs) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (text === ad.briefs[field]) return { ok: false, error: "That's already the text." };
  const subject = subjectOf(ad);
  const ctx = subject ? await loadBriefContext(supabase, subject) : null;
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
 * The brief's text follows the version (so the card and later edits read
 * what the image shows), and the warning is recomputed from its check.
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
    .update({ headline: snap.headline, cta: snap.cta, scene: snap.scene, show_price: snap.show_price })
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
