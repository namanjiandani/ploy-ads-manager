// Shopify's public, keyless storefront endpoints [D1.3, S1]:
// - /meta.json: store name, description, currency
// - /products.json: the whole catalog, 250 per page, exact prices
import "server-only";
import { LIMITS } from "@/lib/limits";
import type { Json } from "@/lib/supabase/database.types";
import { normalizeDomain, type StoreAddress } from "./url";
import type { CatalogProduct, DetectResult } from "./types";

const PAGE_SIZE = 250; // Shopify's max for /products.json
const MAX_PAGES = 40; // 10,000 products: a guard, not a product limit
const PAGE_TIMEOUT_MS = 15_000;

/**
 * Is this address a Shopify store with products? Fetches /meta.json and
 * /products.json?limit=1 in parallel under one 5 s budget (spec §1.2).
 */
export async function detectShopify(address: StoreAddress): Promise<DetectResult> {
  const signal = AbortSignal.timeout(LIMITS.storeDetectTimeoutMs);
  const [meta, products] = await Promise.all([
    getJson(`${address.origin}/meta.json`, signal),
    getJson(`${address.origin}/products.json?limit=1`, signal),
  ]);

  // Neither request got an HTTP answer: DNS failure, refused, or timed out.
  if (meta.kind === "network" && products.kind === "network") {
    return { ok: false, reason: "unreachable" };
  }

  const metaJson = meta.kind === "json" && isObject(meta.body) ? meta.body : null;
  const productList =
    products.kind === "json" && isObject(products.body) && Array.isArray(products.body.products)
      ? (products.body.products as unknown[])
      : null;

  // meta.json alone is Shopify-specific enough when it names the
  // myshopify domain; products.json counts when its items look like Shopify
  // products (they have variants).
  const metaIsShopify = typeof metaJson?.myshopify_domain === "string";
  const productsAreShopify =
    productList !== null &&
    (productList.length === 0 ? metaIsShopify : isObject(productList[0]) && Array.isArray(productList[0].variants));

  if (!metaIsShopify && !productsAreShopify) return { ok: false, reason: "not_shopify" };

  // A Shopify store whose catalog is empty, password-protected or closed off.
  if (!productList || productList.length === 0) return { ok: false, reason: "empty_catalog" };

  // Follow redirects (loopycases.com -> www.loopycases.com) so later fetches
  // go straight to the store's real host.
  const finalHost = new URL(products.kind === "json" ? products.url : address.origin).hostname;
  return {
    ok: true,
    store: {
      platform: "shopify",
      origin: `https://${finalHost}`,
      domain: normalizeDomain(finalHost),
      name: str(metaJson?.name),
      description: str(metaJson?.description),
      currency: str(metaJson?.currency),
      meta: metaJson as Json | null,
    },
  };
}

/**
 * The full catalog from /products.json, paginated, mapped to `products` rows
 * (spec §3.2) without `brand_id`. Throws if a page can't be read.
 */
export async function fetchShopifyCatalog(domain: string): Promise<CatalogProduct[]> {
  const out: CatalogProduct[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await getJson(
      `https://${domain}/products.json?limit=${PAGE_SIZE}&page=${page}`,
      AbortSignal.timeout(PAGE_TIMEOUT_MS),
    );
    if (res.kind !== "json" || !isObject(res.body) || !Array.isArray(res.body.products)) {
      throw new Error(`Could not read page ${page} of ${domain}/products.json`);
    }
    const batch = res.body.products as ShopifyProduct[];
    out.push(...batch.map(toCatalogProduct));
    if (batch.length < PAGE_SIZE) break;
  }
  return out;
}

// --- mapping -------------------------------------------------------------

type ShopifyVariant = {
  id: number;
  price: string;
  compare_at_price: string | null;
  available?: boolean;
};
type ShopifyImage = { src: string; width: number; height: number; variant_ids?: number[] };
type ShopifyProduct = {
  id: number;
  handle: string;
  title: string;
  product_type?: string;
  tags?: string[] | string;
  published_at?: string | null;
  variants?: ShopifyVariant[];
  images?: ShopifyImage[];
};

function toCatalogProduct(p: ShopifyProduct): CatalogProduct {
  const variants = p.variants ?? [];
  // Price of the first available variant, else the first variant [spec §3.2].
  const v = variants.find((x) => x.available !== false) ?? variants[0];
  const price = v ? Number(v.price) : null;
  const compareAt = v?.compare_at_price != null ? Number(v.compare_at_price) : null;

  return {
    shopify_id: p.id,
    handle: p.handle,
    title: p.title,
    product_type: p.product_type || null,
    tags: Array.isArray(p.tags)
      ? p.tags
      : (p.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
    price,
    // Null unless it's really a sale price.
    compare_at_price: price !== null && compareAt !== null && compareAt > price ? compareAt : null,
    available: variants.some((x) => x.available !== false),
    images: (p.images ?? [])
      .filter((img) => !/\.gif($|\?)/i.test(new URL(img.src).pathname)) // GIFs dropped [S1]
      .map((img) => ({
        url: img.src,
        width: img.width,
        height: img.height,
        alt: null, // only /products/<handle>.js has alt text; read at brief time [D1.3]
        // A per-variant render is a packshot; the rest are lifestyle shots [S1].
        kind: img.variant_ids?.length ? "packshot" : "lifestyle",
        variant_ids: img.variant_ids ?? [],
      })),
    published_at: p.published_at ?? null,
  };
}

// --- fetch helpers -------------------------------------------------------

type JsonResult =
  | { kind: "json"; body: unknown; url: string }
  | { kind: "http"; status: number } // answered, but not with JSON
  | { kind: "network" }; // no answer: DNS, refused, TLS, timeout

async function getJson(url: string, signal: AbortSignal): Promise<JsonResult> {
  let res: Response;
  try {
    res = await fetch(url, { signal, headers: { accept: "application/json" }, cache: "no-store" });
  } catch {
    return { kind: "network" };
  }
  if (!res.ok) return { kind: "http", status: res.status };
  try {
    return { kind: "json", body: await res.json(), url: res.url || url };
  } catch {
    // HTML page at that path, or the body timed out mid-read.
    return signal.aborted ? { kind: "network" } : { kind: "http", status: res.status };
  }
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function str(x: unknown): string | null {
  return typeof x === "string" && x.trim() ? x.trim() : null;
}
