// Reading the brand from its website: the look (Firecrawl branding, logo
// candidates) and the voice (the research model). Shared by first research
// (`run.ts`) and Brand kit → Refresh from site (`refresh.ts`, R7 D6), so both
// read the site the same way.
import "server-only";
import { Output } from "ai";
import { generateTextWithFallback, TextCallError } from "@/lib/ai/text";
import type {
  CitedField,
  KitAudience,
  KitCite,
  KitColors,
  KitFonts,
  KitLogo,
  KitVoice,
  ProofPoint,
  SetAsideItem,
} from "@/lib/brand-kit";
import { scrapeHomepage, type FirecrawlBranding, type HomepageScrape } from "@/lib/firecrawl";
import { LIMITS } from "@/lib/limits";
import type { createClient } from "@/lib/supabase/server";
import { candidateLine, rankCandidates, type CandidateProduct } from "./candidates";
import { absoluteHttps, findOgImage, measureCandidates } from "./logo";
import { quotableText, RESEARCH_INSTRUCTIONS, researchPrompt, ResearchOutput, type ResearchSources } from "./prompt";
import { normalizeForQuote, quoteIsIn } from "./quotes";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const RESEARCH_TIMEOUT_MS = 140_000; // S3: Fable took ~50 s; leaves room for the fallback
const FALLBACK_TIMEOUT_MS = 60_000; // S3: Luna took ~6 s

export type KitPatch = {
  name?: string | null;
  logo?: KitLogo | null;
  colors?: KitColors | null;
  fonts?: KitFonts | null;
  one_liner?: string | null;
  proof_points?: ProofPoint[];
  audience?: KitAudience | null;
  voice?: KitVoice | null;
  imagery_style?: string | null;
  default_cta?: string | null;
  set_aside?: SetAsideItem[];
  /** The site quote behind each cited field, kept in its provenance. */
  cites?: Partial<Record<CitedField, KitCite>>;
};

export type BrandLook = {
  page: HomepageScrape | null;
  branding: FirecrawlBranding | null;
  /** Why Firecrawl was skipped, when it was. */
  skipped: string | null;
  /** logo, colours and fonts as research would save them. */
  scraped: Pick<KitPatch, "logo" | "colors" | "fonts">;
};

/** Firecrawl's homepage scrape and the logo candidates, in parallel (30 s each). */
export async function readBrandLook(storeUrl: string): Promise<BrandLook> {
  const [scrape, ogFromHtml] = await Promise.all([scrapeHomepage(storeUrl), findOgImage(storeUrl)]);
  const page: HomepageScrape | null = scrape.ok ? scrape.page : null;
  const branding = page?.branding ?? null;
  const headerLogo = branding?.logo ?? branding?.images?.logo ?? null;
  const ogLogo = ogFromHtml ?? branding?.images?.ogImage ?? null;
  const logoCandidates = await measureCandidates(
    [
      ogLogo && { url: absoluteHttps(ogLogo, storeUrl), source: "og" as const },
      headerLogo && { url: absoluteHttps(headerLogo, storeUrl), source: "header" as const },
    ].filter((c): c is { url: string; source: "og" | "header" } => !!c && !!c.url),
  );
  return {
    page,
    branding,
    skipped: scrape.ok ? null : scrape.reason,
    scraped: {
      logo: logoCandidates.length ? { ...logoCandidates[0], candidates: logoCandidates } : null,
      colors: page ? colorsFrom(branding) : null,
      fonts: page ? fontsFrom(branding) : null,
    },
  };
}

export type BrandVoice =
  | {
      ok: true;
      output: ResearchOutput;
      model: string;
      /** The model's fields after code checks (quotes found in the merchant's own text, lengths). */
      inferred: Pick<KitPatch, "one_liner" | "proof_points" | "audience" | "voice" | "imagery_style" | "default_cta">;
      setAside: SetAsideItem[];
      /** The one-liner's and audience's quotes, when found in the merchant's text. */
      cites: Partial<Record<CitedField, KitCite>>;
      /** P1… ids in the prompt → product rows, for the suggested products. */
      byShortId: Map<string, CandidateProduct>;
      candidates: CandidateProduct[];
    }
  | { ok: false };

/**
 * The research model writes the voice, audience, proof points and picks
 * from the site's text and the ranked catalog. Proof points and sample lines
 * whose quote isn't in the merchant's own text are dropped (S3 method).
 */
export async function inferBrandVoice(
  supabase: Supabase,
  input: {
    brandId: string;
    storeUrl: string;
    currency: string | null;
    storeName: string | null;
    meta: Record<string, unknown> | null;
    look: BrandLook;
    /** The user's avoid list, kept as is. */
    avoid: string[];
  },
): Promise<BrandVoice> {
  const { page, branding } = input.look;
  // PostgREST returns at most 1000 rows per request, so page (R9 D9).
  const productRows: CandidateProduct[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase
      .from("products")
      .select("id, title, price, compare_at_price, tags, product_type, available, images, published_at")
      .eq("brand_id", input.brandId)
      .order("id")
      .range(from, from + 999);
    productRows.push(...((data ?? []) as CandidateProduct[]));
    if (!data || data.length < 1000) break;
  }
  const candidates = rankCandidates(productRows);
  const byShortId = new Map(candidates.map((p, i) => [`P${i + 1}`, p]));

  const sources: ResearchSources = {
    storeName: input.storeName ?? branding?.brandName ?? null,
    metaDescription: str(input.meta?.description),
    homepageTitle: str(page?.metadata.title) ?? str(page?.metadata.ogTitle),
    homepageDescription: str(page?.metadata.description) ?? str(page?.metadata.ogDescription),
    homepageMarkdown: page?.markdown ? page.markdown.slice(0, 20_000) : null,
    scraperExtraction: page?.json ?? null,
    firecrawlSkipped: !page,
  };

  let output: ResearchOutput;
  let model: string;
  try {
    const call = await generateTextWithFallback<ResearchOutput>(
      "research",
      {
        instructions: RESEARCH_INSTRUCTIONS,
        prompt: researchPrompt(
          sources,
          [...byShortId].map(([id, p]) => ({ id, line: candidateLine(p, input.currency) })),
        ),
        output: Output.object({ schema: ResearchOutput, name: "brand_kit" }),
      },
      {
        timeoutMs: RESEARCH_TIMEOUT_MS,
        fallbackTimeoutMs: FALLBACK_TIMEOUT_MS,
        trace: { skill: "research", brandId: input.brandId },
      },
    );
    output = call.output;
    model = call.model;
    console.info("[research] model attempts", JSON.stringify(call.attempts));
  } catch (error) {
    console.error("[research] brand voice failed", error instanceof TextCallError ? error.attempts : error);
    return { ok: false };
  }

  const quotable = quotableText(sources).map((q) => ({ ...q, norm: normalizeForQuote(q.text) }));
  const sourceUrl = (quote: string) => {
    // Prefer the homepage's visible text: a quote there can be shown on the
    // page itself. Description text no page shows cites the store description.
    const hit =
      quotable.find((q) => q.url === "homepage" && quoteIsIn(quote, q.norm)) ??
      quotable.find((q) => quoteIsIn(quote, q.norm));
    if (!hit) return null;
    return hit.url === "meta" ? `${input.storeUrl}/meta.json` : input.storeUrl;
  };
  const proofPoints: ProofPoint[] = output.proof_points
    .map((p) => ({ ...p, source_url: sourceUrl(p.source_quote) }))
    .filter((p): p is ProofPoint => p.source_url !== null)
    .slice(0, LIMITS.proofPointsMax);
  const sampleLines = output.voice.sample_lines.filter((l) => sourceUrl(l) !== null);
  const dropped = output.proof_points.length - proofPoints.length + (output.voice.sample_lines.length - sampleLines.length);
  if (dropped) console.info(`[research] dropped ${dropped} unquoted proof points / sample lines`);

  // The one-liner and audience are written, not quoted, so their quote is
  // provenance only: a missing or unmatched one drops the citation, not the field.
  const cites: Partial<Record<CitedField, KitCite>> = {};
  const cite = (field: CitedField, quote: string) => {
    const url = sourceUrl(quote);
    if (url) cites[field] = { quote: quote.trim(), url };
  };
  cite("one_liner", output.one_liner_source_quote);
  cite("audience", output.audience.source_quote);
  const audience = { summary: output.audience.summary, segments: output.audience.segments };

  const cta = output.default_cta.trim();
  return {
    ok: true,
    output,
    model,
    inferred: {
      one_liner: clip(output.one_liner.trim(), LIMITS.oneLinerMaxChars) || null,
      proof_points: proofPoints,
      audience: audience.summary ? (audience satisfies KitAudience) : null,
      voice: { adjectives: output.voice.adjectives, sample_lines: sampleLines, avoid: input.avoid } satisfies KitVoice,
      imagery_style: output.imagery_style.trim() || null,
      default_cta:
        cta && cta.length <= LIMITS.ctaMaxChars && cta.split(/\s+/).length <= LIMITS.ctaMaxWords ? cta : null,
    },
    setAside: output.set_aside.filter((s) => s.text.trim()),
    cites,
    byShortId,
    candidates,
  };
}

// --- mapping ---------------------------------------------------------------

function colorsFrom(b: FirecrawlBranding | null): KitColors | null {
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

function fontsFrom(b: FirecrawlBranding | null): KitFonts | null {
  const byRole = (role: string) => b?.fonts?.find((f) => f.role === role)?.family ?? null;
  const fam = b?.typography?.fontFamilies ?? {};
  const out: KitFonts = {
    heading: byRole("heading") ?? fam.heading ?? null,
    body: byRole("body") ?? fam.primary ?? fam.body ?? null,
  };
  return out.heading || out.body ? out : null;
}

function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : s.slice(0, max)).replace(/[\s,;:-]+$/, "");
}

function str(x: unknown): string | null {
  return typeof x === "string" && x.trim() ? x.trim() : null;
}
