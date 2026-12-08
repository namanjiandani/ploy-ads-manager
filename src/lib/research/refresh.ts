// Brand kit → Refresh from site (spec §1.8, R7 D6): read the site again the
// way research does (Firecrawl branding, then the research model) and return
// what changed, field by field. Nothing is saved here: the user accepts
// fields and Apply saves them through `saveKit`. The catalog isn't touched.
import "server-only";
import type { CitedField, KitCite, KitField, Provenance } from "@/lib/brand-kit";
import { kitDraftFrom } from "@/lib/setup/kit-draft";
import type { KitDraft } from "@/lib/setup/types";
import type { createClient } from "@/lib/supabase/server";
import { inferBrandVoice, readBrandLook } from "./brand-read";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** The fields Refresh can propose, in the order the diff lists them. */
export const REFRESH_FIELDS = [
  "name",
  "logo",
  "colors",
  "fonts",
  "one_liner",
  "audience",
  "voice",
  "imagery_style",
  "default_cta",
  "proof_points",
] as const satisfies readonly KitField[];
export type RefreshField = (typeof REFRESH_FIELDS)[number];

export type RefreshChange<F extends RefreshField = RefreshField> = {
  field: F;
  current: KitDraft[F];
  proposed: KitDraft[F];
  /** Provenance `user`: the site never overwrites it, so it can't be accepted. */
  kept: boolean;
  /** The site quote behind the proposed one-liner or audience, saved with it on Apply. */
  cite?: KitCite;
};

export type RefreshResult =
  | {
      ok: true;
      changes: RefreshChange[];
      /** What couldn't be read, in plain words (Firecrawl or the model failed). */
      warnings: string[];
    }
  | { ok: false; error: string };

export async function proposeKitRefresh(supabase: Supabase, brandId: string): Promise<RefreshResult> {
  const { data: brand } = await supabase
    .from("brands")
    .select("id, store_url, currency, brand_kits(*)")
    .eq("id", brandId)
    .maybeSingle();
  const row = brand?.brand_kits;
  if (!brand || !row) return { ok: false, error: "Brand not found." };
  if (row.kit_status !== "approved") return { ok: false, error: "Confirm your brand on the setup screen first." };

  const current = kitDraftFrom(row);
  const provenance = (row.provenance ?? {}) as Provenance;
  const sources = (row.sources && typeof row.sources === "object" && !Array.isArray(row.sources) ? row.sources : {}) as Record<
    string,
    unknown
  >;
  const meta = sources.meta && typeof sources.meta === "object" ? (sources.meta as Record<string, unknown>) : null;
  const warnings: string[] = [];

  // Same steps, timeouts and fallbacks as first research (spec §4.3).
  const look = await readBrandLook(brand.store_url);
  if (look.skipped) {
    console.warn(`[refresh] firecrawl skipped for ${brand.store_url}: ${look.skipped}`);
    warnings.push("We couldn't read the site's styling, so colours, fonts and logo aren't compared.");
  }
  const voice = await inferBrandVoice(supabase, {
    brandId,
    storeUrl: brand.store_url,
    currency: brand.currency,
    storeName: current.name || null,
    meta,
    look,
    // The avoid list is the user's alone; the site has no say in it.
    avoid: current.voice.avoid,
  });
  if (!voice.ok) warnings.push("We couldn't write a new brand profile, so voice, audience and proof points aren't compared.");

  // The site's reading, as the form would hold it. A field the site gave
  // nothing for is left out: an empty reading never proposes clearing a field.
  const proposed: Partial<KitDraft> = {};
  if (!look.skipped) {
    const scraped = kitDraftFrom({
      logo: look.scraped.logo as never,
      colors: look.scraped.colors as never,
      fonts: look.scraped.fonts as never,
    });
    if (look.scraped.logo) proposed.logo = scraped.logo;
    if (look.scraped.colors) proposed.colors = scraped.colors;
    if (look.scraped.fonts) proposed.fonts = scraped.fonts;
    const brandName = look.branding?.brandName?.trim();
    if (brandName) proposed.name = brandName;
  }
  if (voice.ok) {
    const inferred = kitDraftFrom({
      one_liner: voice.inferred.one_liner,
      audience: voice.inferred.audience as never,
      voice: voice.inferred.voice as never,
      imagery_style: voice.inferred.imagery_style,
      default_cta: voice.inferred.default_cta,
      proof_points: (voice.inferred.proof_points ?? []) as never,
    });
    if (inferred.one_liner) proposed.one_liner = inferred.one_liner;
    if (inferred.audience.summary || inferred.audience.segments.length) proposed.audience = inferred.audience;
    if (inferred.voice.adjectives.length) proposed.voice = inferred.voice;
    if (inferred.imagery_style) proposed.imagery_style = inferred.imagery_style;
    if (inferred.default_cta) proposed.default_cta = inferred.default_cta;
    if (inferred.proof_points.length) proposed.proof_points = inferred.proof_points;
  }

  const changes: RefreshChange[] = [];
  for (const field of REFRESH_FIELDS) {
    if (!(field in proposed)) continue;
    const next = proposed[field];
    if (same(current[field], next)) continue;
    const cite = voice.ok ? voice.cites[field as CitedField] : undefined;
    changes.push({
      field,
      current: current[field],
      proposed: next,
      kept: provenance[field]?.source === "user",
      ...(cite ? { cite } : {}),
    } as RefreshChange);
  }
  return { ok: true, changes, warnings };
}

/** Logo candidates and image sizes don't count as a change; the URL does. */
function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(comparable(a)) === JSON.stringify(comparable(b));
}

function comparable(x: unknown): unknown {
  if (x && typeof x === "object" && !Array.isArray(x) && "url" in x && "source" in x) return (x as { url: string }).url;
  return x;
}
