# Eval `images`: 2026-12-09, commit `20e0fee+dirty`

Model `openai/gpt-image-2.6-sunburst`; prompts image_generate@3 · image_edit@3 · `43fb8c305c`; 8 cases; 1 run per case. 63s wall, 8 images, 0 cases with no image. Image calls p50 25.5 s, p90 28.1 s; whole case (draw, check, retry) p50 29 s, p90 32 s. Images $0.428 ($0.053 per image), OCR $0.055.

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
| `web.dieux.price` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 22 | 0.055 |  |
| `web.loopy.offer` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 28 | 0.050 |  |
| `web.fishwife.rules` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 28 | 0.056 |  |
| `web.fellow.minimal` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 27 | 0.055 |  |
| `ig.allbirds.price` | instagram | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 26 | 0.056 |  |
| `ig.loopy.rules` | instagram | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 25 | 0.050 |  |
| `edit.fellow.headline` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 24 | 0.053 | 0.1% pixels changed outside the text |
| `edit.dieux.lighting` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 27 | 0.053 | 87.3% pixels changed outside the text |

Contact sheet: `evals/out/2026-12-09-images-20e0fee+dirty-gpt-image-2.6-sunburst-v3-try1.html` (open it in a browser).
