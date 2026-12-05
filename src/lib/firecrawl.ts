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

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}
