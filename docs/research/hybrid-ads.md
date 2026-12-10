# Spike: hybrid ads (model photo + real packshot + code-set type)

Issue #264. Run 2026-12-09 through Vercel AI Gateway, AI SDK 7.1.1, Node 22, Satori 0.64.3.
- Scripts: [spikes/hybrid-ads/](../../spikes/hybrid-ads/README.md)
- Blind sheet: [spikes/hybrid-ads/sheet.html](../../spikes/hybrid-ads/sheet.html). Open it in a
  browser from a clone. Marks stay in localStorage; "Copy my marks" copies them as text.
- Outputs: `spikes/hybrid-ads/out/` (numbers: [out/analysis.md](../../spikes/hybrid-ads/out/analysis.md))
- Montages: [cutouts](../../spikes/hybrid-ads/out/cutouts/cutout-compare.jpg),
  [relight](../../spikes/hybrid-ads/out/relight-compare.jpg),
  [fonts](../../spikes/hybrid-ads/out/fonts/font-test.png),
  [logo variants](../../spikes/hybrid-ads/out/logo-variants.png)
- Direction under test: docs/decisions.md, 2026-12-09, "Hybrid ads: the model makes the photo,
  code designs the ad". Eng issue #265 waits on this doc.

**Status:** the owner judged the sheet blind on 2026-12-09: today's pipeline got **0 of 6** "run"
marks, the hybrid **9 of 12** and all 3 "best" picks. The recommendation is **go** (see the end).

## TL;DR

- **The space problem is solved by the formats.** 12 of 12 scenes left the empty patch the
  template asked for, with no phone, no text and no banned cliché. Formats that bring their own
  space (a colour panel, a scrim, a card) never depend on the model leaving clean background
  behind type, which is what sank the hybrid on 2026-12-05.
- **The real product survives.** Every hybrid ad shows the exact Shopify packshot: pattern,
  camera, loop and logo are the brand's own pixels. Today's pipeline redraws the case (camera
  layouts and loop shapes drift between runs).
- **Drop the relight call.** The edit pass changed 8.4% of product pixels by more than 40 levels
  (mean abs diff 18.7/255; up to 14.4% on the cream case) and shifted the scene too (7.5/255).
  Its visible gain over code shadows is small, and its colour shift is itself drift (it made the
  Java case 28% redder). Code-made contact + soft shadows look as grounded on overhead scenes.
- **Cost and speed: cheaper and a bit faster than today** without relight: $0.043 and ~24 s per ad
  (1 image call + ~0.3 s of layout), against $0.050 + ~$0.007 OCR and ~29 s today. With relight
  it doubles to $0.098 and ~54 s.
- **Cutouts were the hardest part.** No image model gave a usable cutout (gpt-image-2 refuses
  transparency; MAI-Image-2.7 returned an opaque white ground). The local ISNet model dropped a
  third of the cream case and smeared the checkered one. A code flood fill leaked into the white
  parts of the case. The convex hull of flood ∪ ISNet was clean on all three, but it only works for
  convex products.
- **Fonts work, with one extra step.** Satori 0.64.3 reads woff2 directly (pixel-identical to the
  TTF). The real problem is that Loopy's fonts are **variable**: Satori ignores the weight axis and
  draws everything at 400. Pinning static weights with fontTools fixed it (~1.1 s per family).
- **Biggest product gap:** Loopy's own imagery is hands with a finger through the loop. A
  composited straight-on packshot can only lie flat or stand on a backdrop, so the hybrid can't
  show the product in use. Today's ads can (with drift).

## Setup

**Briefs** (reused, not rewritten): Gingerbread Lane "Holiday sale ends Dec 24. Loop in." (website,
from `evals/images/cases.ts` `web.loopy.offer`), Java Dots "Latte in one hand. Phone in the other."
(Instagram, `ig.loopy.rules`), Sand Dollar Checkered "70,000+ five-star reviews. Still loopy."
(website, the social-proof draft from the 2026-12-08 Sonnet brief run). Loopy's standing note "No
dark backgrounds" applied to all.

**Hybrid, per ad:** one text-free scene from Sunburst (same model and settings as the app) →
the real packshot cut out, scaled, rotated and composited with code shadows → optional relight
edit → type, price, CTA and logo set by Satori in Loopy's own fonts. Each brief was set in all 4
templates so the sheet also shows whether the set reads as templated:

| Template | Photo | Text space comes from | Product view |
|---|---|---|---|
| Colour-block panel | bottom 60% (website) / under the panel (IG) | a solid mint panel (Loopy's primary) | overhead flat lay |
| Full-bleed + scrim | full canvas | a light cream gradient scrim (dark scrims break the "no dark backgrounds" rule) | overhead flat lay |
| Review-quote card | full canvas | a white card: 5 stars, a real homepage quote and name, headline, CTA | overhead flat lay |
| Feature callouts | full canvas | a plain studio backdrop; 3 chips with leader lines | straight-on, standing |

Instagram layouts keep all text in 14-65% of the height and the logo out of the top 14%. Website
layouts keep 6% margins. The extra copy (quotes, callouts) stands in for what the brief writer
would pick. Quotes are real customer quotes from loopycases.com's homepage, with the shown name.

**Baseline:** `imagePrompt` (image_generate@3) copied from `src/lib/jobs/prompt.ts` at main
`0267288`, Sunburst 1088x1920 high, the product's first Shopify image as reference, 2 runs per
brief. The app's OCR check and its retry were not run (text set by code needs no OCR).

**Spend:** $1.86 for 37 logged calls: 12 scenes, 15 relights (3 redone after moving a product), 6 baseline ads, 4 MAI-Image-2.7 cutouts. The gpt-image-2 cutout calls were refused before generating.

## Findings

### 1. Scene space (the 2026-12-05 objection)

All 12 scenes ([out/scenes/](../../spikes/hybrid-ads/out/scenes/)) followed the reserved-space
sentence: props stayed at the edges and the patch for the product was plain surface. None drew a
phone, text, logo, coffee cup, plant, linen or leaf shadow. The prompt gives the patch in percent
of the scene, says a phone case will be placed there, and lists the clichés by name
(`scenePrompt` in `briefs.mjs`).

Why it works now when it didn't in S2: S2's arm B asked the model to leave a *text* zone clean,
and type set on a photo needs very low clutter. Here the type never sits on raw photo. The panel
and card bring their own ground, and the scrim lifts contrast. The only thing the model must leave
empty is a patch for the product, which is easy because it's told an object goes there.

One oddity: the Instagram panel scene drew a wall above a floor, split exactly where the panel
covers it. It's harmless because the panel hides it, but it shows the model fitting the brief
literally.

### 2. The packshot: cutout

Loopy's first Shopify image is never a packshot: every product leads with a lifestyle photo
(hands, gift boxes). The white packshots are the per-phone-model variant images
(`17-Gingerbread-Lane.jpg`), and the CDN serves them at **720x960 at most**. The case is about 390x790
px, upscaled ~1.15x in the ads, which is still sharp at 1:1. The ground is a soft grey gradient,
not pure white.

| Method | Cost, time | Gingerbread (cream case) | Java (dark case) | Sand Dollar (checkered) |
|---|---|---|---|---|
| Image model: gpt-image-2 (`background: transparent`) | refused | "Transparent background is not supported for this model." | same | same |
| Image model: MAI-Image-2.7 (advertises transparency) | $0.058, 16-17 s | opaque white ground, no alpha; product redrawn | same | same |
| ISNet (`@imgly/background-removal-node`, local) | free, 1.4-2.0 s | lost the lower third of the case | clean | smeared ghosting near the camera |
| Code flood fill across the ground | free, ~60 ms | leaked into the white parts of the pattern | clean | leaked into white squares |
| **Convex hull of flood ∪ ISNet** | free, 1.5-2.1 s | **clean** | **clean** | **clean** |

See [cutout-compare.jpg](../../spikes/hybrid-ads/out/cutouts/cutout-compare.jpg): each method on
dark and mint, with a 3x zoom of the top-left edge. The Gateway lists no background-removal model,
so the "dedicated removal model" had to run locally. A light product on a light ground is the
expected worst case, and both general methods failed it. The hull works because a phone case is
convex; a shoe, a mug with a handle or a multi-item set would break it. The dark Java case keeps a
faint light rim from its packshot's grey ground.

### 3. Composite and relight

Composite: the cutout scaled to the template's product height, rotated (-9° to 12° on flat lays),
plus a tight contact shadow and a soft offset shadow from the alpha, aimed down-right to match the
light direction the scene prompt asks for.

Relight: Sunburst edit on the composite, with a prompt to match light and soften the shadow
without changing the case. Measured in the product mask (alpha > 250), composite vs relit:

| | mean abs diff (0-255) | pixels moved > 40 levels | scene outside the product |
|---|---|---|---|
| Mean of 12 | 18.7 | 8.4% | 7.5 |
| Worst (Gingerbread scrim) | 25.5 | 14.4% | 10.3 |
| Best (Java scrim) | 11.6 | 2.2% | 9.4 |

So the edit redraws the product a little everywhere, most on light patterned cases. I kept its
benefit without the drift by putting the original pixels back, scaled by the edit's mean colour
shift ([relight-compare.jpg](../../spikes/hybrid-ads/out/relight-compare.jpg): composite / relit /
put back). But that shift is itself the drift: it made the Java case 28% redder and brighter
(gain 1.28/1.22/1.12), and the true colour is darker. Side by side, the code-shadow composite
already sits on the surface. The relit one has slightly deeper shadows and warmer light, which is
worth less than doubling cost and latency. **The sheet uses the no-relight composites.** The relit
layouts are in `out/ads/relit/` for comparison.

Pasted-on look: on the overhead flat lays the case reads as lying on the surface; at 1:1 the edges
are clean. The studio callouts template, with the case standing
straight-on with a floor shadow, reads more like an e-commerce render. That's acceptable for that
format but not "photographed".

### 4. Type and fonts

Loopy's theme preloads `Exo2-Latin.woff2` and `RobotoFlex-Latin.woff2` from its own CDN. Both are
**variable fonts** (Exo2: wght 100-900; Roboto Flex: opsz, wght, slnt).

- Satori 0.64.3 **reads woff2 directly**: the render is pixel-identical to the converted TTF. The
  issue's "Satori can't read woff2" risk no longer holds for plain satori. Whether the Satori
  bundled in `next/og` (Next 16.5) does the same was not checked: `node_modules` isn't installed
  in this worktree.
- Satori **ignores variation axes**: `fontWeight: 800` on the variable font draws the default 400
  ([font-test.png](../../spikes/hybrid-ads/out/fonts/font-test.png), line 1). Pinning static
  instances with fontTools' instancer (Python) fixed it: 1.1-1.2 s for three weights per family,
  done once per brand.
- woff2 → TTF with `wawoff2` takes 6-10 ms.
- The fallback (Google's "Exo 2" 800 from @fontsource) is visually identical to the pinned site
  font, as expected, since Loopy self-hosts a Google font.
- Layout per ad (Satori → SVG → resvg → PNG → sharp composite): ~0.3 s.

Text is exact by construction: no OCR check, no retry, and edits to headline, price or CTA are a
re-layout, not an image call. Satori's `textWrap: 'balance'` needed care: it split "Dec 24" and
"five-star" across lines. A non-breaking space fixed the date. For eng, numbers should be bound to
the word before them, and balance kept off hyphenated words.

### 5. Logo

The site's logo (the December version, with a Santa hat) is dark grey on transparent, so it
vanishes on dark or busy photos. A light variant made in code (low-saturation dark pixels → white,
the green "p" and the hat kept) is in [logo-variants.png](../../spikes/hybrid-ads/out/logo-variants.png).
The rule that worked: measure the area under the logo; use the bare dark/light logo only if it's
calm (luminance sd ≤ 15), otherwise a white chip. The first threshold (sd ≤ 42) left the dark logo
on striped paper and pool water, where it was illegible. 5 of 12 ads ended on the chip, and the
panel and studio templates always use the bare logo. Note the logo is seasonal: the brand kit
scrape will pick up whatever is live.

### 6. Templated?

Within a brief, the four formats look clearly different (sheet rows). Across briefs, the same
template repeats by design: three mint panels side by side look like one campaign system, which a
brand would call consistent. Whether it reads as "templated" is a taste call for the owner's blind
pass. The things that look most like a template to me: the identical CTA pill on every ad, and the
callout chips, whose text is small (27-30 px on 1080) and look like a UI kit.

### 7. Cost and latency per ad

| Pipeline | Image calls | $ / ad | Time / ad |
|---|---|---|---|
| Today: Sunburst draws the ad + Sonnet OCR (#249: $0.0070) | 1 (+1 retry on a miss) | 0.050 + 0.007 = **0.057** | 28.7 s mean + ~3 s OCR |
| Hybrid without relight (recommended) | 1 | **0.043** | 23.5 s scene + 0.3 s layout |
| Hybrid with relight | 2 (sequential) | 0.098 | 53.7 s |

Per product, once: cutout ~2 s locally (no model cost). Per brand, once: font fetch + instancing
~2.3 s. Scenes are cheaper than today's images ($0.043 vs $0.050) because they take no reference
image input. Headline/CTA/price edits become free and instant. A "change the scene" edit stays
one image call.

### 8. Not tried

- Loopy's homepage imagery as style references for the scene. Skipped: every Loopy lifestyle
  photo contains the product, and S2 found reference products get copied into the output. Worth a
  separate try with a cropped, product-free reference.
- Products other than phone cases (non-convex shapes), other stores, packshots that aren't on a
  plain ground.
- A Gateway-hosted removal model (none listed on 2026-12-09).

## Owner's blind judgment (2026-12-09)

The owner marked all 18 ads on the sheet before revealing the labels (key: `out/sheet-key.json`).

| | Run | Best |
|---|---|---|
| Today's pipeline (2 per brief) | **0 / 6** | 0 / 3 |
| Hybrid (4 per brief) | **9 / 12** | **3 / 3** |

By template:

| Template | Gingerbread (web) | Java (Instagram) | Sand Dollar (web) | Run | Best |
|---|---|---|---|---|---|
| Review-quote card | run, **best** | run, **best** | run | 3 / 3 | 2 |
| Full-bleed + scrim | run | run | run | 3 / 3 | 0 |
| Feature callouts | run | don't run | run, **best** | 2 / 3 | 1 |
| Colour-block panel | run | don't run | don't run | 1 / 3 | 0 |

Reading:
- Not one of today's ads was marked "run", on any brief. The hybrid won all three briefs.
- The review card and the scrim never missed. Both put the photo full-bleed and keep the type
  in a card or on a soft scrim.
- The colour-block panel was the weakest hybrid format (1/3), though it was the one expected to
  be safest. A guess, not tested: the flat mint block takes 40-48% of the canvas and reads more
  like a banner than a photo ad.
- The one callouts miss is the Instagram version, where the 14-65% text band squeezed the case
  to 500 px between the headline and the CTA. The website callouts won Sand Dollar.
- Small sample: one judge, 18 ads, one brand. The gap (0/6 vs 9/12, 3/3 best) is wide enough to
  act on, but not to rank the four formats finely.

## Recommendation for #265: go

The owner's blind marks prefer the hybrid ads, so **go**, with this shape:

1. **One image call per ad: the scene.** Text-free, product-free, with the template's reserved
   patch in percent and the cliché ban list. No relight call; shadows in code.
2. **Cutout per product, once, cached.** ISNet plus a ground flood fill, then a shape check.
   Ship the convex hull only for products the kit marks convex, and show the cutout to the user to
   approve before the first ad. A better removal model is the main open risk: test on Allbirds
   (shoes), Fellow (kettle with a handle) and Fishwife (3 tins) before building formats on it.
3. **Type in code.** Satori in the Node runtime with the brand's own font from `@font-face`.
   Instance variable fonts to static weights at kit time, which needs a font instancer (fontTools
   in a build step or service). Fall back to the Google font when the family is on Google Fonts.
4. **Logo with a dark/light variant made at kit time, and a chip** when the area under it is busy.
5. **Start with the review-card and scrim formats** (3/3 each in the blind pass), then callouts
   for website placements on studio shots. Don't put callouts on Instagram as built here (the band
   leaves the product too small), and rework the colour-block panel (1/3) before shipping it:
   for example, a smaller block, or a block colour taken from the product rather than the brand.
6. **Keep a "lifestyle" format on today's model-drawn path** (or on the store's own lifestyle
   photos with code-set type) for brands like Loopy whose story is the product in a hand. The
   hybrid can't show that.

Had the marks favoured today's ads, the fallback was code-set type and logo over today's model
images. That is not needed now.
