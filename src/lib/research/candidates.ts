// Which products the research model may pick from (spec §4.3 step 4): up to
// 60, available, with a packshot, ranked in code: bestseller or new tags,
// then on sale, then newest.
import "server-only";
import { priceText } from "@/lib/price";
import { isGiftCard } from "@/lib/products/suitability";
import type { Tables } from "@/lib/supabase/database.types";

export type CandidateProduct = Pick<
  Tables<"products">,
  "id" | "title" | "price" | "compare_at_price" | "tags" | "product_type" | "available" | "images" | "published_at"
>;

export const MAX_CANDIDATES = 60;

const BESTSELLER = /best.?sell|top.?sell|popular|fan.?fav/i;
const NEW = /^new\b|new.?arrival|new.?release|just.?dropped/i;

export function hasPackshot(p: Pick<CandidateProduct, "images">): boolean {
  return Array.isArray(p.images) && p.images.some((img) => (img as { kind?: string })?.kind === "packshot");
}

export function rankCandidates(products: CandidateProduct[]): CandidateProduct[] {
  const score = (p: CandidateProduct) => {
    const tagged = p.tags.some((t) => BESTSELLER.test(t) || NEW.test(t)) ? 1 : 0;
    const onSale = p.compare_at_price !== null ? 1 : 0;
    return tagged * 2 + onSale;
  };
  return products
    .filter((p) => p.available && hasPackshot(p) && !isGiftCard(p))
    .sort(
      (a, b) =>
        score(b) - score(a) ||
        (b.published_at ? Date.parse(b.published_at) : 0) - (a.published_at ? Date.parse(a.published_at) : 0),
    )
    .slice(0, MAX_CANDIDATES);
}

/** "Leopard | $27.99 (was $39.99) | Phone Case | tags: leopard, sale" */
export function candidateLine(p: CandidateProduct, currency: string | null): string {
  const tags = p.tags.slice(0, 8).join(", ");
  return [p.title, priceText(p.price, p.compare_at_price, currency) ?? "no price", p.product_type ?? "", tags && `tags: ${tags}`]
    .filter(Boolean)
    .join(" | ");
}

/** A reason written in code, for when the model's pick is unusable. */
export function fallbackReason(p: CandidateProduct, currency: string | null): string {
  if (p.tags.some((t) => BESTSELLER.test(t))) return "Tagged as a bestseller";
  if (p.compare_at_price !== null) return `On sale: ${priceText(p.price, p.compare_at_price, currency)}`;
  if (p.tags.some((t) => NEW.test(t))) return "New arrival";
  return "One of the newest products in the store";
}
