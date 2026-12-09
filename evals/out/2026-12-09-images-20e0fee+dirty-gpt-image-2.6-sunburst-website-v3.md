# Eval `images`: 2026-12-09, commit `20e0fee+dirty`

Model `openai/gpt-image-2.6-sunburst`; prompts image_generate@3 · image_edit@3 · `fa49c3590e`; website: 6 cases; 1 run per case. 61s wall, 6 images, 0 cases with no image. Image calls p50 24.3 s, p90 30.7 s; whole case (draw, check, retry) p50 28 s, p90 34 s. Images $0.322 ($0.054 per image), OCR $0.042.

| Metric | Result |
|---|---|
| Pass (kept image: headline, CTA, price, band) | 100% (6/6) |
| First-pass | 100% (6/6) |
| Needed the retry | 0% (0/6) |
| Headline exact | 100% (6/6) |
| CTA exact | 100% (6/6) |
| Price exact (cases with a price) | 100% (3/3) |
| Inside the placement's band | 100% (6/6) |
| Website generates | 100% (4/4) |
| Instagram generates | n/a |
| Edits | 100% (2/2) |

## Cases

| Case | Placement | Images | 1st | Final | Headline | CTA | Price | Band | Image s | Cost | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `web.dieux.price` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 22 | 0.055 |  |
| `web.loopy.offer` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 28 | 0.050 |  |
| `web.fishwife.rules` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 31 | 0.056 |  |
| `web.fellow.minimal` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 30 | 0.055 |  |
| `edit.fellow.headline` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 24 | 0.053 | 0.1% pixels changed outside the text |
| `edit.dieux.lighting` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 24 | 0.053 | 87.6% pixels changed outside the text |

Contact sheet: `evals/out/2026-12-09-images-20e0fee+dirty-gpt-image-2.6-sunburst-website-v3.html` (open it in a browser).
