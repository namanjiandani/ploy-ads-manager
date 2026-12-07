"use server";

// The Products tab's catalog (spec §1.4a, §1.4b, R10 D9). Runs as the
// visitor, so RLS applies. Every product read pages (`loadAllProducts`).
import { loadAllProducts, packshotUrl } from "@/lib/products/catalog";
import type { CatalogProduct, CatalogData } from "@/lib/products/catalog-types";
import { isGiftCard } from "@/lib/products/suitability";
import { createClient } from "@/lib/supabase/server";

/**
 * The whole catalog in its light form (no gift cards), research's 3
 * suggestions and when the catalog was last read. The tab filters, orders
 * and pages it in the browser, so search and chip counts cover every
 * product.
 */
export async function loadCatalog(brandId: string): Promise<CatalogData | null> {
  const supabase = await createClient();
  const [{ data: brand }, products] = await Promise.all([
    supabase.from("brands").select("currency, catalog_synced_at, brand_kits(sources)").eq("id", brandId).maybeSingle(),
    loadAllProducts(supabase, brandId),
  ]);
  if (!brand || !products) return null;
  const sources = brand.brand_kits?.sources as { suggested_products?: { product_id: string; reason: string }[] | null } | null;
  return {
    currency: brand.currency,
    syncedAt: brand.catalog_synced_at,
    suggested: (sources?.suggested_products ?? []).map((s) => ({ productId: s.product_id, reason: s.reason })),
    products: products
      .filter((p) => !isGiftCard(p))
      .map(
        (p): CatalogProduct => ({
          id: p.id,
          title: p.title,
          productType: p.product_type,
          price: p.price,
          compareAtPrice: p.compare_at_price,
          available: p.available,
          image: packshotUrl(p.images),
          hasPhoto: Array.isArray(p.images) && p.images.length > 0,
          tags: p.tags,
          publishedAt: p.published_at,
        }),
      ),
  };
}
