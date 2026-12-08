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
  const out: KitColors = {
    primary: hex(c.primary),
    accent: hex(c.accent) ?? hex(c.secondary),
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
