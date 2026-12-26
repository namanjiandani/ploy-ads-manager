# Can a brand's own photos run as ads with only our text on top?

**Question.** Shopify brands already pay for photography. Can we use a photo as it is and only add the headline and button, with no generated scene?

**Method.** `spikes/real-photos/`: ten real photos from five stores (Loopy, Fishwife, Allbirds, Dieux, Fellow), 38 ads. The owner marked them blind, shuffled, with the labels hidden: run or don't run, and one best per product. Every ad of a product has the same headline and button, from the app's own writer. 2026-12-25, about $1.30 for the generated ads. The marks are in [marks.txt](../../spikes/real-photos/out/marks.txt); `node spikes/real-photos/tally.mjs` scores them.

| Treatment | Run | Best |
|---|---|---|
| Real photo, cropped to fill 9:16 | 3 of 3 | 1 |
| Real photo, plain backdrop extended in code | 2 of 5, plus 1 unmarked | 1 (the unmarked one) |
| Real photo kept whole, words on a colour around it | 3 of 10 | 1 |
| Generated, as the app does today | 14 of 20 | 7 |

**Findings**
- **Real photos work when they fill the frame.** Cropped and extended together: 5 of 8 run, 6 if the unmarked "best" counts as a yes. Generated ads: 14 of 20.
- **The colour around a whole photo does not work.** 3 of 10. Where it shows as a clear band, 1 of 5. This matches the flat colour panel in [hybrid-ads.md](hybrid-ads.md) (1 of 3).
- **Generated ads are still the favourite.** Best for 7 of 10 products.
- **All six rejected generated ads used the In use template.** In use: 4 of 10 run. Every other template: 10 of 10. This was not what the test set out to measure.

**Decision** (owner, 2026-12-25: "Build it"). Offer the brand's own photo beside the templates, only when it can fill the frame: crop it if the headline and product both fit, extend it if the backdrop is plain. Otherwise generate, as today. Drop the colour-around-the-photo layout.

**Limits**
- One judge and small numbers. Three crops is very few.
- Claude picked the photos and crop positions by hand. Five crops were tried and two were dropped on sight (a headline over the phone's cameras, a cut-off kettle handle), so the fair crop score is nearer 3 of 5. Whether the app can pick well by itself is tested below.
- The generated ads used two realistic templates per product, no bold styles.
- For the salmon and the skin kit, the generated ads worked from the main product photo, because the styled photo does not show the product clearly.

## Can the app choose the photo by itself?

**Method.** `spikes/real-photos/pick.ts` runs the app's own reader and rules over 8 products from each of the five stores (up to 8 photos each), plus the ten test photos. Run twice, 2026-12-25, about $2.60 in all.

**Findings**
- **17 of 40 products have a usable photo**, the same number in both runs.
- By eye, nearly every accepted photo leaves the headline and button clear of the product. See [sheet 1](../../spikes/real-photos/out/picked-1.jpg) and [sheet 2](../../spikes/real-photos/out/picked-2.jpg), with a sample headline and button. Weak ones: a model seen from behind, and close-ups of a cream without its bottle.
- **It is stricter than the owner.** Of the ten test photos it takes three (alpine, trio, hoodie), and the owner would run all three. It refuses the salmon and espresso crops, which the owner would also run, because the product reaches under the headline.
- Fellow has none: most of its photos are cut-outs on white.

**Limits.** Judged by one reviewer (Claude), five stores with good photos. The rules were written knowing the blind-test results, so the ten test photos aren't independent evidence.
