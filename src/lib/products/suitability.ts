// Which products make a usable ad (spec §1.4b "Unsuitable products", R9 D3).
// No server-only import: the picker uses these in the browser too.
import { LIMITS } from "@/lib/limits";

type ProductLike = {
  title?: string | null;
  product_type: string | null;
  tags: string[];
  available: boolean;
  images: unknown;
};

type Image = { width?: number | null; height?: number | null };

const GIFT_CARD = /gift.?card|e-?gift|gift.?certificate|gift.?voucher/i;

/** Gift cards are hidden from the picker: there is no product to show. */
export function isGiftCard(p: Pick<ProductLike, "product_type" | "tags">): boolean {
  return GIFT_CARD.test(p.product_type ?? "") || p.tags.some((t) => GIFT_CARD.test(t));
}

function images(p: Pick<ProductLike, "images">): Image[] {
  return Array.isArray(p.images) ? (p.images as Image[]) : [];
}

/**
 * Longest side of the largest image, or null when the store gave no sizes
 * (then we don't warn).
 */
export function largestImagePx(p: Pick<ProductLike, "images">): number | null {
  const sides = images(p)
    .map((img) => Math.max(img.width ?? 0, img.height ?? 0))
    .filter((n) => n > 0);
  return sides.length ? Math.max(...sides) : null;
}

/** Pickable, with a "Small photo" warning. */
export function isSmallPhoto(p: Pick<ProductLike, "images">): boolean {
  const px = largestImagePx(p);
  return px !== null && px < LIMITS.smallPhotoPx;
}

/**
 * Why a product can't be picked, or null if it can. Gift cards return
 * "hidden": callers leave them out of lists entirely.
 */
export function unpickableReason(p: ProductLike): "hidden" | "Sold out" | "No photo" | null {
  if (isGiftCard(p)) return "hidden";
  if (!p.available) return "Sold out";
  if (images(p).length === 0) return "No photo";
  return null;
}
