// Feedback on ads in chat (spec §2.2): the ad attached to a message, the
// agent's edit, and the `clarify` record when the agent asks. Runs as the
// visitor, so RLS applies; every ad is also checked to be in this brand.
import "server-only";
import { loadBriefContext } from "@/lib/briefs/write";
import { checkBriefFields } from "@/lib/briefs/rules";
import { EDIT_REFUSALS, startEdit, type EditResult } from "@/lib/jobs/edit";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** What the agent is told about the attached ad (spec §2.2: its current brief and version). */
export type AttachedAd = {
  id: string;
  campaignId: string;
  campaignName: string;
  product: string;
  status: string;
  approved: boolean;
  rejected: boolean;
  warning: string | null;
  error: string | null;
  brief: { angle: string; headline: string; cta: string; showPrice: boolean; scene: string } | null;
  version: { no: number; kind: string; label: string | null } | null;
};

export async function loadAttachedAd(supabase: Supabase, brandId: string, adId: string): Promise<AttachedAd | null> {
  const { data: ad, error } = await supabase
    .from("ads")
    .select(
      "id, campaign_id, status, approved_version_id, rejected_at, warning, error, campaigns(name, brand_id), products(title), briefs(angle, headline, cta, show_price, scene), ad_versions!ads_current_version_id_fkey(version_no, kind, instruction, feedback(text))",
    )
    .eq("id", adId)
    .maybeSingle();
  if (error) console.error("[chat] attached ad load failed", error);
  if (!ad || ad.campaigns?.brand_id !== brandId) return null;
  const v = ad.ad_versions;
  return {
    id: ad.id,
    campaignId: ad.campaign_id!,
    campaignName: ad.campaigns.name,
    product: ad.products?.title ?? "",
    status: ad.status,
    approved: !!ad.approved_version_id,
    rejected: !!ad.rejected_at,
    warning: ad.warning,
    error: ad.error,
    brief: ad.briefs
      ? { angle: ad.briefs.angle, headline: ad.briefs.headline, cta: ad.briefs.cta, showPrice: ad.briefs.show_price, scene: ad.briefs.scene }
      : null,
    version: v ? { no: v.version_no, kind: v.kind, label: v.feedback?.text ?? v.instruction ?? null } : null,
  };
}

/**
 * `editAd` (spec §4.2): E7's edit job on the model that made the current
 * version. A new headline or CTA is checked like a field edit (length, CTA
 * words, avoid list) and goes into the edit's brief, so the text check
 * expects the new words.
 */
export async function editAdForAgent(
  supabase: Supabase,
  brandId: string,
  input: { adId: string; instruction: string; feedbackText: string; headline?: string; cta?: string },
): Promise<EditResult> {
  const { data: ad } = await supabase
    .from("ads")
    .select("id, campaign_id, campaigns(brand_id), briefs(headline, cta, scene)")
    .eq("id", input.adId)
    .maybeSingle();
  if (!ad || ad.campaigns?.brand_id !== brandId || !ad.briefs) return { ok: false, error: EDIT_REFUSALS.notFound };

  const patch: { headline?: string; cta?: string } = {};
  if (input.headline?.trim()) patch.headline = input.headline.trim();
  if (input.cta?.trim()) patch.cta = input.cta.trim();
  if (patch.headline || patch.cta) {
    const ctx = await loadBriefContext(supabase, ad.campaign_id!);
    const errors = checkBriefFields({ ...ad.briefs, ...patch }, ctx?.avoid ?? []);
    const problem = (patch.headline && errors.headline && `Headline: ${errors.headline}`) || (patch.cta && errors.cta && `Button text: ${errors.cta}`);
    if (problem) return { ok: false, error: problem };
  }

  return startEdit(supabase, {
    adId: ad.id,
    instruction: input.instruction.trim(),
    briefPatch: patch,
    feedback: { text: input.feedbackText?.trim() || input.instruction.trim(), source: "chat", route: "edit" },
  });
}

/**
 * When the agent answers feedback on an attached ad with a question
 * (`askUser`), the feedback is stored with route `clarify` (spec §2.2,
 * §3.3). The edit or regenerate that follows the answer gets its own row.
 */
export async function recordClarify(supabase: Supabase, ad: Pick<AttachedAd, "id" | "campaignId">, text: string) {
  const { error } = await supabase
    .from("feedback")
    .insert({ ad_id: ad.id, campaign_id: ad.campaignId, text, route: "clarify", source: "chat" });
  if (error) console.error("[chat] clarify feedback insert failed", error);
}
