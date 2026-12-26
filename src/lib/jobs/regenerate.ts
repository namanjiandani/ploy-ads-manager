// A new picture for an ad (spec §2.2, §4.2 `regenerateAd`, R11 D4): the
// scene is rewritten from the user's feedback, or refit to another product
// photo, and a `regenerate` job draws it from the product photo like a first
// draw. The ad's words are never touched. Runs as the visitor (RLS applies).
import "server-only";
import { productPhotoUrls } from "@/lib/briefs/photo";
import { rewriteScene } from "@/lib/briefs/rewrite";
import type { Supabase } from "@/lib/campaigns/context";
import { toPlacement } from "@/lib/placement";
import { imagesLeftToday, limitMessage } from "./daily-limit";
import { NEW_PHOTO_LABEL } from "./detail-types";
import { EDIT_REFUSALS } from "./edit";
import { OWN_PHOTO } from "@/lib/product-ads/templates";
import { ownPhoto, type OwnPhoto } from "@/lib/product-ads/photo-pick";
import { OWN_PHOTO_MODEL } from "./own-photo";
import { startJobs, type BriefSnapshot } from "./start";

const NOT_STARTED = "We couldn't start the new picture. Try again.";

export type RegenerateResult = { ok: true; jobId: string; scene: string } | { ok: false; error: string };

/**
 * Checks the ad (in this brand, not approved, no job running), rewrites its
 * scene, then claims the ad, saves the feedback and starts the job. A failed
 * rewrite changes nothing. The brief row takes the new scene only when the
 * picture is saved (`runAdJob`), so it always matches the one shown.
 */
export async function startRegenerate(
  supabase: Supabase,
  brandId: string,
  input: { adId: string; feedbackText: string; source?: "field" | "chat" },
): Promise<RegenerateResult> {
  const checked = await loadForRedraw(supabase, brandId, input.adId);
  if (!checked.ok) return checked;
  const { ad } = checked;
  const rewrite = await rewriteScene(supabase, {
    campaignId: ad.campaign_id,
    productId: ad.product_id,
    current: ad.briefs,
    mode: "regenerate",
    feedback: input.feedbackText,
    siblings: await siblingScenes(supabase, ad),
    photoUrl: ad.briefs.reference_image_url,
  });
  if (!rewrite.ok) return rewrite;
  if (!(await claim(supabase, ad))) return { ok: false, error: EDIT_REFUSALS.running };

  const { data: feedback, error: feedbackError } = await supabase
    .from("feedback")
    .insert({ ad_id: ad.id, brand_id: brandId, text: input.feedbackText, route: "regenerate", source: input.source ?? "chat" })
    .select("id")
    .single();
  if (feedbackError) console.error("[regenerate] feedback insert failed", feedbackError);

  const snapshot = { ...ad.briefs, scene: rewrite.scene, placement: toPlacement(ad.campaigns?.placement) } satisfies BriefSnapshot;
  const { failed, jobIds } = await startJobs(supabase, [
    { ad_id: ad.id, kind: "regenerate", input: { brief_snapshot: snapshot, source_version_id: ad.current_version_id, feedback_id: feedback?.id ?? null } },
  ]);
  return failed.length ? { ok: false, error: NOT_STARTED } : { ok: true, jobId: jobIds[ad.id], scene: rewrite.scene };
}

export type PhotoSwapResult = { ok: true; jobId: string; sceneRefit: boolean } | { ok: false; error: string };

/**
 * Change photo (#267): the scene is refit to one of the product's own photos
 * and a new picture is drawn from it. A missed refit still draws, with the
 * old scene. Restore puts back the old version's photo and scene.
 */
export async function startPhotoSwap(supabase: Supabase, brandId: string, input: { adId: string; photoUrl: string }): Promise<PhotoSwapResult> {
  const checked = await loadForRedraw(supabase, brandId, input.adId);
  if (!checked.ok) return checked;
  const { ad } = checked;
  if (!productPhotoUrls(ad.products?.images).includes(input.photoUrl)) return { ok: false, error: "That photo isn't one of this product's." };
  if (input.photoUrl === ad.briefs.reference_image_url) return { ok: false, error: "The ad is already drawn from that photo." };

  // An ad that is the store's own photo stays one: the new photo is used as it is.
  const asIs = ad.ad_versions ? ad.ad_versions.model === OWN_PHOTO_MODEL : ad.briefs.template === OWN_PHOTO.id;
  if (asIs) return swapOwnPhoto(supabase, brandId, ad, input.photoUrl);

  const refit = await rewriteScene(supabase, {
    campaignId: ad.campaign_id,
    productId: ad.product_id,
    current: ad.briefs,
    mode: "photo",
    siblings: await siblingScenes(supabase, ad),
    photoUrl: input.photoUrl,
  });
  if (!(await claim(supabase, ad))) return { ok: false, error: EDIT_REFUSALS.running };

  const snapshot = {
    ...ad.briefs,
    scene: refit.ok ? refit.scene : ad.briefs.scene,
    reference_image_url: input.photoUrl,
    placement: toPlacement(ad.campaigns?.placement),
  } satisfies BriefSnapshot;
  const { failed, jobIds } = await startJobs(supabase, [
    // The instruction isn't sent to the image model on a regenerate; it labels the version.
    { ad_id: ad.id, kind: "regenerate", input: { brief_snapshot: snapshot, source_version_id: ad.current_version_id, instruction: NEW_PHOTO_LABEL } },
  ]);
  return failed.length ? { ok: false, error: NOT_STARTED } : { ok: true, jobId: jobIds[ad.id], sceneRefit: refit.ok };
}

/** Another of the store's photos, as it is. Refused before anything changes when the photo can't fill the ad. */
async function swapOwnPhoto(supabase: Supabase, brandId: string, ad: RedrawAd, photoUrl: string): Promise<PhotoSwapResult> {
  let photo: OwnPhoto | null;
  try {
    photo = await ownPhoto(photoUrl, ad.products?.title ?? "", brandId);
  } catch (error) {
    console.error("[regenerate] own photo failed", error);
    return { ok: false, error: "We couldn't check that photo. Try again." };
  }
  if (!photo) return { ok: false, error: "That photo can't fill the ad and leave room for the headline and button. Pick another." };
  if (!(await claim(supabase, ad))) return { ok: false, error: EDIT_REFUSALS.running };
  const snapshot = { ...ad.briefs, scene: photo.shows, reference_image_url: photoUrl, placement: toPlacement(ad.campaigns?.placement) } satisfies BriefSnapshot;
  const { failed, jobIds } = await startJobs(supabase, [
    { ad_id: ad.id, kind: "regenerate", input: { brief_snapshot: snapshot, source_version_id: ad.current_version_id, instruction: NEW_PHOTO_LABEL, own_photo: true } },
  ]);
  return failed.length ? { ok: false, error: NOT_STARTED } : { ok: true, jobId: jobIds[ad.id], sceneRefit: true };
}

const REDRAW_COLUMNS =
  "id, brand_id, campaign_id, product_id, status, current_version_id, approved_version_id, rejected_at, briefs(id, angle, headline, cta, show_price, scene, reference_image_url, product_id, template), campaigns(placement), products(title, images), ad_versions!ads_current_version_id_fkey(model)" as const;

/** The ad, if a new picture may be drawn for it: in this brand, not approved or rejected, no job running, under today's limit. */
async function loadForRedraw(supabase: Supabase, brandId: string, adId: string) {
  const { data: ad } = await supabase.from("ads").select(REDRAW_COLUMNS).eq("id", adId).maybeSingle();
  if (!ad?.campaign_id || ad.brand_id !== brandId || !ad.briefs) return { ok: false as const, error: EDIT_REFUSALS.notFound };
  if (ad.approved_version_id) return { ok: false as const, error: EDIT_REFUSALS.approved };
  if (ad.rejected_at) return { ok: false as const, error: EDIT_REFUSALS.rejected };
  if (ad.status !== "ready" && ad.status !== "failed") return { ok: false as const, error: EDIT_REFUSALS.running };
  if ((await imagesLeftToday(supabase)) < 1) return { ok: false as const, error: limitMessage(0) };
  return { ok: true as const, ad: { ...ad, campaign_id: ad.campaign_id, briefs: ad.briefs } };
}

type RedrawAd = Extract<Awaited<ReturnType<typeof loadForRedraw>>, { ok: true }>["ad"];

/** The campaign's other ads, so the new scene doesn't repeat theirs. */
async function siblingScenes(supabase: Supabase, ad: RedrawAd) {
  const { data } = await supabase.from("briefs").select("angle, scene").eq("campaign_id", ad.campaign_id).neq("status", "discarded").neq("id", ad.briefs.id);
  return data ?? [];
}

/**
 * The claim, as for an edit: one job at a time, never on an approved ad.
 * An ad with an image keeps showing it ("Updating…"); one without goes back to "Waiting…".
 */
async function claim(supabase: Supabase, ad: RedrawAd): Promise<boolean> {
  const q = supabase
    .from("ads")
    .update({ status: ad.current_version_id ? "generating" : "queued", error: null })
    .eq("id", ad.id)
    .in("status", ["ready", "failed"])
    .is("approved_version_id", null)
    .is("rejected_at", null);
  const { data: moved } = await (ad.current_version_id ? q.eq("current_version_id", ad.current_version_id) : q.is("current_version_id", null)).select("id");
  return !!moved?.length;
}
