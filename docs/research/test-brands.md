# Ten more test brands

- Results page: [Ten new brands through the default flow](../explainers/ten-brands-default-flow.html) (standalone HTML, 2026-12-26)

Checked on 2026-12-25. We have been building against Loopy Cases, Fishwife,
Dieux, Allbirds, Fellow, Teddy Fresh and Gymshark. Those are all USD,
English-language stores, and mostly small packaged goods or apparel. These ten
were picked to break that pattern, not because they are easy.

**What was checked:** each store's `/meta.json` and full `/products.json`
answer (what the app needs to accept a store), Firecrawl reads the homepage
with `branding`, and a contact sheet of about seven product photos per store.
**Run through the app on 2026-12-26:** all ten, default flow, no edits or
retries, on a local dev server. All 120 ads finished. See
[ten-brands-default-flow.html](../explainers/ten-brands-default-flow.html).

| Brand | Category | Products | Currency, median price | What it tests |
|---|---|---|---|---|
| [Liquid Death](https://liquiddeath.com) | Canned water, merch | 199 | USD 35 | Extreme voice, detailed print on dark merch. 42% of products are sold out |
| [gorjana](https://gorjana.com) | Jewelry | 249 | USD 70 | Tiny, thin, reflective products that fill little of the photo |
| [The Sill](https://thesill.com) | Plants | 866 | USD 99 | Organic shapes; many photos are garden scenes with no separate product. 53% sold out |
| [Wild One](https://wildone.com) | Pet gear | 56 | USD 30 | Animals as the models, multi-piece kits, pastel palette |
| [Floyd](https://floydhome.com) | Furniture | 151 | USD 487.50 | Large products that need a room; spare parts and swatches listed as products |
| [Keychron](https://keychron.com) | Keyboards, mice | 738 | USD 47 | Hundreds of small key labels; main photos already have icons and spec text on them |
| [Mokobara](https://mokobara.com) | Luggage | 119 | INR 6,499 | Rupee prices with long numbers; 98% of the catalog is on sale |
| [Ankerkraut](https://ankerkraut.de) | Spices | 517 | EUR 6.99 | German site and labels, umlauts, long words; 507 main photos are under 1024 px |
| [Lick](https://lick.com) | Paint, wallpaper | 170 | GBP 41 | The product is a colour, so exact colour matters; main photos are painted walls, mostly landscape |
| [D.S. & Durga](https://dsanddurga.com) | Perfume, candles | 103 | USD 110 | Quiet luxury, glass, small label text, almost no sales (2%) |

Median price leaves out $0 products.

## Things seen in the data to watch for

- **$0 products.** D.S. & Durga lists 24, Floyd 17, Keychron 9, The Sill 3,
  Ankerkraut 3, Liquid Death 2. These include samples and swatches.
  `priceText` in `src/lib/price.ts` has no zero check, so a price line for one
  would read "$0.00".
- **Euro format.** `formatMoney` always uses `en-US`, so Ankerkraut's price
  would read "€6.99", not the German "6,99 €".
- **Products with no photo.** Floyd 17, Wild One 1.
- **An absurd price.** Liquid Death's most expensive product is $5,200,000.
- **Inline SVG logos.** Firecrawl returned a `data:` SVG as the logo for Liquid
  Death and Floyd, the case in
  [namanjiandani/ploy-ads-manager#224](https://github.com/namanjiandani/ploy-ads-manager/issues/224).
- **Suspect colours.** Firecrawl's primary for Liquid Death is `#2563EB`, a
  generic-looking blue. Check it against the site before trusting the kit.
- **White logo.** Mokobara's header logo file is named as the white version, so
  it may vanish on a light background.

## What the default run showed

- All 12 ads were ready 75 to 108 s after submitting. AI cost was $1.01 to
  $1.15 per brand, $10.94 in all. how-it-works.md says about $0.71 for the pictures.
- Seven of ten brands fell back to Archivo because their own font was not
  available: Liquid Death, gorjana, The Sill, Floyd, Mokobara, Lick, D.S. & Durga.
- The price tag has a fixed spot and often covers the base of the product.
- One picture is clearly broken: gorjana's "Layers looking generic?" cuts the
  head off in a straight line. The check only warned about a flat background.
- Mokobara has two headlines touching the product with no warning.
- Liquid Death's kit took `#2563EB` as its main colour, so its buttons are blue.
- Ankerkraut's store-wide Trustpilot count is used as if it were one product's.

## Backups

These also answered `/meta.json` and `/products.json`, but their photos and
homepages were not checked: Suta (sarees, INR), Exploding Kittens (games),
Starface (Gen Z skincare), Cotopaxi (multicolour outdoor gear), Jeni's (ice
cream), Respire (French skincare, EUR).

## Ruled out

Our catalog request failed on these, so the app would likely refuse them:
Mejuri, Ruggable, Burrow, Ridge, Huckberry, BarkBox, Bellroy, Papier, Byredo,
Aesop. Some may be Shopify stores that close the public catalog.
