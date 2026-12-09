# Eval `images`: 2026-12-09, commit `656b208`

Model `openai/gpt-image-2.6-sunburst`; prompts art_direction@1 (claude-haiku-5.5) + image_generate@4; Track 5 art direction: 24 website briefs, 8 products; 1 run per case. 255s wall, 28 images, 0 cases with no image. Image calls p50 31.6 s, p90 36.4 s; whole case (draw, check, retry) p50 37 s, p90 73 s. Images $1.520 ($0.054 per image), OCR $0.016.

| Metric | Result |
|---|---|
| Pass (kept image: headline, CTA, price, band, no extra text) | 92% (22/24) |
| First-pass | 83% (20/24) |
| Needed the retry | 17% (4/24) |
| Headline exact | 100% (24/24) |
| CTA exact | 100% (24/24) |
| Price exact (cases with a price) | 100% (12/12) |
| Inside the placement's band | 92% (22/24) |
| No extra text (#83) | 100% (24/24) |
| Website generates | 92% (22/24) |
| Instagram generates | n/a |
| Edits | n/a |

## Cases

| Case | Placement | Images | 1st | Final | Headline | CTA | Price | Band | Image s | Cost | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `art.loopy.sand-dollar-checkered.problem-solution` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 33 | 0.050 |  |
| `art.loopy.sand-dollar-checkered.social-proof` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 33 | 0.050 |  |
| `art.loopy.sand-dollar-checkered.feature` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 28 | 0.050 |  |
| `art.loopy.java-dots.lifestyle` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 33 | 0.050 |  |
| `art.loopy.java-dots.problem-solution` | website | 2 | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ | 33 + 31 | 0.100 | out of band: bottom; #2 problems: the button ended at 96% of the height; keep the bottom 6% clear, so move it up |
| `art.loopy.java-dots.social-proof` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 33 | 0.050 |  |
| `art.fishwife.smoked-salmon-with-flybyjing-sichuan-chili-crisp.problem-solution` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 35 | 0.056 |  |
| `art.fishwife.smoked-salmon-with-flybyjing-sichuan-chili-crisp.gift` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 31 | 0.056 |  |
| `art.fishwife.smoked-salmon-with-flybyjing-sichuan-chili-crisp.feature` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 33 | 0.056 |  |
| `art.fishwife.the-spicy-trio.problem-solution` | website | 2 | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ | 36 + 40 | 0.112 | out of band: bottom; #2 problems: the button ended at 97% of the height; keep the bottom 6% clear, so move it up |
| `art.fishwife.the-spicy-trio.feature` | website | 2 | ✗ | ✓ | ✓ | ✓ | – | ✓ | 38 + 34 | 0.112 | #1 problems: the headline came within 5% of a side edge; keep 6% clear |
| `art.fishwife.the-spicy-trio.gift` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 34 | 0.056 |  |
| `art.dieux.instant-angel.problem-solution` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 30 | 0.055 |  |
| `art.dieux.instant-angel.social-proof` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 27 | 0.055 |  |
| `art.dieux.instant-angel.feature` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 28 | 0.055 |  |
| `art.dieux.star-powered-skin-gift-set.problem-solution` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 31 | 0.055 |  |
| `art.dieux.star-powered-skin-gift-set.social-proof` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 27 | 0.055 |  |
| `art.dieux.star-powered-skin-gift-set.gift` | website | 2 | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | 29 + 30 | 0.111 | #1 problems: the headline read "Gift two award- winning bestsellers" instead of exactly "Gift two award-winning bestsellers" |
| `art.allbirds.womens-wool-runner-up-mizzles-medium-grey.problem-solution` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 32 | 0.056 |  |
| `art.allbirds.womens-wool-runner-up-mizzles-medium-grey.feature` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 32 | 0.056 |  |
| `art.allbirds.womens-wool-runner-up-mizzles-medium-grey.lifestyle` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 36 | 0.056 |  |
| `art.fellow.aiden-precision-coffee-maker.problem-solution` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 31 | 0.056 |  |
| `art.fellow.aiden-precision-coffee-maker.feature` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 31 | 0.056 |  |
| `art.fellow.aiden-precision-coffee-maker.social-proof` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 28 | 0.056 |  |

Contact sheet (both arms): `evals/out/2026-12-09-images-656b208-art-direction-compare.html`.
