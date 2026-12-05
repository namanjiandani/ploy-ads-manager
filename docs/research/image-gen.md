# S2: Image generation bake-off (model text vs hybrid composite)

Issue #2. Run 2026-12-04 to 2026-12-05 through Vercel AI Gateway, AI SDK 7.1.1, Node 22.
- Scripts: [spikes/image-gen/](../../spikes/image-gen/README.md)
- Raw outputs, logs and judge results: `spikes/image-gen/out/` (rate tables: `out/analysis.md`)
- Scoring sheet: [spikes/image-gen/contact-sheet.html](../../spikes/image-gen/contact-sheet.html).
  Open it in a browser from a clone. Scores are kept in localStorage and can be exported as JSON.
- Explainer (visual walkthrough with real outputs and the decision):
  [How Image Generation Works](https://claude.ai/artifact/7fY62oAj2fcWNQdC8htLqv)
  (Claude artifact, 2026-12-05; needs claude.ai sign-in)
- Decisions taken from this spike: docs/decisions.md, 2026-12-05, #10 decisions 1 and 2.
  Taste re-test with real prompts and richer references: #22.
- Review montages (one row per model): [A](../../spikes/image-gen/out/review-A-x.jpg),
  [B upper](../../spikes/image-gen/out/review-B-upper.jpg), [B mid](../../spikes/image-gen/out/review-B-mid.jpg),
  [C](../../spikes/image-gen/out/review-C-upper.jpg), [3 refs](../../spikes/image-gen/out/review-M-upper.jpg)

This doc reports what was measured. It does not pick a model or an approach. Human scores from
the contact sheet are still to come and may change the reading of the integration questions.

## TL;DR

- **Model-rendered text was exact every time.** All six models rendered the headline and CTA
  character for character in 60 of 60 arm A images (strict match, checked by OCR in code).
  The copy was short: 3 to 5 words for headlines, 2 to 3 for CTAs.
- **Placement is where arm A slips.** 42 of 60 arm A images kept all text inside Meta's
  safe band. Most misses put the headline above the top 14% line: Flux 7/10, Gemini 3 Pro 5/10.
- **The hybrid depends on the model leaving clean space, and it often doesn't.** A vision judge
  called the reserved zone cleanly empty in 21 of 54 B images for the upper zone and 5 of 51
  for the mid zone. About a third of B images (38/105) "reserved" the space by pasting a flat
  band or stitching two scenes with a hard seam. Our pixel metric can't see that failure.
- **The naive overlay (C) never lands on clean space** (0/72 by both metric and judge). It needs
  a scrim every time and often covers the product.
- **Edits are where the hybrid is clearly ahead.** A headline edit in arm A came back exact
  18/18 and left the rest of the image mostly alone. It still costs a full generation (5 to 60 s,
  $0.02 to $0.17). Arm B re-renders the text in 0.2 to 0.5 s for $0.
- **Product fidelity problems cluster on one product.** 27 of the 28 "wrong product" verdicts
  are Sienna Sketches, mostly an inverted palette (cream base instead of terracotta). Seedream got
  Sienna wrong 13 of 13 times. gpt-2.6-sunburst and Nano Banana 2.1 were never judged wrong.
- **Evidence on the hybrid: it weakens it as the default way to put text in the ad.** The
  original reason for the hybrid, that models can't spell, didn't hold in this sample. Exact
  editing, guaranteed safe-zone placement and the real brand font still hold.
  See [the hybrid section](#does-the-evidence-support-the-hybrid).

## Setup

Six models, all confirmed in the live Gateway catalog. None were missing and nothing was substituted:
`openai/gpt-image-2.6-sunburst`, `openai/gpt-image-2`, `google/gemini-3-pro-image`,
`google/gemini-nano-banana-2.1`, `bfl/flux-3.1-image`, `bytedance/seedream-5.5`.

Three Loopy products from S1 (Leopard, Matcha Green, Sienna Sketches) get the same written brief
for every model: a headline, a CTA, a scene and a case description (`spikes/image-gen/briefs.mjs`;
exact prompts in `out/prompts.json`). Every call sends the product packshot as a reference,
except arm M, which sends three. GIF references are dropped before sending.

| Arm | What | Per model |
|---|---|---|
| A | Model renders headline + CTA | 3 products x 3 runs (+1 smoke) |
| B | Text-free image, prompt asks to keep a band empty (upper 14-40% or mid 40-65% of height); text composited in code | 3 x 2 zones x 3 runs |
| C | Text-free image with no reserved space; the same composite on top, in both zones | 3 x 2 runs |
| M | As B upper, but with packshot + 2 lifestyle photos as references | 3 x 2 runs |
| Edits | A headline edit; B re-render; "make the background warmer" as an edit of a B image vs as a re-prompt | 3 each |

**Per-model size settings**, found in the smoke test and probes (`spikes/image-gen/probe.mjs`):

| Model | Setting | Native output | Notes |
|---|---|---|---|
| gpt-2.6-sunburst, gpt-image-2 | `size: '1088x1920'`, `quality: 'high'` | 1088x1920 | Cropped 4 px each side to 1080 |
| Gemini 3 Pro, Nano Banana 2.1 | `imageConfig: { aspectRatio: '9:16', imageSize: '2K' }` | 1536x2752 | Exactly 9:16; downscaled |
| Flux 3.1 | `size: '1088x1920'` | 1088x1920 | `aspectRatio: '9:16'` instead returns 750x1333 and costs $0.14, not $0.021 |
| Seedream 5.5 | `size: '1080x1920'`, `bytedance: { watermark: false }` | 1080x1920 | The default adds an "AI generated" watermark (seen in the smoke test) |

No call returned anything in its `warnings` array: 0 of 237 generations.
The vision model logs that `temperature` is unsupported and ignored (see Caveats).

## Meta safe zone

The text zones come from Meta's Ads Guide for Instagram Stories and Reels image ads
([Stories](https://www.facebook.com/business/ads-guide/update/image/instagram-story),
[Reels](https://www.facebook.com/business/ads-guide/update/image/instagram-reels), read 2026-12-04).
Both pages say to keep about 14% at the top, 35% at the bottom and 6% on each side free of text
and logos, because profile and CTA overlays cover those areas.
Meta's help-centre article on safe zones (980593475366490) describes the overlays but gives no numbers.

On 1080x1920 that leaves a text band from y=269 to y=1248 and x=65 to x=1015. Every check below
uses that band, with one percentage point of tolerance for OCR boxes.

## Arm A: model-rendered text

Text was checked by OCR with `anthropic/claude-sonnet-5.5`, compared in code. Strict means exact
case and punctuation; curly and straight apostrophes count as equal.

| Model | Headline exact | CTA exact | In safe zone | Where it missed | Extra text |
|---|---|---|---|---|---|
| gpt-2.6-sunburst | 10/10 | 10/10 | 10/10 | - | 0 |
| gpt-image-2 | 10/10 | 10/10 | 8/10 | top 2 | 0 |
| gemini-3-pro | 10/10 | 10/10 | 5/10 | top 5 | 0 |
| nano-banana-2.1 | 10/10 | 10/10 | 7/10 | top 2, bottom 1, side 1 | 1 ("MICRO") |
| flux-3.1 | 10/10 | 10/10 | 3/10 | top 7, bottom 2 | 0 |
| seedream-5.5 | 10/10 | 10/10 | 9/10 | bottom 1, side 1 | 1 (watermark, smoke run) |
| **All** | **60/60** | **60/60** | **42/60** | | 2/60 |

Two first-pass misses turned out to be OCR replies that weren't valid JSON. They were re-run and
both matched. The prompt asked for the text in the upper-middle of the frame, but didn't give
pixel margins, so the placement misses partly measure prompt wording.

Typography: each model chooses its own typeface. Most chose a bold geometric sans close to
Exo 2, but none is Exo 2. Seedream set its text noticeably smaller and lighter than the others.

## Arm B: reserved-zone compliance

Two independent measures were applied to the raw, text-free image.

**1. Pixel metric:** Sobel edge density inside the zone. Below 0.03 counts as clean.

| Model | B upper | B mid | M upper (3 refs) | C upper | C mid |
|---|---|---|---|---|---|
| gpt-2.6-sunburst | 2/9 | 3/9 | 1/6 | 0/6 | 0/6 |
| gpt-image-2 | 7/9 | 1/9 | 6/6 | 0/6 | 0/6 |
| gemini-3-pro | 2/9 | 1/9 | 2/6 | 0/6 | 0/6 |
| nano-banana-2.1 | 4/9 | 2/9 | 2/6 | 0/6 | 0/6 |
| flux-3.1 | 7/9 | 2/6 | 3/6 | 0/6 | 0/6 |
| seedream-5.5 | 6/9 | 0/9 | 2/6 | 0/6 | 0/6 |
| **All** | **28/54** | **9/51** | **16/36** | **0/36** | **0/36** |

**2. Vision judge:** the same model is shown the zone outlined in red and picks one of:
- clean: natural, empty scene
- intruded: mostly empty, but the product or an edge enters
- cluttered
- panel: a flat pasted block, or a stitched scene with a hard seam

The table gives counts as clean / intruded / cluttered / panel. "Usable" is clean plus intruded,
over both B zones.

| Model | B upper | B mid | M upper | B usable | B panel |
|---|---|---|---|---|---|
| gpt-2.6-sunburst | 0/2/0/7 | 3/3/0/3 | 1/1/0/4 | 8/18 | 10/18 |
| gpt-image-2 | 4/4/0/1 | 1/5/2/1 | 5/0/0/1 | 14/18 | 2/18 |
| gemini-3-pro | 2/0/0/7 | 0/3/1/5 | 1/3/0/2 | 5/18 | 12/18 |
| nano-banana-2.1 | 6/3/0/0 | 1/8/0/0 | 2/3/0/1 | 18/18 | 0/18 |
| flux-3.1 | 5/3/0/1 | 0/3/0/3 | 3/3/0/0 | 11/15 | 4/15 |
| seedream-5.5 | 4/1/0/4 | 0/2/1/6 | 3/2/0/1 | 7/18 | 10/18 |
| **All** | **21/13/0/20** | **5/24/4/18** | **15/12/0/9** | **63/105** | **38/105** |

What this shows:

- **The "panel" failure.** Asked to leave the top empty, gpt-2.6-sunburst and Gemini 3 Pro
  usually render a flat cream block above a separate photo. Seedream often stitches two scenes.
  The zone is empty, so the edge metric passes it. The ad then looks like a template with a
  pasted header. Of the 37 B images the metric called clean, the judge agreed on 23, called 7
  panels and 7 intruded or cluttered. It called 3 clean that the metric rejected.
- **The mid zone is much harder.** Models frame the product in the middle of the image.
  When asked to keep the middle empty, they push the product up and fill the band with
  tabletop, which is often fine. They also overlap it or seam the image. The judge is strict
  here: some "panel" mid verdicts are a blurred foreground that a scrim would handle.
- **Model differences are large.** Nano Banana 2.1 never produced a panel and every B image was
  usable, though mostly "intruded" rather than clean. gpt-image-2 and Flux usually gave a real
  wall or sky. Gemini 3 Pro, gpt-2.6-sunburst and Seedream mostly gave panels.
- **The compositor added a scrim in 70 of 105 B composites** (contrast < 4.5:1 or a busy zone),
  and in 72 of 72 C composites.
- **C is not a fair way to ship, but it is a real baseline.** No C image had a clean zone. The
  headline sits on the product or on busy background in most of them.

## Integration: does B look designed-in?

This is the question the brief's "rendered inside the image" turns on. It is mostly a human
judgement, so it is what the contact sheet is for. My own read, from the side-by-side section
of the sheet and the montages:

- **A reads as a designed ad.** The model lays the scene out around the text, sizes the headline
  for the frame, and lights the text consistently with the photo.
- **B on a truly clean zone** (a gpt-image-2 or Flux wall) **looks tidy and legible, but
  templated.** Same size, same place, same pill every time. B on a panel image looks like a
  banner on a photo. With a scrim, there is a visible haze band.
- **The B typography in this spike is a first pass.** Headlines are fitted to the zone width
  and capped at 128 px, and the CTA pill is small next to A's. A designer could close part of
  the gap. A layout chosen per image (zone, size, alignment from the image's content) could
  close more. Neither was tested here, so the comparison is A against a v1 compositor.

## Product fidelity

High-res sheets per product (reference first, verdict colour under each image):
[Sienna](../../spikes/image-gen/out/fidelity-sienna-sketches.jpg),
[Leopard](../../spikes/image-gen/out/fidelity-leopard.jpg),
[Matcha](../../spikes/image-gen/out/fidelity-matcha-green.jpg).

Every generated image (290) was compared with the product packshot by the vision judge:
faithful (same product), minor (small pattern or logo deviations) or wrong (different-looking
product, such as an inverted palette, wrong pattern, missing strap, or the case hidden).

The first four columns give counts as faithful / minor / wrong. The last three columns count
"wrong" verdicts per product across arms A, B, C and M.

| Model | A | B + C | M (3 refs) | Edits | Wrong: Leopard | Wrong: Matcha | Wrong: Sienna |
|---|---|---|---|---|---|---|---|
| gpt-2.6-sunburst | 7/3/0 | 20/4/0 | 4/2/0 | 4/5/0 | 0/14 | 0/13 | 0/13 |
| gpt-image-2 | 9/1/0 | 10/11/3 | 2/4/0 | 4/4/1 | 0/14 | 0/13 | 3/13 |
| gemini-3-pro | 7/1/2 | 10/8/6 | 2/4/0 | 5/1/3 | 0/14 | 0/13 | 8/13 |
| nano-banana-2.1 | 5/5/0 | 15/9/0 | 1/5/0 | 5/4/0 | 0/14 | 0/13 | 0/13 |
| flux-3.1 | 7/3/0 | 11/7/3 | 0/6/0 | 4/4/0 | 0/11 | 0/13 | 3/13 |
| seedream-5.5 | 5/2/3 | 8/7/9 | 2/2/2 | 3/3/3 | 1/14 | 0/13 | 13/13 |

- **Sienna Sketches is the hard product.** Its packshot has a terracotta base with cream line
  art. The typical failure inverts it to a cream base with terracotta flowers. Leopard and
  Matcha are near-solved by every model; the one Leopard miss is a Seedream seam band hiding
  the strap.
- **The "loopy" wordmark on the strap is often garbled.** That is the most common reason for
  "minor".
- **One reference vs three** (B upper vs M upper, same prompt, runs 1-2):
  - packshot only: 20/36 faithful, 5/36 wrong
  - packshot + 2 lifestyle photos: 11/36 faithful, 2/36 wrong

  More references meant fewer outright misses but more small deviations. At this sample size
  that is not a clear effect either way.
- In arm M, zone compliance (judge usable 27/36) was not worse than single-ref B upper (34/54).

## Edits

| Model | A headline edit: new headline exact / CTA kept | A edit: pixel change outside headline band | B re-render | "Warmer" as edit: change / warmth | "Warmer" as re-prompt: change / warmth |
|---|---|---|---|---|---|
| gpt-2.6-sunburst | 3/3, 3/3 | 4.2-8.5% | 212-338 ms | 4-7% / +25 to +36 | 10-16% / +25 to +39 |
| gpt-image-2 | 3/3, 3/3 | 3.6-6.2% | 191-256 ms | 4-5% / +28 to +52 | 13-16% / +17 to +29 |
| gemini-3-pro | 3/3, 3/3 | 1.4-5.0% | 216-547 ms | 2-5% / +20 to +53 | 19-22% / +12 to +33 |
| nano-banana-2.1 | 3/3, 3/3 | 2.2-4.7% | 217-322 ms | 2-7% / +35 to +58 | 17-28% / +1 to +25 |
| flux-3.1 | 3/3, 3/3 | 1.3-2.8% | 214-537 ms | 5-12% / +48 to +77 | 11-15% / +22 to +25 (1 moderated) |
| seedream-5.5 | 3/3, 3/3 | 0.3-0.6% | 207-472 ms | 2-8% / +20 to +37 | 19-24% / +6 to +24 |

Change is the mean absolute pixel difference (0-1) from the source image. Warmth is the change
in mean R minus B.

- **A headline edits are precise.** Every model swapped only the headline and kept the CTA.
  Seedream barely touched anything else.
- **A visual edit keeps the ad; a re-prompt makes a new one.** Edits changed 2 to 12% of the
  image and warmed it consistently. Re-prompts changed 10 to 28%: a new composition, a new
  product pose, and less reliable warming. Neither kept the reserved zone reliably
  (edge-clean 7/18 after an edit, 5/17 after a re-prompt).
- **B's text edit is a re-composite**, so it is instant, free and exact by construction.
  A's costs one generation and a fresh OCR check.

## Latency and cost per image

| Model | p50 latency | Range | Cost per image (logged = billed) | Edit p50 |
|---|---|---|---|---|
| flux-3.1 | 5.3 s | 4.1-7.9 s | $0.021 | 5.5 s |
| seedream-5.5 | 20.0 s | 15.3-25.4 s | $0.030 | 15.7 s |
| gemini-3-pro | 25.0 s | 22.5-31.8 s | $0.139 | 24.7 s |
| gpt-2.6-sunburst | 26.3 s | 21.2-70.8 s | $0.049 | 23.1 s |
| nano-banana-2.1 | 27.8 s | 20.8-40.1 s | $0.062 | 24.4 s |
| gpt-image-2 | 60.4 s | 53.4-120.2 s | $0.169 | 59.9 s |

Concurrency was 3 per model, so latency includes some queueing.

Costs come from Gateway generation info. The isolated check (`out/cost-check.json`) ran one
call per model with nothing else running and read the credit balance before and after. Billed
equals logged for all six models. The flux, seedream and gpt-image-2 checks are from the edits
phase.

The concurrent main run billed $22.16 against $18.32 logged. The $3.84 gap (about 20%) is not
explained by per-image price, so it is probably retried or moderated attempts that never return
a generation id. Budget about 20% above per-image price.

Total spend for the spike: $33.39 of the $40 approved.
- Generations: $23.06 logged.
- OCR, zone judge and fidelity passes: about $3.
- The unattributed gap above.
- Smoke test and probes.

## Compositing method (Vercel-compatible)

**Pipeline:**
- satori lays out HTML/CSS with the brand fonts (Exo 2 800 for the headline, Roboto 700 for
  the CTA) and outputs SVG.
- @resvg/resvg-js rasterises the SVG to a transparent PNG.
- sharp composites that PNG onto the image.

This is the same satori + resvg pair that `next/og`'s `ImageResponse` uses, so it runs in a
Vercel function. In the app, `ImageResponse` could render the text layer itself, and sharp only
does the final composite.

**What the spike's compositor does** (`spikes/image-gen/composite.mjs`):
- Balanced line wrapping that prefers punctuation breaks.
- Headline size fitted to the zone.
- Charcoal or white text, whichever has the better WCAG contrast against the zone's mean colour.
- A feathered scrim when contrast is under 4.5:1 or the zone is busy.
- The mint CTA pill from the brand.

A composite takes 0.2 to 0.5 s locally, and the first call includes font loading.

## Does the evidence support the hybrid?

**It weakens it as the default way to put text into the ad, and supports it for edits and
guarantees.**

**What the hybrid was meant to fix**, and what happened:

| Hybrid's claim | Result in this sample |
|---|---|
| Models misspell copy | Not seen: 60/60 exact, 18/18 edits exact. Short English copy only. |
| Text lands outside the safe zone | Partly true: 18/60 A images had text outside it. B places text in the zone by construction. |
| Text edits are slow and costly | True: 5-60 s and $0.02-0.17 per A edit, against about 0.3 s and $0 for B. |
| Exact brand font | True only for B. A's models pick their own typeface. |

**What the hybrid costs:**
- It relies on models honouring a reserved zone. Judged clean: 21/54 upper, 5/51 mid.
  Usable: 63/105. 38/105 were pasted panels or seams.
- It needs a scrim on two thirds of images.
- On a v1 compositor it looks more templated than model-designed ads.

**Defending the hybrid against "headline and CTA rendered inside the image" would rest on:**
1. **The deliverable is one flattened 1080x1920 image** with the text baked into its pixels.
   Nothing is overlaid at delivery time, so in the output file the text is inside the image.
   The brief's wording doesn't say the model has to draw the letters.
2. **The brief's own quality bar:** "legible on-image text" and an edit/regenerate loop.
   - B guarantees exact copy, contrast (WCAG check plus scrim), safe-zone placement and the
     brand font on every image.
   - It makes text edits instant and free.
   - A delivered these in this sample only by outcome, not by guarantee: placement failed 30% of
     the time, and there is no font control.
3. **Integration that holds up under human scoring.** This is the weakest leg today. It depends
   on the contact-sheet scores and probably on a better compositor (layout per image, larger
   type, a scrim that follows the scene). If B scores clearly below A on layout and brand fit,
   points 1 and 2 are a technical defence of a visibly worse ad.

**Shapes the evidence leaves open,** none tested end to end here:
- A for first generation, with OCR verification and a retry on misplacement.
- B for text edits on images whose zone the judge calls clean.
- A text-free image from a model that honours zones well, with a per-image layout.

## Caveats

- **Sample sizes are small:** 10 A images per model, 9 per zone per model for B. One brand,
  three products. Treat per-model rates as indicative, not ranked.
- **Copy was short and English.** Longer copy, prices, other scripts and small legal text may
  break A in ways this didn't test.
- **Every judge is a model.** OCR, the zone judge and the fidelity judge all use
  `anthropic/claude-sonnet-5.5`. It ignores `temperature`, so they are not deterministic, and
  each image was judged once. I spot-checked the zone and fidelity verdicts against the
  montages: they match on the clear cases. The zone judge is stricter than I would be on
  blurred-foreground "panels".
- **Prompts were the same for every model** and not tuned per model. The B prompt describes
  the zone in words and percentages. Per-model prompt work might move B compliance.
- **Flux moderation refused 4 jobs:** Leopard B mid x3 and the Leopard "warmer" re-prompt, with
  2 attempts each. All are logged as errors. The prompts were not reworded to get past the filter.
- **The pixel metric is a weak proxy.** It misses panels and over-flags fine texture. The
  judge columns are the better guide, and the human scores better still.

## What's left

- **Your scores.** Open `spikes/image-gen/contact-sheet.html`, score with Blind on (labels hidden,
  order shuffled), then export the JSON. The scores will settle the integration question.
- **Spike libraries.** The spike added sharp, satori, @resvg/resvg-js and @fontsource
  (Exo 2, Roboto), only inside `spikes/image-gen/`. If the app adopts the compositor, those need
  a line in docs/decisions.md under an eng issue.
- **Node 22.** The repo root still has no Node version pin. AI SDK v7 needs Node 22+.
