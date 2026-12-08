// Frozen brief fixtures (#226): five test stores' brand kits, standing
// notes, products (page copy, or the Shopify description when the page
// scrape failed) and some stored briefs, in fixture-data.json. Read once
// on 2026-12-08 with read-only selects; public store data only. The eval
// never touches the database or the network except the model calls.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { BriefBase, CurrentBrief } from "@/lib/briefs/draft";
import { priceText } from "@/lib/price";
import { allowedAngles, type Angle } from "@/lib/briefs/rules";

export type BrandKey = "loopy" | "fishwife" | "dieux" | "allbirds" | "fellow";

type BrandData = {
  storeUrl: string;
  currency: string | null;
  kit: BriefBase["brand"];
  /** Kit `voice.avoid`. */
  avoid: string[];
  /** The brand's active standing notes; a case opts in with `notes: true`. */
  notes: { avoid: string[]; rules: string[] };
};

type ProductData = {
  brand: BrandKey;
  title: string;
  type: string | null;
  tags: string[];
  price: number | null;
  compareAt: number | null;
  description: string;
  benefits: string[];
  imageAlts: string[];
  /** No Firecrawl page copy: Shopify's description (or nothing) stands in. */
  thin: boolean;
  /** Stored briefs for this product, one per angle (rewrite cases use them). */
  storedBriefs: CurrentBrief[];
};

const data = JSON.parse(readFileSync(join(process.cwd(), "evals", "briefs", "fixture-data.json"), "utf8")) as {
  brands: Record<BrandKey, BrandData>;
  products: Record<string, ProductData>;
};

export const BRANDS = data.brands;
export const PRODUCTS = data.products;

/** The run's settings a case can set (an artifact's or the chat's). */
export type RunSettings = {
  name?: string | null;
  goal?: string | null;
  /** The offer line as `offerLine` formats it: "text, code X, ends Y". */
  offer?: string | null;
  /** Use the brand's standing notes (avoid + rule). */
  notes?: boolean;
  /** Extra avoid terms and the run's own rules. */
  avoid?: string[];
  rules?: string[];
};

export function product(id: string): ProductData {
  const p = PRODUCTS[id];
  if (!p) throw new Error(`No fixture product ${id}`);
  return p;
}

/** What `loadBriefContext` + `loadProductFacts` would give the brief writer for this product and run. */
export function baseFor(productId: string, run: RunSettings = {}): { base: BriefBase; allowed: Angle[]; priceLine: string | null } {
  const p = product(productId);
  const b = BRANDS[p.brand];
  const priceLine = priceText(p.price, p.compareAt, b.currency);
  const avoid = [...new Set([...b.avoid, ...(run.notes ? b.notes.avoid : []), ...(run.avoid ?? [])].map((a) => a.trim()).filter(Boolean))];
  const rules = [...(run.notes ? b.notes.rules : []), ...(run.rules ?? [])];
  const base: BriefBase = {
    brand: b.kit,
    run: { name: run.name ?? null, goal: run.goal ?? null, offer: run.offer ?? null },
    product: {
      title: p.title,
      type: p.type,
      tags: p.tags,
      priceLine,
      description: p.description,
      benefits: p.benefits,
      imageAlts: p.imageAlts,
      thin: p.thin,
    },
    avoid,
    rules,
  };
  return { base, allowed: allowedAngles({ hasOffer: !!run.offer, hasProofPoints: b.kit.proofPoints.length > 0 }), priceLine };
}

/** A stored brief of the product by angle (the rewrite's current brief or a sibling). */
export function stored(productId: string, angle: Angle): CurrentBrief {
  const b = product(productId).storedBriefs.find((x) => x.angle === angle);
  if (!b) throw new Error(`${productId} has no stored ${angle} brief`);
  return b;
}
