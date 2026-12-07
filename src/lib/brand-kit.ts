// Shapes of the jsonb columns of `brand_kits` (spec §3.2). Types only plus
// tiny helpers, safe in the browser.

export type KitField =
  | "name"
  | "logo"
  | "colors"
  | "fonts"
  | "one_liner"
  | "proof_points"
  | "audience"
  | "voice"
  | "imagery_style"
  | "default_cta";

export type ProvenanceSource = "scraped" | "inferred" | "user" | "missing";
export type Provenance = Partial<Record<KitField, { source: ProvenanceSource; url?: string; at: string }>>;

export type LogoCandidate = { url: string; width: number | null; height: number | null; source: "og" | "header" | "upload" };
export type KitLogo = LogoCandidate & { candidates: LogoCandidate[] };
export type KitColors = { primary: string | null; accent: string | null; background: string | null; text: string | null };
export type KitFonts = { heading: string | null; body: string | null };
export type ProofPoint = { text: string; source_quote: string; source_url: string };
export type KitAudience = { summary: string; segments: string[] };
export type KitVoice = { adjectives: string[]; sample_lines: string[]; avoid: string[] };
export type SetAsideItem = { text: string; reason: string };

/** Research's product picks, kept in `brand_kits.sources` for the Products tab's Suggested to start (decisions.md, E3). */
export type SuggestedProduct = { product_id: string; reason: string };
