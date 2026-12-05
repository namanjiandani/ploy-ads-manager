import type { Json, TablesInsert } from "@/lib/supabase/database.types";

/** What detection learned about a supported store. */
export type DetectedStore = {
  platform: "shopify";
  /** https origin after redirects, e.g. "https://www.loopycases.com" */
  origin: string;
  /** Normalized host after redirects: `brands.domain` */
  domain: string;
  name: string | null;
  description: string | null;
  currency: string | null;
  /** The raw /meta.json, kept in `brand_kits.sources` for research */
  meta: Json | null;
};

export type DetectFailure = "invalid_url" | "unreachable" | "not_shopify" | "empty_catalog";

export type DetectResult =
  | { ok: true; store: DetectedStore }
  | { ok: false; reason: DetectFailure };

/** A `products` row as the catalog fetch produces it; research adds `brand_id`. */
export type CatalogProduct = Omit<TablesInsert<"products">, "brand_id" | "owner_id" | "id" | "created_at" | "updated_at" | "page_copy">;
