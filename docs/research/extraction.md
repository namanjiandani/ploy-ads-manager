# S1: Extraction on loopycases.com (Firecrawl vs Shopify public endpoints)

Issue #1. Run on 2026-12-04 against https://www.loopycases.com.
- Scripts: [spikes/extraction/](../../spikes/extraction/README.md)
- Raw outputs: `spikes/extraction/out/`
- Explainer (visual walkthrough with the extracted data):
  [How Extraction Works](https://claude.ai/artifact/9tsyNQawaNBx5Pbu65zXSs)
  (Claude artifact, 2026-12-05; needs claude.ai sign-in)

## TL;DR

- **Products come from Shopify endpoints.** `/products.json` returned all 238
  products in one keyless call, under a second. Each product has exact
  prices, compare-at (sale) prices, variants, availability, and every image
  with its original pixel size. Firecrawl only sees what one rendered page
  shows, and each page costs a scrape.
- **Brand comes from Firecrawl.** Its `branding` format renders the page.
  It returned the real accent colour (mint `#8FE8B3`) and the fonts (Exo 2 for
  headings, Roboto for body). Shopify's theme CSS variables point to a
  dark-green palette (`#166534`) the site doesn't visibly use. Firecrawl's
  `json` format with a schema also returns voice, value prop, audience and
  proof points. Neither Shopify endpoint returns those.
- **Images are small.** 6,064 of 6,507 catalog images are exactly 720×960 and 398 are 750×1000, all 3:4. 6,482 are under 1024px on the long side. The
  CDN won't upscale them (`&width=2048` returns 720×960). A 9:16 ad at
  1080×1920 has to place the product at native size, about two thirds of the
  frame width, or upscale it. A few lifestyle photos are high-res (up to
  4182×5576). Some homepage banners are too (3840×5771), and only Firecrawl
  found those.
- **Ask the user:** whether the logo, the value prop and the products are
  right. The site is mid-holiday campaign: the header logo wears a Santa hat,
  and the LLM's value prop came out as "supporting meaningful causes".
- **Firecrawl's LLM formats aren't stable between runs.** I ran Firecrawl
  twice: first keyless, then with our key. The `product` format returned all
  56 Leopard variants with sale prices the first time, and a single variant
  with no sale price the second. The value prop wording also changed.
  `branding` and `/map` were consistent. Don't rely on `product` or `json`
  for facts Shopify can give exactly.

## Field-by-field

Both columns are actual results. Firecrawl ran twice: run 1 keyless, run 2
with our key. Where the runs differ, the table says so. Run 1's raw output is
kept as `out/firecrawl-*-run1-keyless.json`.

| Field | Firecrawl (v2 `/scrape`) | Shopify public endpoints | Reliable source |
|---|---|---|---|
| **Logo** | `branding.logo` = header logo, 660×160 PNG, **seasonal (Santa hat)**. `branding.images.ogImage` = year-round logo, 1000×200 PNG | `og:image` meta tag = year-round logo, 1000×200 transparent PNG. Header `<img>` = seasonal logo | Prefer `og:image`, then show both to the user to confirm. ([out/logo-og.png](../../spikes/extraction/out/logo-og.png), [out/logo-header-seasonal.png](../../spikes/extraction/out/logo-header-seasonal.png)) |
| **Colors** | primary/accent/link `#8FE8B3` (mint), background `#FFFFFF`, text `#000000`; button = mint with text `#2C2B23`; confidence 0.86 | Theme CSS vars: primary `#166534`, accent `#15803D`, secondary `#374151`. These are theme defaults: mint `#8FE8B3` is what the badges, stars and buttons actually use (it appears 36 times in the homepage HTML) | **Firecrawl.** Add the logo's own colours: green `#39D52D` and charcoal `#3C4541`, each the most common opaque pixel in the og logo |
| **Fonts** | heading Exo2, body Roboto, sizes, full font stacks | `--heading-font: Exo2`, `--primary-font: Roboto`, plus the woff2 URLs on the Shopify CDN | Both agree. Firecrawl gives the fonts already structured; Shopify gives the font files |
| **Voice** | `personality.tone: "playful"` (too generic). The `json` extraction gave *"Friendly, supportive and community-focused"*, quoting a holiday-campaign line | Only the meta description, which is good raw material for voice: *"Tired of dropping your phone? Loopy® has a comfy finger loop…"* | Firecrawl `json`, given the meta description and product copy as context. Confirm with the user |
| **Value prop** | Run 1 `json.valueProposition`: *"Stylish phone cases that combine functionality and aesthetics while supporting meaningful causes"*. This is skewed by the Toys for Tots banner. Run 2: *"…combines style and functionality to ensure your phone stays safe and stylish."* Both runs miss the core idea (a finger loop that prevents drops) | `/meta.json` `description` states it plainly: finger loop, prevents drops, grip, reach, "StoptheDrop®" | Infer from the meta description plus Firecrawl's extraction, **then ask** |
| **Audience** | `personality.targetAudience: "shoppers"` (useless). `json.targetAudience`: *"Stylish individuals looking for functional phone protection…"* | none | Infer (LLM), then ask. Low confidence from either source |
| **Proof points** | `json.proofPoints`: 70,000+ 5-star reviews, Risk-Free 30 Day Trial, Lifetime Guarantee. The product page also listed: 8 Foot Drop Tested, MultiGrasp®, Interchangeable Loops | Meta description: "Trusted since 2012, 70,000+ five star reviews, risk-free returns, lifetime warranty" | Both. Strong ad copy material |
| **Product titles** | Homepage `json` returned 10 featured products. `/map` (run 2) listed 463 URLs. Its `/products/*` URLs cover exactly the same 238 handles as Shopify, each with page title and meta description. The `product` format returned the title, plus all 56 variants in run 1 but only 1 in run 2 | All 238 products, with `product_type`, tags, and 55 collections | **Shopify** |
| **Prices** | Run 1 `product` format: per-variant price and sale `originalPrice` with currency, e.g. Leopard $27.99, was $39.99. Matched Shopify. Run 2: $27.99 with **no sale price** (only the `json` format still had `compareAtPrice` $39.99) | `variants[].price` and `compare_at_price`. 109 of 238 products are on sale right now | **Shopify** (exact, whole catalog). Currency from `/meta.json` (USD) |
| **Availability** | Run 1 `product` format: 43/56 variants in stock (Leopard). Run 2: one "In stock" | `/products/<handle>.js`: 43/56 available. Matched. `/products.json` has `available` per variant | Shopify |
| **Description / benefits** | Product-page `json`: *"matte finish… Black with Gold Text Super Loop…"* plus 9 benefit bullets | `body_html` is **empty for 167 of 213 cases**. The copy lives in theme sections, not the product record | **Firecrawl** (or our own scrape of the page) when ads need product copy |
| **Image URLs** | Product page `images`: 36 URLs, mixed. 14 product photos plus UI badges, icons, and 6 GIFs. All at the `width=` the theme asked for (300–1800). `json.imageUrls` returned only 6 of 57 | `images[]`: all 57 for Leopard, with original `width`/`height` and `variant_ids` mapping each per-phone render to its variant. Average about 27 images per product: about 5 lifestyle shots plus one white-background render per phone model | **Shopify**. Alt text exists only in `/products/<handle>.js` `media[].alt` (e.g. "A woman holding a Leopard Loopy Case."). `/products.json` images have no `alt` field |
| **Actual image resolution** | Probed: whatever `width=` the page used, capped at the original. Product photos 720×960; homepage editorial banner 3840×5771 | JSON-reported sizes matched downloaded bytes in 12/12 samples. Long side: min 432, median 960, max 5576. Only 24 images exceed 1024px | Same files either way. The size limit is the merchant's uploads |
| **Speed / cost** | Homepage about 19 s, product page about 6 s, 5 credits each (1 base + 4 for `json`). `/map` 7.4 s. Keyless: `/scrape` works, `/map` returns 401. With a key: both work | About 1 s per endpoint, free, no key. Whole catalog in 1 request (250 per page) | |

### Image details that matter for generation

- **3:4 everywhere.** 6,484 of 6,507 images are portrait, nearly all 720×960 or 750×1000. A 9:16 frame
  (1080×1920) is taller, so a generator has to extend the scene or place the
  product on a designed background. The product itself never fills the frame
  natively.
- **No CDN upscaling.** On `cdn.shopify.com`, `&width=` only downsizes:
  720×960 asked for 1080 or 2048 returns 720×960. The 4182×5576 original
  asked for 2048 returns 2048×2731 (815 KB). Good for capping upload size.
- **22% are GIFs.** 1,424 of 6,507 images are animated `.gif`s (sparkle and
  shimmer cases). Every product also has JPGs. Filter GIFs out before
  sending images to a model. With `Accept: image/webp`, the CDN returns WebP
  even for a GIF source; I did not check whether that WebP is animated.
- **Two kinds of photo per product.** File names separate them reliably:
  - `hero-images-*`, `1N7A*`, `ajp-*`: lifestyle shots (hands, scenes), not
    tied to any variant.
  - `{series}-{size}-{Name}.jpg`: clean white-background renders, one per
    phone model, linked to variants.
  Packshots suit compositing; lifestyle shots suit "in use" ads.

## Recommendation: who does what

| Job | Source | Why |
|---|---|---|
| Detect store | `GET /meta.json`, then `/products.json?limit=1` | Free, about 1 s, tells us if it's Shopify. If not, fall back to Firecrawl `/map` to find product URLs, then scrape the products the user picks. That fallback inherits the run-to-run instability of the `product` format |
| Catalog (titles, prices, sale, variants, availability, images + sizes) | Shopify `/products.json` (paginate by `page`) | Complete, exact, free. Firecrawl would need 1 scrape per product |
| Image alt text, media order | Shopify `/products/<handle>.js` for the products the user picks | Only source of per-image alt. One request per chosen product |
| Logo | og:image first, header logo second. Show both and ask | The header logo is seasonal |
| Colors, fonts | Firecrawl `branding` (1 credit) | Renders the page, so it sees the colours actually used, not dead theme vars |
| Voice, value prop, audience, proof points | Firecrawl `json` with a schema (+4 credits), with meta description and product-page copy as input. Then **ask** | Unstructured inference. This run showed seasonal content skewing it |
| Product copy and benefits | Firecrawl scrape of the chosen product pages (`json` or `markdown`) | Shopify `body_html` is usually empty for this store |
| Extra high-res lifestyle imagery | Firecrawl homepage `images`, filtered by measured size | Banners up to 3840×5771 that the product feed doesn't have |

Scrape: catalog facts and images. Infer: voice, value prop, audience. Ask
the user to confirm the logo, value prop and audience, and to pick products.

This is about 1 Firecrawl call (homepage, about 6 credits) plus 1 per chosen
product (about 5 credits), plus free Shopify calls. Firecrawl `/map` isn't
needed when the store is on Shopify.

The app needs our Firecrawl key (now in `.env.local`). The keyless tier
blocks `/map` and is rate-limited, so it can't serve a deployed app.

## 3 products for spike #2 (image-gen bake-off)

Machine-readable, with brand basics:
[out/spike2-products.json](../../spikes/extraction/out/spike2-products.json).

| Product | Price | Why this one | Best packshot (720×960) | Best lifestyle |
|---|---|---|---|---|
| [Leopard](https://www.loopycases.com/products/leopard) | $27.99 (was $39.99) | Busy pattern and a printed "loopy" strap, on sale. Tests pattern and small-text fidelity, and sale-price copy | [16-6.3-Pro-Leopard.jpg](https://cdn.shopify.com/s/files/1/0199/7596/files/16-6.3-Pro-Leopard.jpg?v=1770144354) | [hero-images-leopard-1.jpg](https://cdn.shopify.com/s/files/1/0199/7596/files/hero-images-leopard-1.jpg?v=1770144354) (720×960, hand holding case) |
| [Matcha Green](https://www.loopycases.com/products/matcha-green) | $42.99 | Solid glossy colour, new release, full price. Tests exact colour fidelity on a plain product | [17-6.3-Pro-Matcha-Green.jpg](https://cdn.shopify.com/s/files/1/0199/7596/files/17-6.3-Pro-Matcha-Green.jpg?v=1774632676) | [hero-images-matcha-1.jpg](https://cdn.shopify.com/s/files/1/0199/7596/files/hero-images-matcha-1.jpg?v=1773805824) (720×960, studio on blue) |
| [Sienna Sketches](https://www.loopycases.com/products/sienna-sketches) | $39.99 | Fine line-art print, and the only product with a very high-res photo. Lets the bake-off compare 720×960 against 4182×5576 input on one product | [17-6.3-Pro-Sienna-Sketches.jpg](https://cdn.shopify.com/s/files/1/0199/7596/files/17-6.3-Pro-Sienna-Sketches.jpg?v=1761588086) | [1N7A9667.jpg](https://cdn.shopify.com/s/files/1/0199/7596/files/1N7A9667.jpg?v=1750100963) (4182×5576 flat-lay; add `&width=2048` for 2048×2731) |

All three are cases, matching the catalog (213 of 238 products are cases).
If the bake-off wants a non-case item, use
[Super Loops](https://www.loopycases.com/products/art-print-super-loops): a
small accessory, 720×960 images.

## Sources

- Firecrawl scrape docs: https://docs.firecrawl.dev/features/scrape,
  https://docs.firecrawl.dev/api-reference/endpoint/scrape. On 2026-12-04,
  https://docs.firecrawl.dev/features/branding returned 404, so the branding
  fields above come from the API reference and this run's actual output.
- Firecrawl map: https://docs.firecrawl.dev/api-reference/endpoint/map
- Shopify endpoints used, all public and undocumented as an API:
  https://www.loopycases.com/meta.json, /products.json, /collections.json,
  /products/leopard.js
