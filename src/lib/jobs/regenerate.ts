// Regenerate an ad from a rewritten brief (spec §2.2, §4.2 `regenerateAd`):
// the briefs model rewrites the ad's brief with the user's feedback, then a
// `regenerate` job draws a new image with the generate model (and the image
// fallback), like a first draw. Runs as the visitor, so RLS applies.
import "server-only";
import { imagesUsedToday } from "@/lib/briefs/generate";
import { rewriteBrief } from "@/lib/briefs/rewrite";
import { LIMITS } from "@/lib/limits";
import { toPlacement } from "@/lib/placement";
import type { createClient } from "@/lib/supabase/server";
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
  const { data: ad } = await supabase
    .from("ads")
    .select(
      "id, brand_id, run_id, product_id, status, current_version_id, approved_version_id, rejected_at, briefs(id, angle, headline, cta, show_price, scene, reference_image_url, product_id), ad_runs(placement), ad_versions!ads_current_version_id_fkey(brief_snapshot)",
    )
    .eq("id", input.adId)
    .maybeSingle();
  if (!ad?.run_id || ad.brand_id !== brandId || !ad.briefs) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (ad.approved_version_id) return { ok: false, error: EDIT_REFUSALS.approved };
  if (ad.rejected_at) return { ok: false, error: EDIT_REFUSALS.rejected };
  if (ad.status !== "ready" && ad.status !== "failed") return { ok: false, error: EDIT_REFUSALS.running };

  const used = await imagesUsedToday(supabase);
  if (used >= LIMITS.imagesPerOwnerPerDay) {
    return { ok: false, error: `You've hit today's demo limit of ${LIMITS.imagesPerOwnerPerDay} images.` };
  }

  const current = ad.briefs;
  // The run's other briefs for this product (its other ads), so the new scene doesn't repeat theirs.
  const { data: siblings } = await supabase
    .from("briefs")
    .select("angle, scene")
    .eq("run_id", ad.run_id)
    .eq("product_id", ad.product_id)
    .neq("status", "discarded")
    .neq("id", current.id);
  const rewrite = await rewriteBrief(supabase, {
    subject: { runId: ad.run_id },
    productId: ad.product_id,
    current,
    mode: "regenerate",
    feedback: input.feedbackText,
    siblings: siblings ?? [],
  });
  if (!rewrite.ok) return rewrite;

  // The claim, as for an edit: one job at a time, never on an approved ad.
  // An ad with an image keeps showing it ("Updating…"); one without goes back to "Waiting…".
  const claim = supabase
    .from("ads")
    .update({ status: ad.current_version_id ? "generating" : "queued", error: null })
    .eq("id", ad.id)
    .in("status", ["ready", "failed"])
    .is("approved_version_id", null)
    .is("rejected_at", null);
  const { data: moved } = await (ad.current_version_id
    ? claim.eq("current_version_id", ad.current_version_id)
    : claim.is("current_version_id", null)
  ).select("id");
  if (!moved?.length) return { ok: false, error: EDIT_REFUSALS.running };

  const { data: feedback, error: feedbackError } = await supabase
    .from("feedback")
    .insert({ ad_id: ad.id, brand_id: brandId, text: input.feedbackText, route: "regenerate", source: "chat" })
    .select("id")
    .single();
  if (feedbackError) console.error("[regenerate] feedback insert failed", feedbackError);

  const { angle, headline, cta, scene, show_price } = rewrite.brief;
  // The ad keeps its art direction (Track 5): same archetype, camera, light
  // and type plan, but the rewritten brief's scene, not the plan's old one.
  // A rewrite that changed the angle drops the plan: it was made for the old angle.
  const kept = (ad.ad_versions?.brief_snapshot as unknown as BriefSnapshot | undefined)?.art_direction;
  const plan = kept && kept.angle === angle ? kept : null;
  const snapshot = {
    ...current,
    angle,
    headline,
    cta,
    scene,
    show_price,
    placement: toPlacement(ad.ad_runs?.placement),
    ...(plan ? { art_direction: { ...plan, scene: null } } : {}),
  } satisfies BriefSnapshot;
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
