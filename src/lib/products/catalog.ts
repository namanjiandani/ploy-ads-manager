// A brand's catalog as the Products tab shows it (spec §1.4a). Every read
// pages by 1000 (R9 D9).
import "server-only";
import { isBestseller, isNewProduct } from "@/lib/products/labels";
import { isSmallPhoto } from "@/lib/products/suitability";
import type { SetupProduct } from "@/lib/setup/types";
import type { Json, Tables } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export const PRODUCT_COLUMNS = "id, title, product_type, price, compare_at_price, available, images, tags, published_at" as const;
export type ProductRow = Pick<
  Tables<"products">,
  "id" | "title" | "product_type" | "price" | "compare_at_price" | "available" | "images" | "tags" | "published_at"
>;

export async function loadAllProducts(supabase: Supabase, brandId: string): Promise<ProductRow[] | null> {
  const out: ProductRow[] = [];
  // PostgREST returns at most 1000 rows per request.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("products")
      .select(PRODUCT_COLUMNS)
      .eq("brand_id", brandId)
      .order("title")
      .range(from, from + 999);
    if (error) {
      console.error("[catalog] products load failed", error);
      return null;
    }
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

export function toSetupProduct(p: ProductRow): SetupProduct {
  return {
    id: p.id,
    title: p.title,
    productType: p.product_type,
    price: p.price,
    compareAtPrice: p.compare_at_price,
    available: p.available,
    image: packshotUrl(p.images),
    smallPhoto: isSmallPhoto(p),
    tags: p.tags,
    bestseller: isBestseller(p),
    isNew: isNewProduct(p, Date.now()),
  };
}

export function packshotUrl(images: Json): string | null {
  if (!Array.isArray(images)) return null;
  const list = images as { url?: string; kind?: string }[];
  return (list.find((i) => i?.kind === "packshot") ?? list[0])?.url ?? null;
}
