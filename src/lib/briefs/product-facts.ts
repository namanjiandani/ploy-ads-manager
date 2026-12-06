// What the brief model knows about a product (spec §4.3 "Brief writing"):
// the product page copy, scraped once with Firecrawl into
// `products.page_copy`, plus image alt text from Shopify's
// `/products/<handle>.js`. If Firecrawl fails, the Shopify description
// (`body_html`) stands in and the model is told the copy is thin.
import "server-only";
import { scrapeProductPage } from "@/lib/firecrawl";
import type { Json, Tables } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type ProductRow = Pick<
  Tables<"products">,
  "id" | "handle" | "title" | "product_type" | "tags" | "price" | "compare_at_price" | "images" | "page_copy"
>;

/** `products.page_copy`. `source: 'shopify'` means Firecrawl failed; the next brief run tries it again. */
export type PageCopy = {
  description: string;
  benefits: string[];
  image_alts: string[];
  source: "firecrawl" | "shopify";
  fetched_at: string;
};

export type ProductFacts = {
  copy: PageCopy;
  /** True when Firecrawl failed and the copy is Shopify's description only. */
  thin: boolean;
  /** The packshot of the first available variant, else the first packshot (spec §4.4). */
  referenceImageUrl: string | null;
};

type ShopifyProductJs = {
  description?: string;
  variants?: { available?: boolean; featured_image?: { src?: string } | null }[];
  media?: { alt?: string | null; media_type?: string }[];
};

export async function loadProductFacts(
  supabase: Supabase,
  storeUrl: string,
  product: ProductRow,
): Promise<ProductFacts> {
  const stored = asPageCopy(product.page_copy);
  const js = await fetchProductJs(storeUrl, product.handle);
  const referenceImageUrl = pickReference(product.images, js);

  if (stored?.source === "firecrawl") return { copy: stored, thin: false, referenceImageUrl };

  const alts = [...new Set((js?.media ?? []).map((m) => m.alt?.trim()).filter((a): a is string => !!a))].slice(0, 12);
  const scraped = await scrapeProductPage(`${storeUrl}/products/${encodeURIComponent(product.handle)}`);
  const copy: PageCopy = scraped.ok
    ? { ...scraped.page, image_alts: alts, source: "firecrawl", fetched_at: new Date().toISOString() }
    : {
        description: htmlToText(js?.description ?? "").slice(0, 1500),
        benefits: [],
        image_alts: alts.length ? alts : (stored?.image_alts ?? []),
        source: "shopify",
        fetched_at: new Date().toISOString(),
      };
  if (!scraped.ok) console.warn(`[briefs] product page scrape failed for ${product.handle}: ${scraped.reason}`);

  const { error } = await supabase
    .from("products")
    .update({ page_copy: copy as unknown as Json })
    .eq("id", product.id);
  if (error) console.error("[briefs] page_copy save failed", error);

  return { copy, thin: !scraped.ok, referenceImageUrl };
}

async function fetchProductJs(storeUrl: string, handle: string): Promise<ShopifyProductJs | null> {
  try {
    const res = await fetch(`${storeUrl}/products/${encodeURIComponent(handle)}.js`, {
      signal: AbortSignal.timeout(5_000),
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as ShopifyProductJs;
  } catch {
    return null;
  }
}

function pickReference(images: Json, js: ShopifyProductJs | null): string | null {
  const list = (Array.isArray(images) ? images : []) as { url?: string; kind?: string }[];
  const packshots = list.filter((i) => i?.kind === "packshot" && i.url);
  // Match the first available variant's image to our stored packshots by
  // file path (the .js URLs are protocol-relative and carry other params).
  const variantSrc = js?.variants?.find((v) => v.available)?.featured_image?.src;
  if (variantSrc) {
    const key = pathOf(variantSrc);
    const hit = packshots.find((p) => pathOf(p.url!) === key);
    if (hit) return hit.url!;
  }
  return packshots[0]?.url ?? list[0]?.url ?? null;
}

function pathOf(url: string): string {
  try {
    return new URL(url, "https://x").pathname;
  } catch {
    return url;
  }
}

function asPageCopy(v: Json | null): PageCopy | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.description !== "string") return null;
  return {
    description: o.description,
    benefits: Array.isArray(o.benefits) ? o.benefits.filter((b): b is string => typeof b === "string") : [],
    image_alts: Array.isArray(o.image_alts) ? o.image_alts.filter((b): b is string => typeof b === "string") : [],
    source: o.source === "firecrawl" ? "firecrawl" : "shopify",
    fetched_at: typeof o.fetched_at === "string" ? o.fetched_at : "",
  };
}

/** Shopify `body_html` to plain text: tags dropped, common entities decoded. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}
