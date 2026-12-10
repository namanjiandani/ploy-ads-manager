// Regenerate an ad from a rewritten brief (spec §2.2, §4.2 `regenerateAd`):
// the briefs model rewrites the ad's brief with the user's feedback, then a
// `regenerate` job draws a new image with the generate model (and the image
// fallback), like a first draw. Runs as the visitor, so RLS applies.
import "server-only";
import { imagesUsedToday } from "@/lib/briefs/generate";
import { productPhotoUrls } from "@/lib/briefs/photo";
import { refitScene, rewriteBrief } from "@/lib/briefs/rewrite";
import { LIMITS } from "@/lib/limits";
import { toPlacement } from "@/lib/placement";
import type { createClient } from "@/lib/supabase/server";
import { NEW_PHOTO_LABEL } from "./detail-types";
import { EDIT_REFUSALS } from "./edit";
import { startJobs, type BriefSnapshot } from "./start";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type RegenerateResult =
  | { ok: true; jobId: string; brief: Pick<BriefSnapshot, "angle" | "headline" | "cta" | "scene" | "show_price"> }
  | { ok: false; error: string };

/**
 * Checks the ad (in this brand, not approved, no job running), rewrites its
 * brief, then claims the ad, saves the feedback and starts the job. A failed
 * rewrite changes nothing. The brief row takes the rewrite only when the new
 * image is saved (`runAdJob`), so it always matches the image shown.
 */
export async function startRegenerate(
  supabase: Supabase,
  brandId: string,
  input: { adId: string; feedbackText: string },
): Promise<RegenerateResult> {
  const checked = await loadForRedraw(supabase, brandId, input.adId);
  if (!checked.ok) return checked;
  const { ad } = checked;
  const current = ad.briefs;
  const siblings = await siblingBriefs(supabase, ad);
  const rewrite = await rewriteBrief(supabase, {
    subject: { runId: ad.run_id },
    productId: ad.product_id,
    current,
    mode: "regenerate",
    feedback: input.feedbackText,
    siblings,
    referenceImageUrl: current.reference_image_url,
  });
  if (!rewrite.ok) return rewrite;

  if (!(await claim(supabase, ad))) return { ok: false, error: EDIT_REFUSALS.running };

  const { data: feedback, error: feedbackError } = await supabase
    .from("feedback")
    .insert({ ad_id: ad.id, brand_id: brandId, text: input.feedbackText, route: "regenerate", source: "chat" })
    .select("id")
    .single();
  if (feedbackError) console.error("[regenerate] feedback insert failed", feedbackError);

  const { angle, headline, cta, scene, show_price } = rewrite.brief;
  const snapshot = { ...current, angle, headline, cta, scene, show_price, placement: toPlacement(ad.ad_runs?.placement) } satisfies BriefSnapshot;
  const { failed, jobIds } = await startJobs(supabase, [
    {
      ad_id: ad.id,
      kind: "regenerate",
      input: { brief_snapshot: snapshot, source_version_id: ad.current_version_id, feedback_id: feedback?.id ?? null },
    },
  ]);
  if (failed.length) return { ok: false, error: "We couldn't start the new image. Try again." };
  return { ok: true, jobId: jobIds[ad.id], brief: { angle, headline, cta, scene, show_price } };
}

export type PhotoSwapResult = { ok: true; jobId: string; sceneRefit: boolean } | { ok: false; error: string };


/**
 * Change photo (#267): the same guards as a regenerate, then the scene is
 * refit to one of the product's own photos (angle, headline, CTA and show
 * price stay) and a `regenerate` job draws a new version from it. A missed
 * refit still draws, with the old scene. Like a regenerate, the brief takes
 * the new photo and scene only when the image is saved (`runAdJob`), and
 * Restore puts back the old version's photo and scene.
 */
export async function startPhotoSwap(
  supabase: Supabase,
  brandId: string,
  input: { adId: string; photoUrl: string },
): Promise<PhotoSwapResult> {
  const checked = await loadForRedraw(supabase, brandId, input.adId);
  if (!checked.ok) return checked;
  const { ad } = checked;
  const current = ad.briefs;
  if (!productPhotoUrls(ad.products?.images).includes(input.photoUrl)) return { ok: false, error: "That photo isn't one of this product's." };
  if (input.photoUrl === current.reference_image_url) return { ok: false, error: "The ad is already drawn from that photo." };

  const refit = await refitScene(supabase, {
    subject: { runId: ad.run_id },
    productId: ad.product_id,
    current,
    siblings: await siblingBriefs(supabase, ad),
    photoUrl: input.photoUrl,
  });

  if (!(await claim(supabase, ad))) return { ok: false, error: EDIT_REFUSALS.running };

  const snapshot = {
    ...current,
    scene: refit.ok ? refit.scene : current.scene,
    reference_image_url: input.photoUrl,
    placement: toPlacement(ad.ad_runs?.placement),
  } satisfies BriefSnapshot;
  const { failed, jobIds } = await startJobs(supabase, [
    {
      ad_id: ad.id,
      kind: "regenerate",
      // The instruction isn't sent to the image model on a regenerate; it labels the version.
      input: { brief_snapshot: snapshot, source_version_id: ad.current_version_id, instruction: NEW_PHOTO_LABEL },
    },
  ]);
  if (failed.length) return { ok: false, error: "We couldn't start the new image. Try again." };
  return { ok: true, jobId: jobIds[ad.id], sceneRefit: refit.ok };
}

const REDRAW_COLUMNS =
  "id, brand_id, run_id, product_id, status, current_version_id, approved_version_id, rejected_at, briefs(id, angle, headline, cta, show_price, scene, reference_image_url, product_id), ad_runs(placement), products(images)" as const;

/** The ad, if a new image may be drawn for it: in this brand, not approved or rejected, no job running, under today's limit. */
async function loadForRedraw(supabase: Supabase, brandId: string, adId: string) {
  const { data: ad } = await supabase.from("ads").select(REDRAW_COLUMNS).eq("id", adId).maybeSingle();
  if (!ad?.run_id || ad.brand_id !== brandId || !ad.briefs) return { ok: false as const, error: EDIT_REFUSALS.notFound };
  if (ad.approved_version_id) return { ok: false as const, error: EDIT_REFUSALS.approved };
  if (ad.rejected_at) return { ok: false as const, error: EDIT_REFUSALS.rejected };
  if (ad.status !== "ready" && ad.status !== "failed") return { ok: false as const, error: EDIT_REFUSALS.running };

  const used = await imagesUsedToday(supabase);
  if (used >= LIMITS.imagesPerOwnerPerDay) {
    return { ok: false as const, error: `You've hit today's demo limit of ${LIMITS.imagesPerOwnerPerDay} images.` };
  }
  return { ok: true as const, ad: { ...ad, run_id: ad.run_id, briefs: ad.briefs } };
}

type RedrawAd = Extract<Awaited<ReturnType<typeof loadForRedraw>>, { ok: true }>["ad"];

/** The run's other briefs for this product (its other ads), so the new scene doesn't repeat theirs. */
async function siblingBriefs(supabase: Supabase, ad: RedrawAd) {
  const { data } = await supabase
    .from("briefs")
    .select("angle, scene")
    .eq("run_id", ad.run_id)
    .eq("product_id", ad.product_id)
    .neq("status", "discarded")
    .neq("id", ad.briefs.id);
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
