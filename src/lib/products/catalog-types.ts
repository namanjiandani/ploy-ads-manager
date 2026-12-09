// The Products tab's catalog and each card's status (spec §1.4a).
// Types and pure functions only, safe in the browser.
import { isToReview, type BrandAd, type BrandRun } from "@/lib/brand-live/types";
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

/** Why a product can't start a run (R9 D3), or null. */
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

/** A product's runs and ads, summed up for its card. */
export type ProductActivity = {
  /** Any ad that isn't rejected. */
  hasAds: boolean;
  toReview: number;
  approved: number;
  /** Newest ad or run change, for "products with ads first". */
  lastActivity: string;
  /** What's running or waiting on the user, or null: "Writing briefs", "Briefs waiting", "3 drawing". */
  busy: string | null;
};

/**
 * Each product's status (spec §1.4a), from the live ads and runs: the
 * approved and to-review counts, plus what's in progress (a run writing
 * briefs, then briefs waiting, then ads drawing). Products with neither are
 * absent ("No ads yet").
 */
export function productActivity(ads: BrandAd[], runs: BrandRun[]): Map<string, ProductActivity> {
  const by = new Map<string, { ads: BrandAd[]; runs: BrandRun[] }>();
  const get = (id: string) => by.get(id) ?? by.set(id, { ads: [], runs: [] }).get(id)!;
  for (const a of ads) get(a.product_id).ads.push(a);
  for (const r of runs) get(r.product_id).runs.push(r);

  const out = new Map<string, ProductActivity>();
  for (const [productId, { ads: list, runs: rs }] of by) {
    const live = list.filter((a) => !a.rejected_at);
    const writing = rs.some((r) => r.status === "briefing");
    const waiting = rs.some((r) => r.status === "review");
    const drawing = live.filter((a) => a.status === "queued" || a.status === "generating").length;
    const approved = live.filter((a) => a.approved_version_id).length;
    const toReview = live.filter((a) => isToReview(a) && a.status !== "queued" && a.status !== "generating").length;
    if (!live.length && !writing && !waiting) continue;
    const busy = writing ? "Writing briefs" : waiting ? "Briefs waiting" : drawing ? `${drawing} drawing` : null;
    const times = [...list.map((a) => a.status_changed_at ?? a.created_at), ...rs.map((r) => r.created_at)];
    out.set(productId, {
      hasAds: live.length > 0,
      toReview,
      approved,
      lastActivity: times.reduce((m, t) => (t > m ? t : m), ""),
      busy,
    });
  }
  return out;
}

/** One line for lists (the pick-a-product sheet): what's in progress, else the counts. */
export function activityLine(a: ProductActivity): string {
  if (a.busy) return `${a.busy}…`;
  const counts = [a.approved && `${a.approved} approved`, a.toReview && `${a.toReview} to review`].filter(Boolean).join(" · ");
  return counts || "No ads yet";
}

/** Products with ads or runs first (newest activity first), then the rest in catalog order (spec §1.4a). */
export function orderProducts<T extends { id: string }>(products: T[], activity: Map<string, ProductActivity>): T[] {
  const active = products.filter((p) => activity.has(p.id));
  const rest = products.filter((p) => !activity.has(p.id));
  active.sort((a, b) => activity.get(b.id)!.lastActivity.localeCompare(activity.get(a.id)!.lastActivity));
  return [...active, ...rest];
}
