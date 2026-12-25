// The product picker's catalog (spec §1.4a).
// Types and pure functions only, safe in the browser.
import { isBestseller, isNewProduct } from "./labels";

export type CatalogProduct = {
  id: string;
  title: string;
  productType: string | null;
  price: number | null;
  compareAtPrice: number | null;
  available: boolean;
  image: string | null;
  hasPhoto: boolean;
  tags: string[];
  publishedAt: string | null;
};

export type CatalogData = {
  currency: string | null;
  syncedAt: string | null;
  /** Research's 3 picks (`brand_kits.sources.suggested_products`, R10 D9). */
  suggested: { productId: string; reason: string }[];
  /** Catalog order (title), gift cards left out. */
  products: CatalogProduct[];
};

/** Why a product can't get an ad (R9 D3), or null. */
export function unusableReason(p: Pick<CatalogProduct, "available" | "hasPhoto">): "Sold out" | "No photo" | null {
  if (!p.available) return "Sold out";
  if (!p.hasPhoto) return "No photo";
  return null;
}

export function onSale(p: Pick<CatalogProduct, "price" | "compareAtPrice">): boolean {
  return p.price !== null && p.compareAtPrice !== null && p.compareAtPrice > p.price;
}

/** One badge per card, in this order (spec §1.4a). */
export function productBadge(p: CatalogProduct, now: number): "Bestseller" | "New" | "On sale" | null {
  if (isBestseller(p)) return "Bestseller";
  if (isNewProduct({ tags: p.tags, published_at: p.publishedAt }, now)) return "New";
  if (onSale(p)) return "On sale";
  return null;
}
