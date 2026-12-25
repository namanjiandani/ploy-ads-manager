// The brand's heading font for the text layer (spec §4.4, R11 D4): looked up
// on Google Fonts, stored once in `ad-images`, and remembered in
// `brand_kits.ad_font` with its letter widths. A brand whose font isn't on
// Google Fonts gets the default.
import "server-only";
import type { KitFonts } from "@/lib/brand-kit";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { readFontWidths } from "./font-metrics";
import type { AdFont } from "./text-layer";

const DEFAULT_FAMILY = "Archivo";
/** Heaviest first choice; some families stop at 700, or have one weight. */
const WEIGHTS = [800, 700, 900, 600, 400];
const TIMEOUT_MS = 8_000;

type Stored = AdFont & { requested: string };

/** The brand's ad font, resolved once per heading font. Null when even the default can't be fetched. */
export async function ensureAdFont(brandId: string): Promise<AdFont | null> {
  const admin = createAdminClient();
  const { data: kit } = await admin.from("brand_kits").select("owner_id, fonts, ad_font").eq("brand_id", brandId).maybeSingle();
  if (!kit) return null;
  const requested = cleanFamily((kit.fonts as Partial<KitFonts> | null)?.heading) ?? DEFAULT_FAMILY;
  const stored = kit.ad_font as Stored | null;
  if (stored?.url && stored.requested === requested) return stored;

  for (const family of requested === DEFAULT_FAMILY ? [DEFAULT_FAMILY] : [requested, DEFAULT_FAMILY]) {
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

/** "Exo_2" and "'Exo 2', sans-serif" both mean Exo 2; a generic or system family means none. */
export function cleanFamily(raw: string | null | undefined): string | null {
  const name = raw?.split(",")[0].replace(/["']/g, "").replace(/_/g, " ").trim();
  if (!name || !/^[\p{L}\p{N} ]{2,50}$/u.test(name)) return null;
  return /^(system ui|sans serif|serif|monospace|arial|helvetica( neue)?|inherit|initial)$/i.test(name) ? null : name;
}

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
