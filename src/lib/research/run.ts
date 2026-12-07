// Research (spec §1.3, §4.3, §5.4). An async generator: each `yield` is a
// progress snapshot that the `researchStore` tool streams into the chat as a
// preliminary result, and each step is also written to
// `brands.research_step`, which the work panel follows over Realtime.
//
// Never throws: every failure ends in a final snapshot with `ok: false` and
// a plain-language reason, and the brand row says what happened.
import "server-only";
import { Output } from "ai";
import { generateTextWithFallback, TextCallError } from "@/lib/ai/text";
import type {
  KitAudience,
  KitColors,
  KitField,
  KitFonts,
  KitLogo,
  KitVoice,
  ProofPoint,
  Provenance,
  SetAsideItem,
  SuggestedProduct,
} from "@/lib/brand-kit";
import { scrapeHomepage, type FirecrawlBranding, type HomepageScrape } from "@/lib/firecrawl";
import { LIMITS } from "@/lib/limits";
import { fetchCatalog } from "@/lib/store";
import type { Json } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";
import {
  candidateLine,
  fallbackReason,
  rankCandidates,
  type CandidateProduct,
} from "./candidates";
import { absoluteHttps, findOgImage, measureCandidates } from "./logo";
import { quotableText, RESEARCH_INSTRUCTIONS, researchPrompt, ResearchOutput, type ResearchSources } from "./prompt";
import { normalizeForQuote, quoteIsIn } from "./quotes";
import { FIRECRAWL_SKIPPED, isResearchPending, isResearchStale, type ResearchStep, type StepState } from "./steps";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** What the tool yields. The last snapshot carries the spec §4.2 output. */
export type ResearchProgress = {
  status: "running" | "done" | "failed";
  /** One line per finished step, for the chat (spec §1.3). */
  lines: string[];
  steps: StepState[];
  ok?: boolean;
  reason?: string;
  productsCount?: number;
  kitFieldsMissing?: KitField[];
  suggestedProductIds?: string[];
  warnings?: string[];
};

const RESEARCH_TIMEOUT_MS = 140_000; // S3: Fable took ~50 s; leaves room for the fallback
const FALLBACK_TIMEOUT_MS = 60_000; // S3: Luna took ~6 s
const UPSERT_CHUNK = 200;

export async function* runResearch(supabase: Supabase, brandId: string): AsyncGenerator<ResearchProgress> {
  const lines: string[] = [];
  const steps: StepState[] = [];
  const warnings: string[] = [];
  let stepStart = Date.now();
  const finish = (step: StepState["step"], status: StepState["status"], line: string) => {
    steps.push({ step, status, ms: Date.now() - stepStart });
    lines.push(line);
    stepStart = Date.now();
  };
  const snapshot = (extra: Partial<ResearchProgress> = {}): ResearchProgress => ({
    status: "running",
    lines: [...lines],
    steps: [...steps],
    ...extra,
  });

  // --- claim ---------------------------------------------------------------
  const { data: brand } = await supabase
    .from("brands")
    .select("id, domain, store_url, currency, research_status, research_step, updated_at, brand_kits(*)")
    .eq("id", brandId)
    .maybeSingle();
  if (!brand) {
    yield snapshot({ status: "failed", ok: false, reason: "This brand doesn't exist in your workspace." });
    return;
  }
  if (!isResearchPending(brand)) {
    const reason =
      brand.research_status === "researching" && !isResearchStale(brand)
        ? "Research is already running for this brand. Its progress is in the panel on the right."
        : brand.research_status === "researching"
          ? "The last research run stopped. Ask the user to press Retry in the panel."
          : "Research already finished for this brand. Re-running it isn't supported yet.";
    yield snapshot({ status: "failed", ok: false, reason });
    return;
  }
  // Conditional update: a second request for the same brand claims nothing.
  const { data: claimed } = await supabase
    .from("brands")
    .update({ research_step: "catalog", research_error: null, research_warnings: [] })
    .eq("id", brandId)
    .eq("research_status", "researching")
    .eq("research_step", "detect")
    .select("id");
  if (!claimed?.length) {
    yield snapshot({ status: "failed", ok: false, reason: "Research is already running for this brand." });
    return;
  }
  const kit = brand.brand_kits;
  const existingSources = (isObject(kit?.sources) ? kit.sources : {}) as Record<string, Json | undefined>;
  const meta = isObject(existingSources.meta) ? existingSources.meta : null;
  finish("detect", "done", "Store found: Shopify");
  yield snapshot();

  // --- catalog -------------------------------------------------------------
  let productsCount = 0;
  let onSale = 0;
  try {
    const catalog = await fetchCatalog(brand.domain);
    productsCount = catalog.length;
    onSale = catalog.filter((p) => p.compare_at_price != null).length;
    for (let i = 0; i < catalog.length; i += UPSERT_CHUNK) {
      const rows = catalog.slice(i, i + UPSERT_CHUNK).map((p) => ({ ...p, brand_id: brandId }));
      const { error } = await supabase.from("products").upsert(rows, { onConflict: "brand_id,shopify_id" });
      if (error) throw new Error(`products upsert: ${error.message}`);
    }
  } catch (error) {
    console.error("[research] catalog failed", error);
    const reason = "We couldn't read the product catalog from Shopify.";
    finish("catalog", "failed", `Catalog: ${reason}`);
    await fail(supabase, brandId, reason);
    yield snapshot({ status: "failed", ok: false, reason, warnings });
    return;
  }
  finish("catalog", "done", `Catalog: ${productsCount} products${onSale ? `, ${onSale} on sale` : ""}`);
  await setStep(supabase, brandId, { research_step: "branding", catalog_synced_at: new Date().toISOString() });
  yield snapshot({ productsCount });

  // --- brand look: Firecrawl + logo candidates, in parallel ---------------
  const [scrape, ogFromHtml] = await Promise.all([scrapeHomepage(brand.store_url), findOgImage(brand.store_url)]);
  const page: HomepageScrape | null = scrape.ok ? scrape.page : null;
  const branding = page?.branding ?? null;
  if (!scrape.ok) {
    console.warn(`[research] firecrawl skipped for ${brand.domain}: ${scrape.reason}`);
    warnings.push(FIRECRAWL_SKIPPED);
  }
  const headerLogo = branding?.logo ?? branding?.images?.logo ?? null;
  const ogLogo = ogFromHtml ?? branding?.images?.ogImage ?? null;
  const logoCandidates = await measureCandidates(
    [
      ogLogo && { url: absoluteHttps(ogLogo, brand.store_url), source: "og" as const },
      headerLogo && { url: absoluteHttps(headerLogo, brand.store_url), source: "header" as const },
    ].filter((c): c is { url: string; source: "og" | "header" } => !!c && !!c.url),
  );
  const colors = page ? colorsFrom(branding) : null;
  const fonts = page ? fontsFrom(branding) : null;
  if (page) {
    const look = [
      colors && Object.values(colors).filter(Boolean).join(" "),
      fonts && [fonts.heading, fonts.body].filter(Boolean).join(" / "),
    ]
      .filter(Boolean)
      .join(" · ");
    finish("branding", "done", `Brand look: ${look || "read the site, found no clear colours or fonts"}`);
  } else {
    finish("branding", "skipped", "Brand look: skipped. We couldn't read the site's styling. You'll pick colours on the next screen.");
  }
  await setStep(supabase, brandId, { research_step: "inferring", research_warnings: warnings });
  yield snapshot({ productsCount, warnings: [...warnings] });

  // --- brand voice: the research model ------------------------------------
  const { data: productRows } = await supabase
    .from("products")
    .select("id, title, price, compare_at_price, tags, product_type, available, images, published_at")
    .eq("brand_id", brandId);
  const candidates = rankCandidates((productRows ?? []) as CandidateProduct[]);
  const byShortId = new Map(candidates.map((p, i) => [`P${i + 1}`, p]));

  const sources: ResearchSources = {
    storeName: kit?.name ?? branding?.brandName ?? null,
    metaDescription: str(meta?.description),
    homepageTitle: str(page?.metadata.title) ?? str(page?.metadata.ogTitle),
    homepageDescription: str(page?.metadata.description) ?? str(page?.metadata.ogDescription),
    homepageMarkdown: page?.markdown ? page.markdown.slice(0, 20_000) : null,
    scraperExtraction: page?.json ?? null,
    firecrawlSkipped: !page,
  };

  const now = new Date().toISOString();
  const scraped: KitPatch = {
    logo: logoCandidates.length ? { ...logoCandidates[0], candidates: logoCandidates } : null,
    colors,
    fonts,
  };
  if (!kit?.name && branding?.brandName) scraped.name = branding.brandName;

  let output: ResearchOutput;
  let researchModel: string;
  try {
    const call = await generateTextWithFallback<ResearchOutput>(
      "research",
      {
        instructions: RESEARCH_INSTRUCTIONS,
        prompt: researchPrompt(
          sources,
          [...byShortId].map(([id, p]) => ({ id, line: candidateLine(p, brand.currency) })),
        ),
        output: Output.object({ schema: ResearchOutput, name: "brand_kit" }),
      },
      { timeoutMs: RESEARCH_TIMEOUT_MS, fallbackTimeoutMs: FALLBACK_TIMEOUT_MS },
    );
    output = call.output;
    researchModel = call.model;
    console.info("[research] model attempts", JSON.stringify(call.attempts));
  } catch (error) {
    console.error("[research] brand voice failed", error instanceof TextCallError ? error.attempts : error);
    const reason = "We couldn't write your brand profile.";
    finish("inferring", "failed", `Brand voice: ${reason}`);
    // Keep what was scraped and empty the inferred fields, so "Fill it in
    // myself" starts from the scraped kit only (spec §1.3). User edits stay.
    const emptied: KitPatch = {
      one_liner: null,
      proof_points: [],
      audience: null,
      voice: null,
      imagery_style: null,
      default_cta: null,
      set_aside: [],
    };
    await saveKit(supabase, brandId, kit, { ...scraped, ...emptied }, {
      ...existingSources,
      firecrawl: page ? ({ branding: branding as Json, json: page.json as Json } as Json) : null,
      research_output: null,
      suggested_products: null,
      research_timings: steps as unknown as Json,
    }, now, page?.url ?? null);
    await fail(supabase, brandId, reason, warnings);
    yield snapshot({ status: "failed", ok: false, reason, productsCount, warnings: [...warnings] });
    return;
  }

  // Code drops every proof point and sample line whose quote isn't in the
  // merchant's own text (S3 method).
  const quotable = quotableText(sources).map((q) => ({ ...q, norm: normalizeForQuote(q.text) }));
  const sourceUrl = (quote: string) => {
    const hit = quotable.find((q) => quoteIsIn(quote, q.norm));
    if (!hit) return null;
    return hit.url === "meta" ? `${brand.store_url}/meta.json` : brand.store_url;
  };
  const proofPoints: ProofPoint[] = output.proof_points
    .map((p) => ({ ...p, source_url: sourceUrl(p.source_quote) }))
    .filter((p): p is ProofPoint => p.source_url !== null)
    .slice(0, LIMITS.proofPointsMax);
  const sampleLines = output.voice.sample_lines.filter((l) => sourceUrl(l) !== null);
  const dropped = output.proof_points.length - proofPoints.length + (output.voice.sample_lines.length - sampleLines.length);
  if (dropped) console.info(`[research] dropped ${dropped} unquoted proof points / sample lines`);

  const cta = output.default_cta.trim();
  const inferred: KitPatch = {
    one_liner: clip(output.one_liner.trim(), LIMITS.oneLinerMaxChars) || null,
    proof_points: proofPoints,
    audience: output.audience.summary ? (output.audience satisfies KitAudience) : null,
    voice: {
      adjectives: output.voice.adjectives,
      sample_lines: sampleLines,
      avoid: (isObject(kit?.voice) && Array.isArray(kit.voice.avoid) ? kit.voice.avoid : []) as string[],
    } satisfies KitVoice,
    imagery_style: output.imagery_style.trim() || null,
    default_cta:
      cta && cta.length <= LIMITS.ctaMaxChars && cta.split(/\s+/).length <= LIMITS.ctaMaxWords ? cta : null,
  };
  finish("inferring", "done", `Brand voice: ${inferred.one_liner ?? "written"}`);
  await setStep(supabase, brandId, { research_step: "suggesting" });
  yield snapshot({ productsCount, warnings: [...warnings] });

  // --- picking products ---------------------------------------------------
  const suggested: SuggestedProduct[] = [];
  for (const pick of output.suggested_products) {
    const p = byShortId.get(pick.id.trim().toUpperCase());
    if (p && !suggested.some((s) => s.product_id === p.id)) {
      suggested.push({ product_id: p.id, reason: pick.reason.trim() || fallbackReason(p, brand.currency) });
    }
  }
  for (const p of candidates) {
    if (suggested.length >= 3) break;
    if (!suggested.some((s) => s.product_id === p.id)) {
      suggested.push({ product_id: p.id, reason: fallbackReason(p, brand.currency) });
    }
  }
  const titles = suggested.map((s) => candidates.find((c) => c.id === s.product_id)?.title).filter(Boolean);
  finish(
    "suggesting",
    "done",
    titles.length ? `Picking products: ${titles.join(", ")}` : "Picking products: no available product with a clean photo",
  );

  // --- save ---------------------------------------------------------------
  const setAside: SetAsideItem[] = output.set_aside.filter((s) => s.text.trim());
  const saved = await saveKit(
    supabase,
    brandId,
    kit,
    { ...scraped, ...inferred, set_aside: setAside },
    {
      ...existingSources,
      firecrawl: page ? ({ branding: branding as Json, json: page.json as Json } as Json) : null,
      research_output: output as unknown as Json,
      suggested_products: suggested as unknown as Json,
      research_timings: steps as unknown as Json,
    },
    now,
    page?.url ?? null,
    researchModel,
  );
  if (!saved.ok) {
    const reason = "We couldn't save your brand profile.";
    await fail(supabase, brandId, reason, warnings);
    yield snapshot({ status: "failed", ok: false, reason, productsCount, warnings: [...warnings] });
    return;
  }
  await setStep(supabase, brandId, {
    research_step: "done",
    research_status: "needs_confirmation",
    research_error: null,
    research_warnings: warnings,
  });

  yield snapshot({
    status: "done",
    ok: true,
    productsCount,
    kitFieldsMissing: saved.missing,
    suggestedProductIds: suggested.map((s) => s.product_id),
    warnings: [...warnings],
  });
}

// --- saving ----------------------------------------------------------------

type KitPatch = {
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
};

const SCRAPED: KitField[] = ["name", "logo", "colors", "fonts", "proof_points"];
const INFERRED: KitField[] = ["one_liner", "audience", "voice", "imagery_style", "default_cta"];

/**
 * Write the kit with provenance per field. A field the user already edited
 * (provenance `user`) is never overwritten [D1.4].
 */
async function saveKit(
  supabase: Supabase,
  brandId: string,
  kit: { provenance: Json } | null,
  patch: KitPatch,
  sources: Json,
  at: string,
  homepageUrl: string | null,
  researchModel?: string,
): Promise<{ ok: boolean; missing: KitField[] }> {
  const old = (isObject(kit?.provenance) ? kit.provenance : {}) as Provenance;
  const provenance: Provenance = { ...old };
  const row: Record<string, unknown> = { sources };
  if (researchModel) row.research_model = researchModel;
  if (patch.set_aside) row.set_aside = patch.set_aside;
  const missing: KitField[] = [];

  for (const field of [...SCRAPED, ...INFERRED]) {
    if (!(field in patch)) {
      if (!old[field] || old[field]?.source === "missing") missing.push(field);
      continue;
    }
    if (old[field]?.source === "user") continue;
    const value = patch[field as keyof KitPatch];
    const empty = value == null || (Array.isArray(value) && value.length === 0) || isEmptyObject(value);
    row[field] = value ?? (field === "proof_points" ? [] : null);
    if (empty) {
      missing.push(field);
      provenance[field] = { source: "missing", at };
    } else {
      const source = SCRAPED.includes(field) ? "scraped" : "inferred";
      provenance[field] = { source, ...(homepageUrl && source === "scraped" ? { url: homepageUrl } : {}), at };
    }
  }
  row.provenance = provenance;

  const { error } = await supabase
    .from("brand_kits")
    .upsert({ brand_id: brandId, ...row } as never, { onConflict: "brand_id" });
  if (error) console.error("[research] kit save failed", error);
  return { ok: !error, missing };
}

async function setStep(
  supabase: Supabase,
  brandId: string,
  patch: {
    research_step?: ResearchStep;
    research_status?: "researching" | "needs_confirmation" | "research_failed";
    research_error?: string | null;
    research_warnings?: string[];
    /** R7 D6: the catalog step's full read of products.json. */
    catalog_synced_at?: string;
  },
) {
  const { error } = await supabase.from("brands").update(patch).eq("id", brandId);
  if (error) console.error("[research] brand update failed", error);
}

/** The step stays where it failed, so the checklist shows which one. */
async function fail(supabase: Supabase, brandId: string, reason: string, warnings: string[] = []) {
  await setStep(supabase, brandId, { research_status: "research_failed", research_error: reason, research_warnings: warnings });
}

// --- mapping ---------------------------------------------------------------

function colorsFrom(b: FirecrawlBranding | null): KitColors | null {
  const c = b?.colors ?? {};
  const hex = (x: unknown) => (typeof x === "string" && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(x) ? x.toUpperCase() : null);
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

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function isEmptyObject(x: unknown): boolean {
  return isObject(x) && Object.keys(x).length === 0;
}
