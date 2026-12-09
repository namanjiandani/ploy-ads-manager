// Track 5's experiment set: 8 products across the five fixture stores, 3
// briefs each (24 briefs), all `website` placement. The briefs are frozen
// briefs@3 drafts: attempt 1 of each write case in the brief bake-off run
// (evals/out/2026-12-08-briefs-a274487-claude-sonnet-5.5.jsonl), the same
// source as the image eval's own cases. Rules come from the case's run
// settings (`baseFor`), the kit from `kitFor`, the packshot from the
// product's public Shopify /products/<handle>.js (frozen 2026-12-09).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { baseFor, BRANDS, type BrandKey } from "../briefs/fixtures";
import { WRITE_CASES } from "../briefs/cases";
import { kitFor, type GenerateCase, type Kit } from "./cases";

const BRIEF_RUN = join(process.cwd(), "evals", "out", "2026-12-08-briefs-a274487-claude-sonnet-5.5.jsonl");

const cdn = (path: string) => `https://cdn.shopify.com/s/files/${path}`;

/** Write case → the product's packshot. */
const PRODUCTS: { writeCase: string; packshot: string }[] = [
  { writeCase: "write.loopy.sale", packshot: cdn("1/0199/7596/files/sand-dollar-checkered-2.jpg?v=1717636362") },
  { writeCase: "write.loopy.direction", packshot: cdn("1/0199/7596/files/java-2.jpg?v=1791308730") },
  { writeCase: "write.fishwife.normal", packshot: cdn("1/0445/5199/5560/files/Frame3072_2.png?v=1782307782") },
  { writeCase: "write.fishwife.trio-direction", packshot: cdn("1/0445/5199/5560/files/FishwifeBonIverandGreenTin0028.jpg?v=1750268389") },
  { writeCase: "write.dieux.avoid-rules", packshot: cdn("1/0291/1449/9165/files/instant-angel_25ml_gallery-variant.png?v=1789455375") },
  { writeCase: "write.dieux.kit", packshot: cdn("1/0291/1449/9165/files/star-powered-skin-gift-set_gallery-variant-20260922-385eebfa.png?v=1790097364") },
  { writeCase: "write.allbirds.colorway-direction", packshot: cdn("1/1104/4168/files/AB008UM_SHOE_LEFT_GLOBAL_MENS_WOOL_RUNNER-UP_MIZZLE_MEDIUM_LIGHT_GREY.png?v=1781886951") },
  // The direction picks the matte white Aiden, so its matte white photo (MW), not the first (black) one.
  { writeCase: "write.fellow.colorway", packshot: cdn("1/0057/6235/1219/files/AidenBrewer_MW_PDP_Image1.png?v=1773421041") },
];

type Draft = { angle: string; headline: string; cta: string; show_price: boolean; scene: string };

/** One product of the experiment, with its 3 frozen briefs. */
export type ArtProduct = {
  /** e.g. "loopy.sand-dollar-checkered" */
  id: string;
  brand: BrandKey;
  kit: Kit;
  product: { title: string; productType: string | null };
  packshot: string;
  rules: string[];
  priceLine: string | null;
  briefs: Draft[];
};

export function artProducts(): ArtProduct[] {
  const lines = readFileSync(BRIEF_RUN, "utf8").trim().split("\n").map((l) => JSON.parse(l) as { case: string; attempt: number; output: { drafts: Draft[] } });
  return PRODUCTS.map(({ writeCase, packshot }) => {
    const wc = WRITE_CASES.find((c) => c.id === writeCase);
    const run = lines.find((l) => l.case === writeCase && l.attempt === 1);
    if (!wc || !run) throw new Error(`no frozen briefs for ${writeCase}`);
    const { base, priceLine } = baseFor(wc.product, wc.run);
    const brand = writeCase.split(".")[1] as BrandKey;
    if (!(brand in BRANDS)) throw new Error(`unknown brand ${brand}`);
    return {
      id: wc.product,
      brand,
      kit: kitFor(brand),
      product: { title: base.product.title, productType: base.product.type },
      packshot,
      rules: base.rules,
      priceLine,
      briefs: run.output.drafts.slice(0, 3),
    };
  });
}

/** The 24 image cases (one per brief), optionally with each brief's plan. */
export function artCases(plans?: Map<string, import("@/lib/briefs/art-direction-rules").ArtDirectionPlan[]>): GenerateCase[] {
  return artProducts().flatMap((p) =>
    p.briefs.map((b, i) => ({
      id: `art.${p.id}.${b.angle}`,
      kind: "generate" as const,
      placement: "website" as const,
      brand: p.brand,
      product: p.product,
      packshot: p.packshot,
      brief: { headline: b.headline, cta: b.cta, scene: b.scene },
      priceText: b.show_price ? p.priceLine : null,
      rules: p.rules,
      note: `${b.angle} brief`,
      artDirection: plans?.get(p.id)?.[i] ?? null,
    })),
  );
}
