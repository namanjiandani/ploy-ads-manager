// Spike S1 (b): what can we get from a Shopify store's public, keyless endpoints?
// Usage: node spikes/extraction/shopify.mjs [storeUrl]
import { STORE, save, getJson, probeImage, stripHtml } from "./lib.mjs";

const t0 = Date.now();

// 1. Store meta: name, description, currency.
const meta = await getJson(`${STORE}/meta.json`);
await save("shopify-meta.json", meta);

// 2. Full catalog. products.json caps at 250 per page; walk pages until empty.
const products = [];
for (let page = 1; ; page++) {
  const { products: batch } = await getJson(`${STORE}/products.json?limit=250&page=${page}`);
  if (!batch.length) break;
  products.push(...batch);
}
// Full raw dump is ~10 MB (variants dominate), over the 5 MB repo limit, so
// commit a raw sample of 10 products; the compact file below covers all.
await save("shopify-products-raw-sample.json", { count: products.length, sample: products.slice(0, 10) });

const { collections } = await getJson(`${STORE}/collections.json?limit=250`);
await save("shopify-collections.json", collections);

// 3. Brand signals from the homepage HTML (no keys, plain fetch).
const html = await (await fetch(STORE)).text();
const metaTag = (prop) =>
  html.match(new RegExp(`<meta[^>]+(?:property|name)="${prop}"[^>]+content="([^"]*)"`, "i"))?.[1];
const cssVars = Object.fromEntries(
  [...html.matchAll(/--((?:color|heading|primary)[a-z-]*): *([^;}"]{1,60})/g)].map((m) => [m[1], m[2].trim()]),
);
const logoImg = html.match(/<img[^>]+src="([^"]*logo[^"]*)"/i)?.[1];
const fontFiles = [...new Set(html.match(/[^"'(]*\.woff2[^"')]*/g) ?? [])].filter((u) => u.includes("/cdn/shop/"));
const homepage = {
  title: html.match(/<title>([^<]*)/)?.[1]?.trim(),
  description: metaTag("description"),
  ogTitle: metaTag("og:title"),
  ogImage: metaTag("og:image:secure_url"),
  headerLogo: logoImg ? new URL(logoImg.replace(/&amp;/g, "&"), STORE).href : null,
  themeCssVars: cssVars,
  fontFiles,
};
await save("shopify-homepage-brand.json", homepage);

// 4. Image stats. Shopify reports each image's original width/height in JSON.
const images = products.flatMap((p) => p.images.map((i) => ({ handle: p.handle, ...i })));
const longSide = images.map((i) => Math.max(i.width, i.height)).sort((a, b) => a - b);
const pct = (q) => longSide[Math.floor(q * (longSide.length - 1))];
const stats = {
  products: products.length,
  productsWithNoImages: products.filter((p) => !p.images.length).length,
  images: images.length,
  imagesPerProduct: +(images.length / products.length).toFixed(1),
  longSidePx: { min: longSide[0], p10: pct(0.1), median: pct(0.5), p90: pct(0.9), max: longSide.at(-1) },
  under1024LongSide: longSide.filter((s) => s < 1024).length,
  fileExtensions: images.reduce((acc, i) => {
    const ext = new URL(i.src).pathname.split(".").pop().toLowerCase();
    acc[ext] = (acc[ext] ?? 0) + 1;
    return acc;
  }, {}),
  aspect: images.reduce((acc, i) => {
    const r = i.width / i.height;
    const k = r > 1.05 ? "landscape" : r < 0.95 ? "portrait" : "square";
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {}),
  // products.json image objects carry no alt field at all; only
  // variants[].featured_image does.
  imagesWithAltField: images.filter((i) => "alt" in i).length,
  variantFeaturedImagesWithAlt: products.flatMap((p) => p.variants).filter((v) => v.featured_image?.alt).length,
  productTypes: Object.entries(
    products.reduce((a, p) => ((a[p.product_type || "(none)"] = (a[p.product_type || "(none)"] ?? 0) + 1), a), {}),
  ).sort((a, b) => b[1] - a[1]),
};

// 5. Verify JSON-reported sizes against real bytes for a sample, and check what
//    the CDN serves for the raw src vs. a ?width= resized URL.
const sample = images.filter((_, i) => i % Math.ceil(images.length / 12) === 0).slice(0, 12);
const probes = [];
for (const img of sample) {
  const raw = await probeImage(img.src);
  const webp = await probeImage(img.src, { accept: "image/webp,image/*" });
  probes.push({ handle: img.handle, jsonSize: `${img.width}x${img.height}`, raw, acceptWebp: webp });
}
stats.probe = probes.map((p) => ({
  handle: p.handle,
  json: p.jsonSize,
  served: `${p.raw.width}x${p.raw.height} ${p.raw.format} ${(p.raw.bytes / 1024).toFixed(0)}KB`,
  servedWithAcceptWebp: `${p.acceptWebp.width}x${p.acceptWebp.height} ${p.acceptWebp.format} ${(p.acceptWebp.bytes / 1024).toFixed(0)}KB`,
  matches: p.jsonSize === `${p.raw.width}x${p.raw.height}`,
}));
// Does the CDN upscale if we ask for more? (It shouldn't.) Try width=1080/2048
// on a 720x960 image and on the largest original in the catalog.
const largest = [...images].sort((a, b) => b.width * b.height - a.width * a.height)[0];
stats.resizeCheck = [];
for (const img of [sample[0], largest]) {
  for (const w of [1080, 2048]) {
    const r = await probeImage(`${img.src}&width=${w}`);
    stats.resizeCheck.push({ handle: img.handle, original: `${img.width}x${img.height}`, asked: w, got: `${r.width}x${r.height}`, kb: Math.round(r.bytes / 1024) });
  }
}
await save("shopify-image-stats.json", stats);

// 6. Compact product list (what an ad generator would actually consume).
const compact = products.map((p) => {
  const prices = p.variants.map((v) => +v.price);
  const compare = p.variants.map((v) => +(v.compare_at_price ?? 0)).filter(Boolean);
  return {
    title: p.title,
    handle: p.handle,
    url: `${STORE}/products/${p.handle}`,
    type: p.product_type,
    tags: p.tags,
    priceMin: Math.min(...prices),
    priceMax: Math.max(...prices),
    compareAtMax: compare.length ? Math.max(...compare) : null,
    variants: p.variants.length,
    available: p.variants.some((v) => v.available),
    description: stripHtml(p.body_html).slice(0, 300),
    images: p.images.map((i) => ({ src: i.src, w: i.width, h: i.height, alt: i.alt })),
  };
});
await save("shopify-products-compact.json", compact);

console.log(JSON.stringify({ ...stats, probe: stats.probe }, null, 2));
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
