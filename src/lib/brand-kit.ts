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
  | "imagery_style";

export type ProvenanceSource = "scraped" | "inferred" | "user" | "missing";
/**
 * Where a field came from. `quote` is the site text an inferred field was
 * based on (one-liner, audience), checked to be on the page; `url` is the page.
 */
export type Provenance = Partial<Record<KitField, { source: ProvenanceSource; url?: string; quote?: string; at: string }>>;

/** The fields research cites with a quote from the site (proof points carry their own). */
export const CITED_FIELDS = ["one_liner", "audience"] as const;
export type CitedField = (typeof CITED_FIELDS)[number];
export type KitCite = { quote: string; url: string };

export type LogoCandidate = { url: string; width: number | null; height: number | null; source: "og" | "header" | "upload" };
export type KitLogo = LogoCandidate & { candidates: LogoCandidate[] };
export type KitColors = { primary: string | null; accent: string | null; background: string | null; text: string | null };
export type KitFonts = { heading: string | null; body: string | null };
export type ProofPoint = { text: string; source_quote: string; source_url: string };
export type KitAudience = { summary: string; segments: string[] };
export type KitVoice = { adjectives: string[]; sample_lines: string[]; avoid: string[] };
export type SetAsideItem = { text: string; reason: string };

/** Research's picks, kept in `brand_kits.sources`: each becomes a first campaign (spec §5.5) and leads the product picker. No title on picks from before R11. */
export type SuggestedProduct = { product_id: string; reason: string; title?: string; description?: string };

/** A quote as the page shows it: markdown links and emphasis removed, edges trimmed. */
export function plainQuote(quote: string): string {
  return quote
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // [text](url) -> text
    .replace(/[*_`#>]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s"'.,!?;:-]+|[\s"'.,!?;:-]+$/g, "");
}

/**
 * Is the source a page the user can open and see the quote on? Quotes from
 * the store description (Shopify's meta.json) aren't on any page.
 */
export function isPageSource(url: string): boolean {
  return /^https?:\/\//i.test(url) && !url.endsWith(".json");
}

/**
 * A link that opens `url` scrolled to `quote` and highlights it, using a URL
 * text fragment (`#:~:text=`). Browsers without support, or a quote the page
 * renders differently, just open the page. Long quotes match by their first
 * and last few words, which survives markup in between.
 */
export function quoteLink(url: string, quote: string): string {
  if (!isPageSource(url)) return url;
  const words = plainQuote(quote).split(" ").filter(Boolean);
  if (words.length === 0) return url;
  // `-`, `,` and `&` are syntax inside a text directive, so encode them too.
  const enc = (w: string[]) => encodeURIComponent(w.join(" ")).replace(/-/g, "%2D").replace(/,/g, "%2C");
  const directive = words.length <= 8 ? enc(words) : `${enc(words.slice(0, 4))},${enc(words.slice(-4))}`;
  return `${url.split("#")[0]}#:~:text=${directive}`;
}
