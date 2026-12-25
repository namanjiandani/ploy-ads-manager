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

/** The campaign's settings a case can set. */
export type CampaignSettings = {
  name?: string | null;
  about?: string | null;
  goal?: string | null;
  /** The offer line as `offerLine` formats it: "text, code X, ends Y". */
  offer?: string | null;
  /** Use the brand's standing notes (avoid + rule). */
  notes?: boolean;
  /** Extra avoid terms and the campaign's own rules. */
  avoid?: string[];
  rules?: string[];
};

export function product(id: string): ProductData {
  const p = PRODUCTS[id];
  if (!p) throw new Error(`No fixture product ${id}`);
  return p;
}

/** What `loadCampaignContext` + `loadProductFacts` would give the brief writer for this product and campaign. */
export function baseFor(productId: string, campaign: CampaignSettings = {}): { base: BriefBase; allowed: Angle[]; priceLine: string | null } {
  const p = product(productId);
  const b = BRANDS[p.brand];
  const priceLine = priceText(p.price, p.compareAt, b.currency);
  const avoid = [...new Set([...b.avoid, ...(campaign.notes ? b.notes.avoid : []), ...(campaign.avoid ?? [])].map((a) => a.trim()).filter(Boolean))];
  const rules = [...(campaign.notes ? b.notes.rules : []), ...(campaign.rules ?? [])];
  const base: BriefBase = {
    brand: b.kit,
    campaign: { name: campaign.name ?? null, about: campaign.about ?? null, goal: campaign.goal ?? null, offer: campaign.offer ?? null },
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
  return { base, allowed: allowedAngles({ hasOffer: !!campaign.offer, hasProofPoints: b.kit.proofPoints.length > 0 }), priceLine };
}

/** A stored brief of the product by angle (the rewrite's current brief or a sibling). */
export function stored(productId: string, angle: Angle): CurrentBrief {
  const b = product(productId).storedBriefs.find((x) => x.angle === angle);
  if (!b) throw new Error(`${productId} has no stored ${angle} brief`);
  return b;
}
