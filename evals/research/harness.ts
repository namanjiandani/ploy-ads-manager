// One research attempt on a frozen store (#85): the app's own
// `readBrandLook` (with the fixture standing in for Firecrawl, the og fetch
// and the logo probe) and `readBrandVoice` (the pure core research and
// Refresh from site both call). No database, no scraping.
import { readBrandLook, readBrandVoice, researchSources, type BrandLook } from "@/lib/research/brand-read";
import { quotableText, type ResearchOutput } from "@/lib/research/prompt";
import { normalizeForQuote, quoteIsIn } from "@/lib/research/quotes";
import { frozenLookDeps, loadStore, pageOf, type StoreFixture } from "./fixtures";

export type Attempt = {
  store: string;
  model: string;
  /** The model that answered (the eval turns the fallback off, so this is `model` or an error). */
  answeredBy: string | null;
  ms: number;
  costUsd: number | null;
  usage: { inputTokens: number; outputTokens: number; cachedInputTokens: number } | null;
  error: string | null;
  look: BrandLook["scraped"];
  /** The model's raw output, before code checks. */
  raw: ResearchOutput | null;
  /** What research would save, after the quote check and length rules. */
  kit: {
    one_liner: string | null;
    proof_points: { text: string; source_quote: string }[];
    audience: string | null;
    voice: { adjectives: string[]; sample_lines: string[] } | null;
    imagery_style: string | null;
    set_aside: { text: string; reason: string }[];
    cites: Record<string, { quote: string }>;
  } | null;
  /** Picks as the model gave them, with whether the id names a candidate. */
  picks: { id: string; reason: string; campaign_title: string; campaign_description: string; valid: boolean }[];
  /** How many products the model could pick from (ranked candidates). */
  candidates: number;
  /** Proof points and sample lines the app removed: by the quote check, or past the 5 proof point cap. */
  dropped: { kind: "proof_point" | "sample_line"; text: string; quote: string; why: "quote" | "cap" }[];
};

/** The merchant texts quotes are checked against (store description, homepage), normalized. */
export function merchantTexts(f: StoreFixture): string[] {
  const sources = researchSources({ storeName: null, meta: f.meta, look: { page: pageOf(f), branding: f.branding } });
  return quotableText(sources).map((q) => normalizeForQuote(q.text));
}

export async function runStore(store: string, model: string): Promise<Attempt> {
  const f = loadStore(store);
  const look = await readBrandLook(f.storeUrl, frozenLookDeps(f));
  const t0 = Date.now();
  const voice = await readBrandVoice({
    storeUrl: f.storeUrl,
    currency: f.currency,
    storeName: null, // first research: no kit name yet, so the branding's brandName
    meta: f.meta,
    look,
    avoid: [],
    products: f.products,
    model,
    fallback: false,
  });
  const ms = Date.now() - t0;
  const base = { store, model, ms, look: look.scraped };
  if (!voice.ok) {
    return { ...base, answeredBy: null, costUsd: null, usage: null, error: voice.error, raw: null, kit: null, picks: [], candidates: 0, dropped: [] };
  }
  const { output, inferred } = voice;
  const keptQuotes = new Set((inferred.proof_points ?? []).map((p) => p.source_quote));
  const keptLines = new Set(inferred.voice?.sample_lines ?? []);
  const why = (quote: string): "quote" | "cap" => (appKeeps(quote, f) ? "cap" : "quote");
  const dropped: Attempt["dropped"] = [
    ...output.proof_points.filter((p) => !keptQuotes.has(p.source_quote)).map((p) => ({ kind: "proof_point" as const, text: p.text, quote: p.source_quote, why: why(p.source_quote) })),
    ...output.voice.sample_lines.filter((l) => !keptLines.has(l)).map((l) => ({ kind: "sample_line" as const, text: l, quote: l, why: why(l) })),
  ];
  return {
    ...base,
    answeredBy: voice.model,
    costUsd: voice.call.costUsd,
    usage: voice.call.usage,
    error: null,
    raw: output,
    kit: {
      one_liner: inferred.one_liner ?? null,
      proof_points: (inferred.proof_points ?? []).map((p) => ({ text: p.text, source_quote: p.source_quote })),
      audience: inferred.audience?.summary ?? null,
      voice: inferred.voice ? { adjectives: inferred.voice.adjectives, sample_lines: inferred.voice.sample_lines } : null,
      imagery_style: inferred.imagery_style ?? null,
      set_aside: voice.setAside,
      cites: Object.fromEntries(Object.entries(voice.cites).map(([k, v]) => [k, { quote: v!.quote }])),
    },
    picks: output.suggested_products.map((p) => ({ id: p.id, reason: p.reason, campaign_title: p.campaign_title, campaign_description: p.campaign_description, valid: voice.byShortId.has(p.id.trim().toUpperCase()) })),
    candidates: voice.candidates.length,
    dropped,
  };
}

/** Would the app's quote check keep this quote against this store's text? For the unit tests and reports. */
export function appKeeps(quote: string, f: StoreFixture): boolean {
  return merchantTexts(f).some((t) => quoteIsIn(quote, t));
}
