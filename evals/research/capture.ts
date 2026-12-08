// Freeze the research eval's inputs (#85). Run once per store, by hand:
//   node --env-file-if-exists=.env.local --import ./evals/register.mjs --import tsx evals/research/capture.ts [domain ... | stores | k2 | probes]
//
// For each store: the stored kit's Firecrawl `branding` and `json` and the
// Shopify `meta` (brand_kits.sources), the product rows, then the homepage
// markdown and metadata from the app's own `scrapeHomepage` (the stored kit
// doesn't keep the markdown), the og:image from `findOgImage`, and each logo
// candidate's size and blank check from `probeLogo`. Also the K2 rows: stored
// `products.page_copy`, the Shopify description from `/products/<handle>.js`
// and the product page's markdown (one Firecrawl scrape each).
//
// Supabase is read with GETs only. Eval runs read the files this writes and
// never scrape or touch the database.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { scrapeHomepage } from "@/lib/firecrawl";
import { absoluteHttps, findOgImage, probeLogo } from "@/lib/research/logo";
import type { StoreFixture, K2Row } from "./fixtures";

/** The brand row each fixture is read from: the newest Fable kit per store on 2026-12-08. */
const STORES: Record<string, string> = {
  "loopycases.com": "87511aa3-99da-49fa-b049-3ed54cacd57f",
  "eatfishwife.com": "7af557ab-f760-47d7-a7be-ce84ea82aa6f",
  "dieuxskin.com": "9d362b77-150a-4a87-ad62-5892d81b93e4",
  "allbirds.com": "a78b278b-f868-4002-a31a-057c4990f926",
  "fellowproducts.com": "562fc819-f906-487d-843d-3bb74aa4f32c",
};
const K2_ROWS = 12;
const DIR = join(import.meta.dirname, "fixtures");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are needed (read-only GETs).");

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key!, authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`GET ${path}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

type KitRow = { sources: { meta?: Record<string, unknown>; firecrawl?: { branding?: unknown; json?: unknown } }; brands: { domain: string; store_url: string; currency: string | null } };

async function captureStore(domain: string, brandId: string) {
  const [kit] = await get<KitRow[]>(`brand_kits?brand_id=eq.${brandId}&select=sources,brands(domain,store_url,currency)`);
  if (!kit) throw new Error(`no kit for ${domain}`);
  const products = await get<StoreFixture["products"]>(
    `products?brand_id=eq.${brandId}&select=id,title,price,compare_at_price,tags,product_type,available,images,published_at&order=id`,
  );
  const storeUrl = kit.brands.store_url;
  const [scrape, ogFromHtml] = await Promise.all([scrapeHomepage(storeUrl), findOgImage(storeUrl)]);
  if (!scrape.ok) throw new Error(`scrape failed for ${domain}: ${scrape.reason}`);
  const m = scrape.page.metadata;
  const s = (x: unknown) => (typeof x === "string" ? x : null);
  const branding = (kit.sources.firecrawl?.branding ?? null) as StoreFixture["branding"];

  // Every logo candidate readBrandLook could name, measured now.
  const candidateUrls = [ogFromHtml, branding?.images?.ogImage, branding?.logo, branding?.images?.logo]
    .map((u) => (u ? absoluteHttps(u, storeUrl) : null))
    .filter((u): u is string => !!u);
  const probes: StoreFixture["probes"] = {};
  for (const u of new Set(candidateUrls)) probes[u] = await probeLogo(u);

  const fixture: StoreFixture = {
    domain,
    storeUrl,
    currency: kit.brands.currency,
    capturedAt: new Date().toISOString(),
    brandId,
    meta: kit.sources.meta ?? null,
    branding,
    json: (kit.sources.firecrawl?.json ?? null) as Record<string, unknown> | null,
    homepage: {
      url: scrape.page.url,
      markdown: scrape.page.markdown,
      metadata: { title: s(m.title), description: s(m.description), ogTitle: s(m.ogTitle), ogDescription: s(m.ogDescription) },
    },
    ogFromHtml,
    probes,
    // Ranking reads only `kind` from images, so the URLs are left out.
    products: products.map((p) => ({
      ...p,
      images: (Array.isArray(p.images) ? p.images : []).slice(0, 3).map((i) => ({ kind: (i as { kind?: string })?.kind ?? null })),
    })),
  };
  writeFileSync(join(DIR, `${domain}.json`), JSON.stringify(fixture, null, 1) + "\n");
  console.log(`${domain}: ${products.length} products, markdown ${scrape.page.markdown.length} chars, og ${ogFromHtml ? "yes" : "no"}`);
}

async function captureK2() {
  type Row = { id: string; handle: string; title: string; page_copy: { description?: string; benefits?: string[]; source?: string }; brands: { domain: string; store_url: string } };
  const rows = await get<Row[]>(
    `products?page_copy=not.is.null&select=id,handle,title,page_copy,brands(domain,store_url)&order=updated_at.desc&limit=200`,
  );
  // Firecrawl copy with benefits, one product per handle, spread over stores.
  const seen = new Set<string>();
  const perStore = new Map<string, number>();
  const picked: K2Row[] = [];
  for (const r of rows) {
    if (picked.length >= K2_ROWS) break;
    if (r.page_copy?.source !== "firecrawl" || !r.page_copy.benefits?.length) continue;
    const k = `${r.brands.domain}/${r.handle}`;
    if (seen.has(k) || (perStore.get(r.brands.domain) ?? 0) >= 3) continue;
    seen.add(k);
    perStore.set(r.brands.domain, (perStore.get(r.brands.domain) ?? 0) + 1);
    let shopifyDescription: string | null = null;
    try {
      const res = await fetch(`${r.brands.store_url}/products/${encodeURIComponent(r.handle)}.js`, { headers: { accept: "application/json" } });
      if (res.ok) shopifyDescription = String(((await res.json()) as { description?: string }).description ?? "");
    } catch {}
    const pageUrl = `${r.brands.store_url}/products/${encodeURIComponent(r.handle)}`;
    picked.push({
      domain: r.brands.domain,
      handle: r.handle,
      title: r.title,
      description: r.page_copy.description ?? "",
      benefits: r.page_copy.benefits,
      shopifyDescription,
      pageMarkdown: await productMarkdown(pageUrl),
    });
  }
  writeFileSync(join(DIR, "k2-products.json"), JSON.stringify(picked, null, 1) + "\n");
  console.log(`k2: ${picked.length} rows from ${perStore.size} stores`);
}

/**
 * The product page's main-content markdown: the same view (onlyMainContent)
 * Firecrawl's extraction read when it wrote page_copy. The app never stores
 * it, so K2 captures it once to check the benefits against.
 */
async function productMarkdown(pageUrl: string): Promise<string | null> {
  const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ url: pageUrl, onlyMainContent: true, formats: ["markdown"], timeout: 30_000 }),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { data?: { markdown?: string } };
  return body.data?.markdown ?? null;
}

/** `capture.ts probes`: measure the stored fixtures' logo candidates again, changing nothing else. */
function reprobe() {
  return Promise.all(
    Object.keys(STORES).map(async (domain) => {
      const file = join(DIR, `${domain}.json`);
      const f = JSON.parse(readFileSync(file, "utf8")) as StoreFixture;
      for (const u of Object.keys(f.probes)) f.probes[u] = await probeLogo(u);
      writeFileSync(file, JSON.stringify(f, null, 1) + "\n");
      console.log(`${domain}: ${JSON.stringify(f.probes)}`);
    }),
  );
}

async function main() {
  mkdirSync(DIR, { recursive: true });
  const only = process.argv.slice(2);
  if (only.includes("probes")) return reprobe();
  for (const [domain, id] of Object.entries(STORES)) {
    if (only.length && !only.includes(domain) && !only.includes("stores")) continue;
    await captureStore(domain, id);
  }
  if (!only.length || only.includes("k2")) await captureK2();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
