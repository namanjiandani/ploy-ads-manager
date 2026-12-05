// Fixed inputs, built only from S1's committed outputs in spikes/extraction/out/.
// Every model gets byte-identical inputs. `node inputs.mjs` writes them to
// out/inputs/ so they can be read alongside the results.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const S1 = path.join(here, "../extraction/out");
const read = (f) => JSON.parse(readFileSync(path.join(S1, f), "utf8"));

const home = read("firecrawl-home.json").data;
const pdp = read("firecrawl-product-leopard.json").data;
const meta = read("shopify-meta.json");
const spike2 = read("spike2-products.json");

// ---- Task 1: raw sources for brand research ---------------------------------
// The image URL lists are left out (text-only task, ~10 KB of URLs). Everything
// else Firecrawl returned for the homepage and the Leopard product page is in.
export const BRAND_SOURCES = [
  `## SOURCE 1: Shopify /meta.json (store description, merchant-written)\nname: ${meta.name}\ndescription: ${meta.description}`,
  `## SOURCE 2: Firecrawl homepage metadata (https://www.loopycases.com)\n${JSON.stringify(home.metadata, null, 1)}`,
  `## SOURCE 3: Firecrawl homepage "branding" format\n${JSON.stringify(home.branding, null, 1)}`,
  `## SOURCE 4: Firecrawl homepage "json" format (LLM extraction by Firecrawl, may be wrong)\n${JSON.stringify(home.json, null, 1)}`,
  `## SOURCE 5: Firecrawl homepage markdown\n${home.markdown}`,
  `## SOURCE 6: Firecrawl product page /products/leopard: metadata\n${JSON.stringify(pdp.metadata, null, 1)}`,
  `## SOURCE 7: Firecrawl product page /products/leopard: "product" format\n${JSON.stringify(pdp.product, null, 1)}`,
  `## SOURCE 8: Firecrawl product page /products/leopard: "json" format (LLM extraction by Firecrawl, may be wrong)\n${JSON.stringify(pdp.json, null, 1)}`,
].join("\n\n");

// ---- Task 2: a fixed brand kit (not any model's task-1 output) ---------------
// Written by hand from S1's spike2-products.json "brand" block and the
// /meta.json description, so briefs are tested independently of research.
export const BRAND_KIT = {
  name: "Loopy Cases",
  one_liner: "Phone cases with a comfy built-in finger loop that prevents drops and improves grip and reach.",
  proof_points: spike2.brand.proofPoints,
  trademarks: spike2.brand.trademarks,
  audience: {
    summary: "Phone users who drop their phone or want a secure one-handed grip, and people buying a fun, useful gift.",
    segments: ["people who keep dropping their phone", "busy multitaskers (parents, commuters)", "gift buyers"],
  },
  voice: {
    adjectives: ["playful", "friendly", "direct"],
    sample_lines: ["Tired of dropping your phone?", "Get in the Loop™ and StoptheDrop® today!"],
    avoid: ["unbreakable", "indestructible", "guaranteed never to drop", "claims not listed in proof_points"],
  },
  imagery_style: "Bright, clean lifestyle shots of hands holding the phone by the loop; simple studio backgrounds.",
  colors: { accent: spike2.brand.colors.accentMint, text: spike2.brand.colors.text, background: spike2.brand.colors.background },
  default_cta: "Shop now",
  offer: null,
};

export const PRODUCTS = spike2.products.map((p) => ({
  handle: p.handle,
  title: p.title,
  url: p.url,
  price: `$${p.price}`,
  compare_at_price: p.compareAtPrice ? `$${p.compareAtPrice}` : null,
  copy: p.copy ?? null,
}));

// ---- Copy limits for task 2 (stated in the prompt, checked by check.mjs) -----
export const LIMITS = {
  headlineChars: 40,
  ctaChars: 20,
  ctaWords: 4,
  sceneChars: 700,
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = path.join(here, "out/inputs");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "brand-sources.md"), BRAND_SOURCES);
  writeFileSync(path.join(dir, "brand-kit.json"), JSON.stringify(BRAND_KIT, null, 2));
  writeFileSync(path.join(dir, "products.json"), JSON.stringify(PRODUCTS, null, 2));
  console.log(`brand sources: ${BRAND_SOURCES.length} chars (~${Math.round(BRAND_SOURCES.length / 4)} tokens)`);
}
