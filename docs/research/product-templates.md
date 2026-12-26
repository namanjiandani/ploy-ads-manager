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

## Can a rewrite fix In use? (2026-12-26)
**Question.** In a blind test on 2026-12-25 the owner would run 4 of 10 In use ads, against 10 of 10 for the other realistic templates. The owner said the six rejected ones look fake or staged, not too busy. Does new wording fix that?

**Method.** `spikes/in-use/`: the six rejected products and two accepted ones, each drawn three ways with the app's own writer, prompt and picture check. The headline and button are the same within a product. The owner marked the 24 ads blind and shuffled. $1.27. Marks: [marks.txt](../../spikes/in-use/out/marks.txt), wording: [cases.ts](../../spikes/in-use/cases.ts).
- **Today**: the template as it is, redrawn, so it gets the same fresh chance as the rewrites.
- **A, real action**: one ordinary action with the product itself, no posing with it or holding it up to the camera.
- **B, snapshot**: A, plus a candid phone-photo look in place of the advertising shoot.

| Version | Run | Don't run | No run mark | Marked fake | Best |
|---|---|---|---|---|---|
| Today | 3 of 8 | 1 | 4 | 4 | 1 |
| A, real action | 1 of 8 | 2 | 5 | 4 | 2 |
| B, snapshot | 2 of 8 | 1 | 5 | 5 | 2 |

**Findings**
- **Neither rewrite won.** Both got fewer Run marks than today's wording, and neither was marked fake less often.
- **13 of 24 were marked fake**, spread evenly over the three versions. Wording that asks for a real action or a snapshot did not make the pictures look real.
- **The same wording gives different results each time.** Today's version of the salmon and the skin kit was rejected in the first test and accepted here; the espresso machine went the other way.
- **All 24 passed the app's picture check**, which looks for stray text, room for the headline, contrast and pasted bands, not for whether a picture looks fake.

**Decision.** Keep the template's wording, and stop suggesting it (owner). It can still be picked. Over both tests today's wording got 7 Run marks out of 18.

**Limits.** One judge, one picture per version and product. Six of the eight products were picked because they had failed before. 14 ads have no run mark: 13 are marked fake, and the kettle in version A is marked best only. Counting that one as a yes gives A 2 of 8, which changes nothing.
