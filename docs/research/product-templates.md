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
