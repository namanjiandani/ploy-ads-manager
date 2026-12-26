// An ad's words (spec §1.7, R11 D7): the headline, button, price switch and font.
// On a layered ad they are a row in the database, so a change shows at once
// and nothing is redrawn. On an ad from before R11 they are drawn into the
// image, so the same change starts an edit job. Runs as the visitor (RLS).
import "server-only";
import { checkBriefFields, findAvoidTerm } from "@/lib/briefs/rules";
import { loadBrandContext, type Supabase } from "@/lib/campaigns/context";
import { EDIT_REFUSALS, startEdit } from "@/lib/jobs/edit";
import { fieldInstruction } from "@/lib/jobs/prompt";
import { curatedFont } from "./curated-fonts";

/** `font`: a curated font's id, or null for the brand's own. Layered ads only. */
export type TextPatch = { headline?: string; cta?: string; showPrice?: boolean; font?: string | null };
export type TextResult = { ok: true; headline: string; cta: string } | { ok: false; error: string };

/** The start of the warning a brand edit leaves on text the user typed (campaigns/retext.ts). */
export const AVOID_WARNING = "Your text uses";

/** `feedback`: the user's message, when the ad's agent makes the change. */
export async function setAdText(supabase: Supabase, adId: string, patch: TextPatch, feedback?: { text: string | null }): Promise<TextResult> {
  if (patch.font && !curatedFont(patch.font)) return { ok: false, error: "That font isn't one of the choices." };
  const { data: ad } = await supabase
    .from("ads")
    .select("id, brand_id, layered, headline, cta, warning, approved_version_id, rejected_at")
    .eq("id", adId)
    .maybeSingle();
  if (!ad) return { ok: false, error: EDIT_REFUSALS.notFound };
  if (ad.approved_version_id) return { ok: false, error: EDIT_REFUSALS.approved };
  if (ad.rejected_at) return { ok: false, error: EDIT_REFUSALS.rejected };
  const next = { headline: patch.headline?.trim() ?? ad.headline ?? "", cta: patch.cta?.trim() ?? ad.cta ?? "" };
  const reworded = next.headline !== ad.headline || next.cta !== ad.cta;

  const avoid = (await loadBrandContext(supabase, ad.brand_id!))?.avoid ?? [];
  if (reworded) {
    const errors = checkBriefFields({ ...next, scene: "-" }, avoid);
    const error = (next.headline !== ad.headline && errors.headline) || (next.cta !== ad.cta && errors.cta);
    if (error) return { ok: false, error };
  }

  if (!ad.layered) {
    if (!reworded) return { ok: true, ...next };
    const field = next.headline !== ad.headline ? "headline" : "cta";
    const both = field === "headline" && next.cta !== ad.cta;
    const instruction = [fieldInstruction(field, next[field]), both && fieldInstruction("cta", next.cta)].filter(Boolean).join(" ");
    const r = await startEdit(supabase, {
      adId,
      instruction,
      briefPatch: next,
      feedback: { text: feedback?.text ?? instruction, source: feedback ? "chat" : "field" },
    });
    return r.ok ? { ok: true, ...next } : r;
  }

  const { data: saved } = await supabase
    .from("ads")
    .update({
      // Only what this call changes, so two saves at once don't undo each other.
      ...(patch.headline === undefined ? {} : { headline: next.headline }),
      ...(patch.cta === undefined ? {} : { cta: next.cta }),
      ...(reworded ? { text_by_user: true, text_before: null } : {}),
      ...(patch.showPrice === undefined ? {} : { show_price: patch.showPrice }),
      ...(patch.font === undefined ? {} : { text_font: patch.font }),
      ...(ad.warning?.startsWith(AVOID_WARNING) && !findAvoidTerm(`${next.headline} ${next.cta}`, avoid) ? { warning: null } : {}),
      final_path: null,
      final_url: null,
    })
    .eq("id", adId)
    .is("approved_version_id", null)
    .is("rejected_at", null)
    .select("id");
  if (!saved?.length) return { ok: false, error: "We couldn't save that. Try again." };
  if (feedback?.text) {
    await supabase.from("feedback").insert({ ad_id: adId, brand_id: ad.brand_id!, text: feedback.text.slice(0, 2000), route: "text", source: "chat" });
  }
  return { ok: true, ...next };
}
