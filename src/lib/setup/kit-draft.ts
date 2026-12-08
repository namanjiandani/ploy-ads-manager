// The brand kit row ↔ the form's KitDraft, shared by the setup screen's
// Confirm and the Brand kit tab's Save (R7 D3) so both write the kit the
// same way. No server-only imports: plain mapping.
import type {
  CitedField,
  KitAudience,
  KitCite,
  KitColors,
  KitField,
  KitFonts,
  KitLogo,
  KitVoice,
  ProofPoint,
  Provenance,
} from "@/lib/brand-kit";
import type { Json, Tables, TablesUpdate } from "@/lib/supabase/database.types";
import type { KitDraft } from "./types";

const SCRAPED: KitField[] = ["name", "logo", "colors", "fonts"];

type KitRow = Partial<
  Pick<
    Tables<"brand_kits">,
    "name" | "logo" | "colors" | "fonts" | "one_liner" | "audience" | "voice" | "imagery_style" | "default_cta" | "proof_points"
  >
>;

/** A saved kit (or none yet) as the form holds it. */
export function kitDraftFrom(kit: KitRow | null | undefined): KitDraft {
  const voice = (kit?.voice ?? null) as KitVoice | null;
  const audience = (kit?.audience ?? null) as KitAudience | null;
  return {
    name: kit?.name ?? "",
    logo: (kit?.logo ?? null) as KitLogo | null,
    colors: { primary: null, accent: null, background: null, text: null, ...((kit?.colors ?? {}) as Partial<KitColors>) },
    fonts: { heading: null, body: null, ...((kit?.fonts ?? {}) as Partial<KitFonts>) },
    one_liner: kit?.one_liner ?? "",
    audience: { summary: audience?.summary ?? "", segments: audience?.segments ?? [] },
    voice: {
      adjectives: voice?.adjectives ?? [],
      sample_lines: voice?.sample_lines ?? [],
      avoid: voice?.avoid ?? [],
    },
    imagery_style: kit?.imagery_style ?? "",
    default_cta: kit?.default_cta ?? "",
    proof_points: (Array.isArray(kit?.proof_points) ? kit.proof_points : []) as ProofPoint[],
  };
}

/**
 * The columns a kit save writes. Edited fields get provenance `user`, which a
 * later Refresh from site never overwrites [D1.4]. Fonts are read-only in the
 * form (spec §1.4), so research's stay, unless a Refresh from site brings new
 * ones. Fields taken from a refresh (R7 D6) get the site's provenance back:
 * scraped for the look, inferred for the rest.
 */
export function kitUpdate(
  kit: KitDraft,
  provenance: Provenance,
  edited: KitField[],
  now: string,
  refreshed: KitField[] = [],
  cites: Partial<Record<CitedField, KitCite>> = {},
): TablesUpdate<"brand_kits"> {
  const next = { ...provenance };
  for (const field of refreshed) {
    const cite = cites[field as CitedField];
    next[field] = { source: SCRAPED.includes(field) ? "scraped" : "inferred", ...cite, at: now };
  }
  for (const field of edited) next[field] = { source: "user", at: now };
  return {
    ...(refreshed.includes("fonts") ? { fonts: kit.fonts as unknown as Json } : {}),
    name: kit.name,
    logo: kit.logo as unknown as Json,
    colors: kit.colors as unknown as Json,
    one_liner: kit.one_liner,
    audience: (kit.audience.summary || kit.audience.segments.length ? kit.audience : null) as unknown as Json,
    voice: kit.voice as unknown as Json,
    imagery_style: kit.imagery_style || null,
    default_cta: kit.default_cta || null,
    proof_points: kit.proof_points as unknown as NonNullable<Json>,
    provenance: next as unknown as NonNullable<Json>,
  };
}
