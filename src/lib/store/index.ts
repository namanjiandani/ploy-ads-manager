// The one interface to a store's facts [D1.3]. Callers use detectStore and
// fetchCatalog and never talk to Shopify directly, so a Firecrawl-only path
// for other platforms (#24) can be added here without touching them.
import "server-only";
import { detectShopify, fetchShopifyCatalog } from "./shopify";
import type { CatalogProduct, DetectResult } from "./types";
import { parseStoreUrl } from "./url";

export type { CatalogProduct, DetectedStore, DetectFailure, DetectResult } from "./types";
export { parseStoreUrl, normalizeDomain } from "./url";

/** Is `url` a store we support, with products? About 1 s; never over 5 s. */
export async function detectStore(url: string): Promise<DetectResult> {
  const address = parseStoreUrl(url);
  if (!address) return { ok: false, reason: "invalid_url" };
  return detectShopify(address);
}

/** Every product of a detected store, as `products` rows minus `brand_id`. */
export async function fetchCatalog(domain: string): Promise<CatalogProduct[]> {
  return fetchShopifyCatalog(domain);
}
