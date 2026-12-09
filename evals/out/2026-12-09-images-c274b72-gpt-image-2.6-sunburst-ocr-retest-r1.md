# Eval `images`: 2026-12-09, commit `c274b72`

Model `openai/gpt-image-2.6-sunburst`; prompts image_generate@3 · image_edit@4 · `fa49c3590e`; 8 cases; 1 run per case. 68s wall, 8 images, 0 cases with no image. Image calls p50 26.1 s, p90 31.3 s; whole case (draw, check, retry) p50 29 s, p90 35 s. Images $0.428 ($0.053 per image), OCR $0.056.

| Metric | Result |
|---|---|
| Pass (kept image: headline, CTA, price, band, no extra text) | 100% (8/8) |
| First-pass | 100% (8/8) |
| Needed the retry | 0% (0/8) |
| Headline exact | 100% (8/8) |
| CTA exact | 100% (8/8) |
| Price exact (cases with a price) | 100% (4/4) |
| Inside the placement's band | 100% (8/8) |
| No extra text (#83) | 100% (8/8) |
| Website generates | 100% (4/4) |
| Instagram generates | 100% (2/2) |
| Edits | 100% (2/2) |

## Cases

| Case | Placement | Images | 1st | Final | Headline | CTA | Price | Band | Image s | Cost | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `web.dieux.price` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 23 | 0.055 |  |
| `web.loopy.offer` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 31 | 0.050 |  |
| `web.fishwife.rules` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 31 | 0.056 |  |
| `web.fellow.minimal` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 25 | 0.055 |  |
| `ig.allbirds.price` | instagram | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 26 | 0.056 |  |
| `ig.loopy.rules` | instagram | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 28 | 0.050 |  |
| `edit.fellow.headline` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 24 | 0.053 | 0.0% pixels changed outside the text |
| `edit.dieux.lighting` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 30 | 0.053 | 87.8% pixels changed outside the text |

Contact sheet: `evals/out/2026-12-09-images-c274b72-gpt-image-2.6-sunburst-ocr-retest-r1.html` (open it in a browser).
