// Spike S1 (a): what does Firecrawl (v2 scrape + branding format) give us?
// Usage: node spikes/extraction/firecrawl.mjs [storeUrl]
// Needs FIRECRAWL_API_KEY in .env.local (repo root, or the main checkout's
// root when running from a worktree).
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { HERE, STORE, save, getJson, probeImage } from "./lib.mjs";

for (const dir of [
  path.join(HERE, "../.."),
  path.dirname(execSync("git rev-parse --path-format=absolute --git-common-dir", { cwd: HERE }).toString().trim()),
]) {
  const f = path.join(dir, ".env.local");
  if (existsSync(f)) {
    process.loadEnvFile(f);
    break;
  }
}
const KEY = process.env.FIRECRAWL_API_KEY;
// Firecrawl v2 accepts keyless requests at a low rate limit; fine for a spike.
if (!KEY) console.warn("FIRECRAWL_API_KEY not set: running keyless (low rate limit)");

const API = "https://api.firecrawl.dev/v2";
const post = (endpoint, body) =>
  getJson(`${API}/${endpoint}`, {
    method: "POST",
    headers: { ...(KEY && { authorization: `Bearer ${KEY}` }), "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const timed = async (label, fn) => {
  const t = Date.now();
  const r = await fn();
  console.log(`${label}: ${((Date.now() - t) / 1000).toFixed(1)}s`);
  return r;
};

// The things the brief says research must produce that a brand format can't
// read off CSS: voice, value prop, audience. Ask the LLM extractor for them.
const brandSchema = {
  type: "object",
  properties: {
    brandName: { type: "string" },
    valueProposition: { type: "string", description: "One sentence: why customers buy from this brand" },
    targetAudience: { type: "string" },
    voiceAndTone: { type: "string", description: "How the brand writes: adjectives plus an example phrase from the page" },
    taglines: { type: "array", items: { type: "string" } },
    proofPoints: { type: "array", items: { type: "string" }, description: "Reviews count, warranty, guarantees, etc." },
    featuredProducts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          price: { type: "string" },
          url: { type: "string" },
          imageUrl: { type: "string" },
        },
      },
    },
  },
};

// 1. Homepage: branding + markdown + images + JSON extraction in one call.
const home = await timed("scrape homepage", () =>
  post("scrape", {
    url: STORE,
    formats: [
      "markdown",
      "branding",
      "images",
      { type: "json", prompt: "Extract the brand's positioning and the products featured on this page.", schema: brandSchema },
    ],
  }),
);
await save("firecrawl-home.json", home);

// 2. A product page: does Firecrawl's product format / images give us the
//    real product photos, prices and variants?
const productUrl = `${STORE}/products/leopard`;
const product = await timed("scrape product page", () =>
  post("scrape", {
    url: productUrl,
    formats: [
      "product",
      "images",
      {
        type: "json",
        prompt: "Extract this product's details and every product photo URL.",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            price: { type: "string" },
            compareAtPrice: { type: "string" },
            description: { type: "string" },
            benefits: { type: "array", items: { type: "string" } },
            imageUrls: { type: "array", items: { type: "string" } },
          },
        },
      },
    ],
  }),
);
await save("firecrawl-product-leopard.json", product);

// 3. Map: can Firecrawl enumerate product pages (the catalog) on its own?
// (Keyless tier rejects /map with a 401; record that instead of crashing.)
const map = await timed("map", () => post("map", { url: STORE, limit: 5000 })).catch((e) => ({ error: String(e) }));
const productLinks = (map.links ?? []).filter((l) => /\/products\/[^/?#]+$/.test(new URL(l.url ?? l).pathname));
await save("firecrawl-map.json", { error: map.error, totalLinks: map.links?.length, productLinks: productLinks.length, links: map.links });

// 4. Resolution of what Firecrawl hands back. Its image URLs are whatever
//    the page's <img>/srcset used, so check the actual pixels.
const b = home.data?.branding ?? {};
const toProbe = [
  ["branding.logo", b.logo],
  ["branding.images.logo", b.images?.logo],
  ["branding.images.ogImage", b.images?.ogImage],
  ...(product.data?.images ?? []).slice(0, 8).map((u) => ["product.images", u]),
  ...(product.data?.json?.imageUrls ?? []).slice(0, 4).map((u) => ["product.json.imageUrls", u]),
].filter(([, u]) => typeof u === "string" && u.startsWith("http"));
const probes = [];
for (const [source, url] of toProbe) {
  const p = await probeImage(url).catch((e) => ({ url, error: String(e) }));
  probes.push({ source, ...p });
}
await save("firecrawl-image-probes.json", probes);

console.log(
  JSON.stringify(
    {
      branding: b,
      json: home.data?.json,
      homeImages: home.data?.images?.length,
      productFormat: product.data?.product,
      productJson: product.data?.json,
      productImages: product.data?.images?.length,
      mapProductLinks: productLinks.length,
      probes: probes.map((p) => `${p.source} ${p.width}x${p.height} ${p.format} ${p.url?.slice(0, 90)}`),
      creditsUsed: [home, product, map].map((r) => r.creditsUsed ?? r.data?.metadata?.creditsUsed),
    },
    null,
    2,
  ),
);
