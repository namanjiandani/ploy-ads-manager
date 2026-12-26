# Do the product ad templates leave room for a headline? (R13)

**Question.** Our text layer needs calm space in the top third (spec §4.4). Do the 12 templates give it on real products?

**Method.** `spikes/product-templates/run.ts` runs the app's own writer, picture prompt and picture check. 23 pictures over four real products (a Loopy case, a Fishwife box, a Dieux tube, an Allbirds shoe), each template on one to three of them, plus 12 thumbnails on a made-up bottle and shirt. Model: `openai/gpt-image-2.6-sunburst`. 2026-12-25, $1.86 for all 35.

**Findings**
- All 35 passed the app's check on the first try: no stray text, product clear of the headline, readable contrast.
- By eye, the products kept their shape and print, and the busiest templates (Flat lay, In my bag) still left the top calm. See the [products](../../spikes/product-templates/out/sheet-products.jpg) and the [thumbnails](../../spikes/product-templates/out/sheet-thumbs.jpg).
- Written in one call per product, no two headlines repeated. See [results.json](../../spikes/product-templates/out/results.json).
- Weakest: In use on the Fishwife box is crowded up to the top edge.

**Decision.** Keep all 12.

**Limits.** Judged by one reviewer (Claude), one picture per pair, four stores with good photos.

## Own styles (#325)
**Question.** Does a style from the user's words, or read from their picture, reach the ad without changing the product or bringing the picture's contents along?

**Method.** `spikes/product-templates/styles.ts`: one typed style and one read from a paper-craft ad for a made-up soda with SUMMER SALE on it, each on a Loopy case and a Fishwife box. 2026-12-25, about $0.40.

**Findings.** All four passed the app's check and show the style clearly. Both products kept their shape and print. No soda, brand or text came through. See the [sheet](../../spikes/product-templates/out/styles/sheet.jpg) (the reference is first).
- In the first round the paper sun sat where the headline goes. Styles now ask for big shapes below the top third; the sheet shows the redraw.

**Limits.** Two styles, two products, one picture each, judged by one reviewer (Claude).

## Ten bold styles (#324)
**Question.** Can loud styles still leave the headline its room and the product as it is?

**Method.** `run.ts bold`: 20 pictures over the same four products, each style on two of them. 2026-12-25, about $1.10.

**Findings.** All 20 passed the app's check on the first try. By eye, every product kept its shape and print, the top third stayed calm, and no two styles look alike. No headline repeated within a product. See the [sheet](../../spikes/product-templates/out/sheet-bold.jpg).

**Decision.** Keep all ten.

**Limits.** The same as above: one reviewer (Claude), one picture per pair.
