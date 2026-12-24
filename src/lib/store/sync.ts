// Writing a store's catalog into `products` (spec §3.2). Used by research's
// catalog step and by the Products tab's re-read (spec §1.4a, R7 D6).
// Shopify only: no Firecrawl, no model.
import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { fetchCatalog, type CatalogProduct } from "./index";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const UPSERT_CHUNK = 200;

/** Upsert on (brand_id, shopify_id), in chunks. Throws if a chunk fails. */
export async function upsertCatalog(supabase: Supabase, brandId: string, catalog: CatalogProduct[]): Promise<void> {
  for (let i = 0; i < catalog.length; i += UPSERT_CHUNK) {
    const rows = catalog.slice(i, i + UPSERT_CHUNK).map((p) => ({ ...p, brand_id: brandId }));
    const { error } = await supabase.from("products").upsert(rows, { onConflict: "brand_id,shopify_id" });
    if (error) throw new Error(`products upsert: ${error.message}`);
  }
}

/** After this long, opening the Products tab re-reads the catalog (spec §1.4a). */
export const CATALOG_STALE_MS = 24 * 60 * 60 * 1000;

/**
 * Re-read the whole catalog and save it, then stamp `catalog_synced_at`.
 * A product the store no longer lists is marked unavailable, not deleted:
 * old runs and ads still point at it. Throws if the read or a write fails;
 * the old rows stay as they were.
 */
export async function syncCatalog(supabase: Supabase, brandId: string, domain: string): Promise<string> {
  const catalog = await fetchCatalog(domain);
  await upsertCatalog(supabase, brandId, catalog);

  const listed = new Set(catalog.map((p) => p.shopify_id));
  const rows: { id: string; shopify_id: number; available: boolean }[] = [];
  // PostgREST returns at most 1000 rows per request.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("products")
      .select("id, shopify_id, available")
      .eq("brand_id", brandId)
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(`products read: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) break;
  }
  const gone = rows.filter((r) => r.available && !listed.has(r.shopify_id)).map((r) => r.id);
  for (let i = 0; i < gone.length; i += UPSERT_CHUNK) {
    const { error: e } = await supabase.from("products").update({ available: false }).in("id", gone.slice(i, i + UPSERT_CHUNK));
    if (e) throw new Error(`products update: ${e.message}`);
  }

  const now = new Date().toISOString();
  const { error: stamp } = await supabase.from("brands").update({ catalog_synced_at: now }).eq("id", brandId);
  if (stamp) throw new Error(`brands update: ${stamp.message}`);
  return now;
}

/** `failed` keeps the old rows. */
export type CatalogCheck = { status: "fresh" | "synced" | "failed" };

/**
 * The Products tab's catalog check (spec §1.4a, R7 D6): re-read the catalog
 * if the last read is over 24 h old. Null if the brand isn't the visitor's.
 */
export async function syncCatalogIfStale(supabase: Supabase, brandId: string): Promise<CatalogCheck | null> {
  const { data: brand } = await supabase.from("brands").select("domain, catalog_synced_at").eq("id", brandId).maybeSingle();
  if (!brand) return null;
  const last = brand.catalog_synced_at;
  if (last && Date.now() - Date.parse(last) < CATALOG_STALE_MS) return { status: "fresh" };
  try {
    await syncCatalog(supabase, brandId, brand.domain);
    return { status: "synced" };
  } catch (error) {
    console.error("[catalog] re-read failed", error);
    return { status: "failed" };
  }
}
