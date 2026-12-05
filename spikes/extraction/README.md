# Spike S1: extraction on loopycases.com

Throwaway scripts (issue #1). They compare Firecrawl with Shopify's public
endpoints as sources for brand and product data. Findings are in
[docs/research/extraction.md](../../docs/research/extraction.md).

Requires Node 20 or later. There are no dependencies and nothing to install.

```bash
node spikes/extraction/shopify.mjs     # keyless, ~20 s
node spikes/extraction/firecrawl.mjs   # uses FIRECRAWL_API_KEY from .env.local if set
```

Both scripts take an optional store URL; the default is
`https://www.loopycases.com`. Without a key, `firecrawl.mjs` runs on
Firecrawl's keyless tier. `/scrape` works there, but `/map` returns 401.

| File | What it is |
|---|---|
| `lib.mjs` | Shared helpers: fetch, save, and a header parser that reads real image size (JPEG/PNG/GIF/WebP) |
| `shopify.mjs` | Fetches `/meta.json`, every page of `/products.json`, `/collections.json`, and homepage meta tags and theme CSS vars. Measures image sizes and checks CDN resizing |
| `firecrawl.mjs` | Calls v2 `/scrape` on the homepage (branding, markdown, images, json) and on one product page (product, images, json). Tries `/map`. Measures the image URLs it returns |

## out/

| File | Source |
|---|---|
| `shopify-meta.json`, `shopify-collections.json` | raw endpoint responses |
| `shopify-products-compact.json` | all 238 products, trimmed to the fields an ad generator needs |
| `shopify-products-raw-sample.json` | raw `/products.json` for the first 10 products. The full dump is about 10 MB, over the repo's 5 MB limit |
| `shopify-homepage-brand.json` | title, meta description, logos, theme CSS colour and font vars from the homepage HTML |
| `shopify-image-stats.json` | size distribution, formats, measured-vs-reported check, resize check |
| `firecrawl-home.json` | raw scrape of the homepage |
| `firecrawl-product-leopard.json` | raw scrape of `/products/leopard` |
| `firecrawl-map.json` | `/map` result: 463 URLs (run 2, with key) |
| `firecrawl-*-run1-keyless.json` | homepage and product scrapes from run 1 (keyless), kept to show run-to-run differences |
| `firecrawl-image-probes.json` | measured pixel sizes of the image URLs Firecrawl returned |
| `logo-og.png`, `logo-header-seasonal.png` | the two logos the site exposes |
| `spike2-products.json` | the 3 products picked for spike #2, with their best image URLs and brand basics |
