// What a brand edit means for ads already made (spec §2.5, R11 D3). Colours
// need nothing: the button is drawn with the brand's colour as it is now.
import "server-only";
import { after } from "next/server";
import { ensureAdFont } from "@/lib/ads/font";
import type { KitDraft } from "@/lib/setup/types";
import { retextBrand } from "./retext";
import type { Supabase } from "./context";

/** `words`: headlines and buttons are rewritten. `style`: Campaigns offers to redraw. `font`: the text layer's font changes. */
export type BrandChange = { words: boolean; style: boolean; font: boolean };

export function brandChange(before: KitDraft, after: Omit<KitDraft, "fonts"> & { fonts?: KitDraft["fonts"] }): BrandChange {
  const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  const facts = (k: Pick<KitDraft, "proof_points">) => k.proof_points.map((p) => p.text);
  return {
    words:
      differs(before.one_liner, after.one_liner) ||
      differs(before.audience, after.audience) ||
      differs(before.voice.adjectives, after.voice.adjectives) ||
      // A new fact is there for later ads; only one that's gone can make an ad wrong. The same for a word to avoid.
      facts(before).some((f) => !facts(after).includes(f)) ||
      after.voice.avoid.some((a) => !before.voice.avoid.includes(a)),
    style: differs(before.imagery_style, after.imagery_style),
    font: !!after.fonts && differs(before.fonts.heading, after.fonts.heading),
  };
}

export async function applyBrandChange(supabase: Supabase, brandId: string, change: BrandChange): Promise<void> {
  if (change.font) await ensureAdFont(brandId).catch((error) => console.error("[brand] font failed", error));
  if (change.words) after(() => retextBrand(supabase, brandId));
}
