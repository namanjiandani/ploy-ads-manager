# Eval `images`: 2026-12-08, commit `5a26e16`

Model `openai/gpt-image-2.6-sunburst`; prompts image_generate@1 · image_edit@1 · `c7a21eacfa`; 8 cases; 1 run per case. 67s wall, 8 images, 0 cases with no image. Image calls p50 28.6 s, p90 31.3 s; whole case (draw, check, retry) p50 31 s, p90 35 s. Images $0.424 ($0.053 per image), OCR $0.055.

| Metric | Result |
|---|---|
| Pass (kept image: headline, CTA, price, band) | 100% (8/8) |
| First-pass | 100% (8/8) |
| Needed the retry | 0% (0/8) |
| Headline exact | 100% (8/8) |
| CTA exact | 100% (8/8) |
| Price exact (cases with a price) | 100% (4/4) |
| Inside the placement's band | 100% (8/8) |
| Website generates | 100% (4/4) |
| Instagram generates | 100% (2/2) |
| Edits | 100% (2/2) |

## Cases

| Case | Placement | Images | 1st | Final | Headline | CTA | Price | Band | Image s | Cost | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `web.dieux.price` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 23 | 0.055 |  |
| `web.loopy.offer` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 28 | 0.049 |  |
| `web.fishwife.rules` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 31 | 0.055 |  |
| `web.fellow.minimal` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 28 | 0.055 |  |
| `ig.allbirds.price` | instagram | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 30 | 0.055 |  |
| `ig.loopy.rules` | instagram | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 30 | 0.049 |  |
| `edit.fellow.headline` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 29 | 0.053 | 0.0% pixels changed outside the text |
| `edit.dieux.lighting` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 29 | 0.053 | 91.5% pixels changed outside the text |

Contact sheet: `evals/out/2026-12-08-images-5a26e16-gpt-image-2.6-sunburst-v1.html` (open it in a browser).
