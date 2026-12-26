// The brand's heading font for the text layer (spec §4.4, R11 D4): looked up
// on Google Fonts, stored once in `ad-images`, and remembered in
// `brand_kits.ad_font` with its letter widths. A brand whose font isn't on
// Google Fonts gets the closest one that is, named by a model (#333).
import "server-only";
import { Output } from "ai";
import { z } from "zod";
import { generateTextWithFallback } from "@/lib/ai/text";
import type { KitFonts } from "@/lib/brand-kit";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { readFontWidths } from "./font-metrics";
import { cleanFamily, isSerif, spaced } from "./font-name";
import type { AdFont } from "./text-layer";

const DEFAULT_FAMILY = "Archivo";
const DEFAULT_SERIF = "Playfair Display";
/** Heaviest first choice; some families stop at 700, or have one weight. */
const WEIGHTS = [800, 700, 900, 600, 400];
const TIMEOUT_MS = 8_000;

type Stored = AdFont & { requested: string };

/**
 * The brand's ad font, resolved once per heading font. Null when even the
 * default can't be fetched. `keep` takes the stored font whatever the heading
 * is now: the finished file has to use the one the user saw on screen.
 */
export async function ensureAdFont(brandId: string, { keep = false } = {}): Promise<AdFont | null> {
  const admin = createAdminClient();
  const { data: kit } = await admin.from("brand_kits").select("owner_id, fonts, ad_font, stack:sources->firecrawl->branding->typography->fontStacks->heading").eq("brand_id", brandId).maybeSingle();
  if (!kit) return null;
  const requested = cleanFamily((kit.fonts as Partial<KitFonts> | null)?.heading) ?? DEFAULT_FAMILY;
  const stored = kit.ad_font as Stored | null;
  if (stored?.url && (keep || stored.requested === requested)) return stored;

  const serif = isSerif(kit.stack);
  // In order, and lazily: the model is only asked when the brand's own font isn't there.
  const candidates = [
    () => requested,
    () => spaced(requested),
    () => (requested === DEFAULT_FAMILY ? null : closestFamily(spaced(requested), serif, { brandId, ownerId: kit.owner_id })),
    () => (serif ? DEFAULT_SERIF : DEFAULT_FAMILY),
    () => DEFAULT_FAMILY,
  ];
  const tried = new Set<string | null>([null]);
  for (const candidate of candidates) {
    const family = await candidate();
    if (family === null || tried.has(family)) continue;
    tried.add(family);
    const found = await fetchGoogleFont(family);
    if (!found) continue;
    const path = `${kit.owner_id}/brands/${brandId}/ad-font-${family.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${found.weight}.ttf`;
    const { error } = await admin.storage.from("ad-images").upload(path, Buffer.from(found.file), { contentType: "font/ttf", upsert: true });
    if (error) {
      console.error("[font] upload failed", error);
      return null;
    }
    const font: Stored = {
      requested,
      family,
      weight: found.weight,
      url: admin.storage.from("ad-images").getPublicUrl(path).data.publicUrl,
      widths: readFontWidths(found.file),
    };
    await admin.from("brand_kits").update({ ad_font: font as unknown as Json }).eq("brand_id", brandId);
    return font;
  }
  return null;
}

/** The family on Google Fonts that looks most like one that isn't. Null when no model answers; the caller checks the name really exists. */
async function closestFamily(font: string, serif: boolean | null, trace: { brandId: string; ownerId: string }): Promise<string | null> {
  const kind = serif === null ? "" : serif ? " (a serif)" : " (a sans-serif)";
  try {
    const { output } = await generateTextWithFallback<z.infer<typeof Closest>>(
      "briefs",
      {
        prompt: `A store's headings use the font "${font}"${kind}. It isn't on Google Fonts. Name the one family on Google Fonts that looks closest to it: the same class (serif, sans, slab, script), and similar proportions and contrast. It will be set large and heavy in ad headlines, so it needs a bold weight unless it is a display face. Give the family name exactly as Google Fonts spells it.`,
        output: Output.object({ schema: Closest, name: "font" }),
      },
      { timeoutMs: 15_000, fallbackTimeoutMs: 10_000, trace: { ...trace, skill: "font_match" } },
    );
    return cleanFamily(output.family);
  } catch (error) {
    console.warn(`[font] no match for ${font}:`, error instanceof Error ? error.message : error);
    return null;
  }
}
const Closest = z.object({ family: z.string() });

/** Google Fonts answers a client that isn't a browser with a plain TTF, cut to one weight. */
async function fetchGoogleFont(family: string): Promise<{ file: ArrayBuffer; weight: number } | null> {
  for (const weight of WEIGHTS) {
    try {
      const css = await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
      if (!css.ok) continue;
      const url = /src:\s*url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)\s*format\('(?:truetype|opentype)'\)/.exec(await css.text())?.[1];
      if (!url) continue;
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
      if (res.ok) return { file: await res.arrayBuffer(), weight };
    } catch (error) {
      console.warn(`[font] ${family} ${weight}:`, error instanceof Error ? error.message : error);
      return null;
    }
  }
  return null;
}
