// Starting an edit of an ad's current image (spec §4.4 "Edit", §1.7). Used
// by the drawer's Headline / CTA Apply and Fix text placement, and by the
// agent's `editAd` (E8). Runs as the visitor, so RLS applies.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { imagesUsedToday } from "@/lib/briefs/generate";
import { LIMITS } from "@/lib/limits";
import type { Database } from "@/lib/supabase/database.types";
import { startJobs, type BriefSnapshot } from "./start";

type Supabase = SupabaseClient<Database>;
type Route = Database["public"]["Enums"]["feedback_route"];

export type EditRequest = {
  adId: string;
  /** "Change only X…", sent to the model and stored on the version. */
  instruction: string;
  /** Text changes the edited image must show (a headline or CTA edit). */
  briefPatch?: Partial<Pick<BriefSnapshot, "headline" | "cta">>;
  /** Stored in `feedback` (spec §3.2); the new version points back to it. */
  feedback: { text: string; source: "field" | "chat"; route?: Route };
};

export type EditResult = { ok: true; jobId: string } | { ok: false; error: string };

export const EDIT_REFUSALS = {
  notFound: "Ad not found.",
  approved: "This ad is approved. Unapprove it to make changes.",
  rejected: "This ad is rejected. Restore it to make changes.",
  running: "This ad is already updating. Wait for it to finish.",
  noImage: "This ad has no image to edit yet.",
} as const;

/**
 * Checks the ad can be edited (has an image, isn't approved, no job running),
 * then inserts the feedback, moves the ad to `generating` with its current
 * image in place, and starts one `edit` job. The edit's brief snapshot is the
 * current version's, with the patch applied, so the text check expects the
 * new text.
 */
export async function startEdit(supabase: Supabase, req: EditRequest): Promise<EditResult> {
  const { data: ad } = await supabase
    .from("ads")
    .select("id, campaign_id, brand_id, status, current_version_id, approved_version_id, rejected_at, ad_versions!ads_current_version_id_fkey(brief_snapshot)")
    .eq("id", req.adId)
    .maybeSingle();
  if (!ad) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (ad.approved_version_id) return { ok: false, error: EDIT_REFUSALS.approved };
  if (ad.rejected_at) return { ok: false, error: EDIT_REFUSALS.rejected };
  if (ad.status !== "ready" && ad.status !== "failed") return { ok: false, error: EDIT_REFUSALS.running };
  if (!ad.current_version_id || !ad.ad_versions) return { ok: false, error: EDIT_REFUSALS.noImage };

  const used = await imagesUsedToday(supabase);
  if (used >= LIMITS.imagesPerOwnerPerDay) {
    return { ok: false, error: `You've hit today's demo limit of ${LIMITS.imagesPerOwnerPerDay} images.` };
  }

  // The claim: only one job at a time, and never on an approved ad. The
  // current image stays visible ("Updating…", spec §1.6).
  const { data: moved } = await supabase
    .from("ads")
    .update({ status: "generating", error: null })
    .eq("id", ad.id)
    .in("status", ["ready", "failed"])
    .is("approved_version_id", null)
    .is("rejected_at", null)
    .eq("current_version_id", ad.current_version_id)
    .select("id");
  if (!moved?.length) return { ok: false, error: EDIT_REFUSALS.running };

  const { data: feedback, error: feedbackError } = await supabase
    .from("feedback")
    .insert({ ad_id: ad.id, campaign_id: ad.campaign_id, brand_id: ad.brand_id, text: req.feedback.text, route: req.feedback.route ?? "edit", source: req.feedback.source })
    .select("id")
    .single();
  if (feedbackError) console.error("[edit] feedback insert failed", feedbackError);

  const snapshot = {
    ...(ad.ad_versions.brief_snapshot as unknown as BriefSnapshot),
    ...req.briefPatch,
  } satisfies BriefSnapshot;
  const { failed, jobIds } = await startJobs(supabase, [
    {
      ad_id: ad.id,
      kind: "edit",
      input: {
        brief_snapshot: snapshot,
        instruction: req.instruction,
        source_version_id: ad.current_version_id,
        feedback_id: feedback?.id ?? null,
      },
    },
  ]);
  return failed.length ? { ok: false, error: "We couldn't start the edit. Try again." } : { ok: true, jobId: jobIds[ad.id] };
}

/** `ad_versions.ocr` as stored: an OCR result, or `{ checked: false }` when the OCR models failed. */
export type StoredOcr = { checked: false } | { checked?: undefined; headline: { exact: boolean }; cta: { exact: boolean }; in_safe_band: boolean };
