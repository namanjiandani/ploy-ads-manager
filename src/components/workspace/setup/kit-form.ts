// Checks and tidying of a brand kit draft, for the brand cards' dialogs and
// Refresh from site (spec §1.4, §1.8).
import type { KitField } from "@/lib/brand-kit";
import type { KitDraft } from "@/lib/setup/types";

export const HEX = /^#[0-9a-fA-F]{6}$/;
export type KitErrors = Partial<Record<KitField, string>>;

/** Required fields (name, what you do) and anything the server would reject. */
export function validateKit(kit: KitDraft): KitErrors {
  const errors: KitErrors = {};
  if (!kit.name.trim()) errors.name = "Add your brand's name.";
  if (!kit.one_liner.trim()) errors.one_liner = "Say what you do, in a sentence.";
  if (Object.values(kit.colors).some((c) => c !== null && !HEX.test(c))) errors.colors = "Colours need to be hex codes like #1a2b3c.";
  if (kit.proof_points.some((p) => !p.text.trim())) errors.proof_points = "Fill in or remove the empty fact.";
  return errors;
}

export function cleanKit(kit: KitDraft): KitDraft {
  return {
    ...kit,
    name: kit.name.trim(),
    one_liner: kit.one_liner.trim(),
    imagery_style: kit.imagery_style.trim(),
    audience: { summary: kit.audience.summary.trim(), segments: kit.audience.segments },
    voice: { ...kit.voice, adjectives: kit.voice.adjectives.map((a) => a.trim()).filter(Boolean) },
    proof_points: kit.proof_points.map((p) => ({ ...p, text: p.text.trim() })),
  };
}
