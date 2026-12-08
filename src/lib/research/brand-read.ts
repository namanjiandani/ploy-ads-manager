// Reading the brand from its website: the look (Firecrawl branding, logo
// candidates) and the voice (the research model). Shared by first research
// (`run.ts`) and Brand kit → Refresh from site (`refresh.ts`, R7 D6), so both
// read the site the same way.
import "server-only";
import { Output } from "ai";
import type { AiTrace } from "@/lib/ai/calls";
import { generateTextWithFallback, TextCallError, type TextAttempt } from "@/lib/ai/text";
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
import { scrapeHomepage, type FirecrawlBranding, type HomepageScrape, type ScrapeResult } from "@/lib/firecrawl";
import { LIMITS } from "@/lib/limits";
import type { createClient } from "@/lib/supabase/server";
import { candidateLine, rankCandidates, type CandidateProduct } from "./candidates";
import { absoluteHttps, findOgImage, measureCandidates, probeLogo, type LogoProbe } from "./logo";
import { colorsFrom, fontsFrom, orderLogoCandidates } from "./look";
import { quotableText, RESEARCH_INSTRUCTIONS, researchPrompt, ResearchOutput, type ResearchSources } from "./prompt";
import { normalizeForQuote, quoteIsIn } from "./quotes";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const RESEARCH_TIMEOUT_MS = 140_000; // S3: Fable took ~50 s; leaves room for the fallback
const FALLBACK_TIMEOUT_MS = 60_000; // MODELS.researchFallback (Astra): p90 21 s in the research eval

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

/** The network calls `readBrandLook` makes. Evals pass frozen ones (#85). */
export type LookDeps = {
  scrape: (url: string) => Promise<ScrapeResult>;
  findOg: (url: string) => Promise<string | null>;
  probe: (url: string) => Promise<LogoProbe | null>;
};

const NETWORK: LookDeps = { scrape: scrapeHomepage, findOg: findOgImage, probe: probeLogo };

/** Firecrawl's homepage scrape and the logo candidates, in parallel (30 s each). */
export async function readBrandLook(storeUrl: string, deps: LookDeps = NETWORK): Promise<BrandLook> {
  const [scrape, ogFromHtml] = await Promise.all([deps.scrape(storeUrl), deps.findOg(storeUrl)]);
  const page: HomepageScrape | null = scrape.ok ? scrape.page : null;
  const branding = page?.branding ?? null;
  const headerLogo = branding?.logo ?? branding?.images?.logo ?? null;
  const ogLogo = ogFromHtml ?? branding?.images?.ogImage ?? null;
  // Header first unless it's a seasonal file; blank images dropped (#223).
  const logoCandidates = await measureCandidates(
    orderLogoCandidates(
      ogLogo ? absoluteHttps(ogLogo, storeUrl) : null,
      headerLogo ? absoluteHttps(headerLogo, storeUrl) : null,
    ),
    deps.probe,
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
      /** The call that answered: cost, tokens and every attempt (evals log them). */
      call: { costUsd: number | null; usage: { inputTokens: number; outputTokens: number; cachedInputTokens: number }; attempts: TextAttempt[] };
    }
  | { ok: false; error: string; attempts: TextAttempt[] };

/**
 * The research model's reading of the brand, for a stored brand: loads its
 * products, then `readBrandVoice`.
 */
export async function inferBrandVoice(
  supabase: Supabase,
  input: Omit<VoiceInput, "products" | "trace"> & { brandId: string },
): Promise<BrandVoice> {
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
  return readBrandVoice({ ...input, products: productRows, trace: { skill: "research", brandId: input.brandId } });
}

export type VoiceInput = {
  storeUrl: string;
  currency: string | null;
  storeName: string | null;
  meta: Record<string, unknown> | null;
  look: Pick<BrandLook, "page" | "branding">;
  /** The user's avoid list, kept as is. */
  avoid: string[];
  /** Every product row of the brand; ranked here. */
  products: CandidateProduct[];
  trace?: AiTrace;
  /** Evals only (#85): another model than MODELS.research, and no fallback. */
  model?: string;
  fallback?: boolean;
};

/**
 * The research model writes the voice, audience, proof points and picks
 * from the site's text and the ranked catalog. Proof points and sample lines
 * whose quote isn't in the merchant's own text are dropped (S3 method).
 * No database: the eval calls exactly this (#85).
 */
export async function readBrandVoice(input: VoiceInput): Promise<BrandVoice> {
  const candidates = rankCandidates(input.products);
  const byShortId = new Map(candidates.map((p, i) => [`P${i + 1}`, p]));

  const sources = researchSources(input);

  let output: ResearchOutput;
  let model: string;
  let call: Extract<BrandVoice, { ok: true }>["call"];
  try {
    const result = await generateTextWithFallback<ResearchOutput>(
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
        trace: input.trace,
        model: input.model,
        fallback: input.fallback,
      },
    );
    output = result.output;
    model = result.model;
    call = { costUsd: result.costUsd, usage: result.usage, attempts: result.attempts };
    console.info("[research] model attempts", JSON.stringify(result.attempts));
  } catch (error) {
    console.error("[research] brand voice failed", error instanceof TextCallError ? error.attempts : error);
    return { ok: false, error: String(error), attempts: error instanceof TextCallError ? error.attempts : [] };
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
    call,
  };
}

/** The SOURCES block of the research prompt, from what was read. */
export function researchSources(input: Pick<VoiceInput, "storeName" | "meta" | "look">): ResearchSources {
  const { page, branding } = input.look;
  return {
    storeName: input.storeName ?? branding?.brandName ?? null,
    metaDescription: str(input.meta?.description),
    homepageTitle: str(page?.metadata.title) ?? str(page?.metadata.ogTitle),
    homepageDescription: str(page?.metadata.description) ?? str(page?.metadata.ogDescription),
    homepageMarkdown: page?.markdown ? page.markdown.slice(0, 20_000) : null,
    scraperExtraction: page?.json ?? null,
    firecrawlSkipped: !page,
  };
}


// --- mapping ---------------------------------------------------------------

function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : s.slice(0, max)).replace(/[\s,;:-]+$/, "");
}

function str(x: unknown): string | null {
  return typeof x === "string" && x.trim() ? x.trim() : null;
}
