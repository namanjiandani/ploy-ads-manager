// Feedback on one ad (spec §2.2): the agent's edit and the `clarify` record
// when the agent asks. Runs as the visitor, so RLS applies; every ad is also
// checked to be in this brand.
import "server-only";
import { EDIT_REFUSALS, startEdit, type EditResult } from "@/lib/jobs/edit";
import { aboutWords, newWords } from "./edit-text";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * `editAd` (spec §4.2): an edit job on the model that made the current
 * version. The words aren't in a layered ad's picture, so an instruction
 * about them is refused with where to go instead.
 */
export async function editAdForAgent(
  supabase: Supabase,
  brandId: string,
  input: { adId: string; instruction: string; feedbackText: string },
): Promise<EditResult> {
  const { data: ad } = await supabase.from("ads").select("id, brand_id, layered, headline, cta").eq("id", input.adId).maybeSingle();
  if (!ad || ad.brand_id !== brandId) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (ad.layered ? aboutWords(input.instruction) : newWords(input.instruction, ad))
    return { ok: false, error: "The headline and button aren't part of the picture. Call setText with the new words instead." };
  return startEdit(supabase, {
    adId: ad.id,
    instruction: input.instruction.trim(),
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
