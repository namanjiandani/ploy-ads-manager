// Firecrawl v2 `/scrape`, called with plain fetch (no SDK: one endpoint, one
// request shape). Research uses it for the homepage only (spec §4.3 step 3).
import "server-only";
import { LIMITS } from "@/lib/limits";

const API = "https://api.firecrawl.dev/v2/scrape";

/** What the brand-voice extraction asks Firecrawl's LLM for (S1, R3). */
const HOMEPAGE_SCHEMA = {
  type: "object",
  properties: {
    valueProposition: { type: "string", description: "One sentence: why customers buy from this brand" },
    targetAudience: { type: "string" },
    voiceAndTone: { type: "string", description: "How the brand writes: adjectives plus an example phrase from the page" },
    taglines: { type: "array", items: { type: "string" } },
    proofPoints: { type: "array", items: { type: "string" }, description: "Reviews count, warranty, guarantees, awards" },
  },
};

export type FirecrawlBranding = {
  colors?: Record<string, string | undefined>;
  fonts?: { family?: string; role?: string }[];
  typography?: { fontFamilies?: Record<string, string | undefined> };
  images?: { logo?: string; ogImage?: string; favicon?: string };
  logo?: string;
  brandName?: string;
  personality?: Record<string, string | undefined>;
};

export type HomepageScrape = {
  url: string;
  markdown: string;
  branding: FirecrawlBranding | null;
  json: Record<string, unknown> | null;
  images: string[];
  metadata: Record<string, unknown>;
};

export type ScrapeResult = { ok: true; page: HomepageScrape } | { ok: false; reason: string };

/**
 * Scrape a homepage with `branding`, `json`, `images` and `markdown` (the
 * markdown is what voice sample lines are quoted from). Never throws: a
 * missing key, an HTTP error, a rate limit or the 30 s timeout all come back
 * as `ok: false`, and research carries on without it (spec §1.3).
 */
export async function scrapeHomepage(url: string): Promise<ScrapeResult> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return { ok: false, reason: "FIRECRAWL_API_KEY is not set" };

  let res: Response;
  try {
    res = await fetch(API, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        url,
        formats: [
          "markdown",
          "branding",
          "images",
          {
            type: "json",
            prompt: "Extract the brand's positioning: value proposition, audience, voice, taglines and proof points.",
            schema: HOMEPAGE_SCHEMA,
          },
        ],
        timeout: LIMITS.firecrawlTimeoutMs,
      }),
      signal: AbortSignal.timeout(LIMITS.firecrawlTimeoutMs),
      cache: "no-store",
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, reason: timedOut ? "timed out after 30 s" : `network error: ${String(error)}` };
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    return { ok: false, reason: `HTTP ${res.status}: ${body.slice(0, 200)}` };
  }

  let body: { success?: boolean; data?: Record<string, unknown>; error?: string };
  try {
    body = await res.json();
  } catch {
    return { ok: false, reason: "response was not JSON" };
  }
  const data = body.data;
  if (!body.success || !data) return { ok: false, reason: body.error ?? "no data in response" };

  return {
    ok: true,
    page: {
      url,
      markdown: typeof data.markdown === "string" ? data.markdown : "",
      branding: isObject(data.branding) ? (data.branding as FirecrawlBranding) : null,
      json: isObject(data.json) ? data.json : null,
      images: Array.isArray(data.images) ? data.images.filter((x): x is string => typeof x === "string") : [],
      metadata: isObject(data.metadata) ? data.metadata : {},
    },
  };
}

/** A picture of the page as a visitor sees it, for the research card (spec §1.3). Null on any failure. */
export async function scrapeScreenshot(url: string): Promise<string | null> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ url, formats: [{ type: "screenshot", fullPage: false }], timeout: LIMITS.firecrawlTimeoutMs }),
      signal: AbortSignal.timeout(LIMITS.firecrawlTimeoutMs),
      cache: "no-store",
    });
    const body = (await res.json()) as { data?: { screenshot?: unknown } };
    const shot = body.data?.screenshot;
    return res.ok && typeof shot === "string" && /^https:\/\//.test(shot) ? shot : null;
  } catch {
    return null;
  }
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** What brief writing asks Firecrawl's LLM for on a product page (spec §4.3). */
const PRODUCT_SCHEMA = {
  type: "object",
  properties: {
    description: { type: "string", description: "What the product is and does, in 2-4 sentences, from the page" },
    benefits: {
      type: "array",
      items: { type: "string" },
      description: "Up to 8 concrete benefits or features stated on the page (materials, fit, compatibility, care)",
    },
  },
};

export type ProductPageScrape = { description: string; benefits: string[] };

/**
 * Scrape a product page for brief writing: Firecrawl's `json` extraction of
 * the description and benefits. Never throws; brief writing falls back to
 * Shopify's own fields when this fails (spec §4.3).
 */
export async function scrapeProductPage(
  url: string,
): Promise<{ ok: true; page: ProductPageScrape } | { ok: false; reason: string }> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return { ok: false, reason: "FIRECRAWL_API_KEY is not set" };
  let res: Response;
  try {
    res = await fetch(API, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        url,
        onlyMainContent: true,
        formats: [
          {
            type: "json",
            prompt: "Extract the product's description and its concrete benefits and features as stated on the page.",
            schema: PRODUCT_SCHEMA,
          },
        ],
        timeout: LIMITS.firecrawlTimeoutMs,
      }),
      signal: AbortSignal.timeout(LIMITS.firecrawlTimeoutMs),
      cache: "no-store",
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, reason: timedOut ? "timed out after 30 s" : `network error: ${String(error)}` };
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    return { ok: false, reason: `HTTP ${res.status}: ${body.slice(0, 200)}` };
  }
  const body = (await res.json().catch(() => null)) as { success?: boolean; data?: { json?: unknown }; error?: string } | null;
  const json = body?.data?.json;
  if (!body?.success || !isObject(json)) return { ok: false, reason: body?.error ?? "no data in response" };
  const description = typeof json.description === "string" ? json.description.trim() : "";
  const benefits = Array.isArray(json.benefits)
    ? json.benefits.filter((b): b is string => typeof b === "string" && b.trim() !== "").map((b) => b.trim()).slice(0, 8)
    : [];
  if (!description && benefits.length === 0) return { ok: false, reason: "the page had no product copy" };
  return { ok: true, page: { description, benefits } };
}
