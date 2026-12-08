// Mapping Firecrawl's `branding` onto the kit's colours and fonts. Pure
// functions with type-only imports, so `pnpm test` can run them without the
// app's path aliases (#85).
import type { KitColors, KitFonts } from "@/lib/brand-kit";
import type { FirecrawlBranding } from "@/lib/firecrawl";

export function colorsFrom(b: FirecrawlBranding | null): KitColors | null {
  const c = b?.colors ?? {};
  // #abc → #AABBCC: the kit form and the save both take six-digit hex only.
  const hex = (x: unknown) => {
    if (typeof x !== "string" || !/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(x)) return null;
    const h = x.length === 4 ? `#${[...x.slice(1)].map((c) => c + c).join("")}` : x;
    return h.toUpperCase();
  };
  // Shopify's default link blues aren't the brand's colour (#223).
  const brand = (x: unknown) => {
    const h = hex(x);
    return h && !SHOPIFY_DEFAULT_BLUES.includes(h) ? h : null;
  };
  const out: KitColors = {
    primary: brand(c.primary),
    accent: brand(c.accent) ?? brand(c.secondary),
    background: hex(c.background),
    text: hex(c.textPrimary) ?? hex(c.text),
  };
  return Object.values(out).some(Boolean) ? out : null;
}

export function fontsFrom(b: FirecrawlBranding | null): KitFonts | null {
  const byRole = (role: string) => b?.fonts?.find((f) => f.role === role)?.family ?? null;
  const fam = b?.typography?.fontFamilies ?? {};
  const out: KitFonts = {
    heading: byRole("heading") ?? fam.heading ?? null,
    body: byRole("body") ?? fam.primary ?? fam.body ?? null,
  };
  return out.heading || out.body ? out : null;
}

// --- Shopify's default link blues (#223) ---------------------------------------

/**
 * Shopify themes' default link and button blues (Dawn's `--color-link`
 * family). Firecrawl reports them as a brand colour on stores that never
 * changed them: allbirds (primary #1990C6, accent #136F99) and Dieux
 * (accent #1990C6, secondary #136F99) in the stored branding, 2026-12-07.
 */
export const SHOPIFY_DEFAULT_BLUES: readonly string[] = ["#1990C6", "#136F99"];

// --- logo candidates (#223) ----------------------------------------------------

/** Words in a logo's file name that mark a seasonal version (Loopy's header logo is `2026-xmas-Loopy-logo-site.png`). */
const SEASONAL = /xmas|christmas|holiday|halloween|thanksgiving|hanukkah|bfcm|black[-_ ]?friday|cyber[-_ ]?monday|valentine|easter|santa|festive|diwali|lunar[-_ ]?new[-_ ]?year/i;

export function isSeasonalLogo(url: string): boolean {
  let file = url;
  try {
    file = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? url);
  } catch {}
  return SEASONAL.test(file);
}

/**
 * The order the logo candidates are offered in: the header logo first (it's
 * the logo the site shows; og:image is often a share photo, as on Fellow
 * and Dieux), unless its file name marks it seasonal, then og:image first.
 */
export function orderLogoCandidates(
  og: string | null,
  header: string | null,
): { url: string; source: "og" | "header" }[] {
  const h = header ? { url: header, source: "header" as const } : null;
  const o = og ? { url: og, source: "og" as const } : null;
  const order = h && o && isSeasonalLogo(h.url) ? [o, h] : [h, o];
  return order.filter((c): c is NonNullable<typeof c> => !!c);
}

/**
 * Is a decoded image empty: fully transparent, or one flat colour? Takes
 * sharp's `stats()` shape (channels in order, alpha last when present).
 */
export function looksBlank(stats: { channels: { min: number; max: number }[] }, hasAlpha: boolean): boolean {
  const ch = stats.channels;
  if (!ch.length) return true;
  if (hasAlpha && ch[ch.length - 1].max === 0) return true;
  return ch.every((c) => c.max - c.min <= 2);
}
