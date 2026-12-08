// Feedback on one ad (spec §2.2): the agent's edit and the `clarify` record
// when the agent asks. Runs as the visitor, so RLS applies; every ad is also
// checked to be in this brand.
import "server-only";
import { loadBriefContext } from "@/lib/briefs/write";
import { checkBriefFields } from "@/lib/briefs/rules";
import { EDIT_REFUSALS, startEdit, type EditResult } from "@/lib/jobs/edit";
import { quotedTextProblem } from "./edit-text";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * `editAd` (spec §4.2): E7's edit job on the model that made the current
 * version. A new headline or CTA is checked like a field edit (length, CTA
 * words, avoid list) and goes into the edit's brief, so the text check
 * expects the new words. An instruction that quotes new text without the
 * matching arg is refused (#89, `quotedTextProblem`), or the edit would undo itself.
 */
export async function editAdForAgent(
  supabase: Supabase,
  brandId: string,
  input: { adId: string; instruction: string; feedbackText: string; headline?: string; cta?: string },
): Promise<EditResult> {
  const { data: ad } = await supabase
    .from("ads")
    .select("id, run_id, brand_id, briefs(headline, cta, scene)")
    .eq("id", input.adId)
    .maybeSingle();
  if (!ad?.run_id || ad.brand_id !== brandId || !ad.briefs) return { ok: false, error: EDIT_REFUSALS.notFound };
  const mismatch = quotedTextProblem(input, ad.briefs);
  if (mismatch) return { ok: false, error: mismatch };

  const patch: { headline?: string; cta?: string } = {};
  if (input.headline?.trim()) patch.headline = input.headline.trim();
  if (input.cta?.trim()) patch.cta = input.cta.trim();
  if (patch.headline || patch.cta) {
    const ctx = await loadBriefContext(supabase, { runId: ad.run_id });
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
 * When the agent answers feedback on an ad with a question (`askUser`), the
 * feedback is stored with route `clarify` (spec §2.2, §3.3). The edit or
 * regenerate that follows the answer gets its own row.
 */
export async function recordClarify(
  supabase: Supabase,
  ad: { id: string; brandId: string },
  text: string,
) {
  const { error } = await supabase
    .from("feedback")
    .insert({ ad_id: ad.id, brand_id: ad.brandId, text, route: "clarify", source: "chat" });
  if (error) console.error("[chat] clarify feedback insert failed", error);
}
