# Eval `images`: 2026-12-08, commit `bdccb38`

Model `google/gemini-nano-banana-2.1`; prompts image_generate@2 · image_edit@2 · `d3bab3ea2d`; 8 cases; 1 run per case. 92s wall, 9 images, 0 cases with no image. Image calls p50 26.5 s, p90 31.9 s; whole case (draw, check, retry) p50 30 s, p90 58 s. Images $0.528 ($0.059 per image), OCR $0.062.

| Metric | Result |
|---|---|
| Pass (kept image: headline, CTA, price, band) | 100% (8/8) |
| First-pass | 88% (7/8) |
| Needed the retry | 13% (1/8) |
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
| `web.dieux.price` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 24 | 0.058 |  |
| `web.loopy.offer` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 24 | 0.057 |  |
| `web.fishwife.rules` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 27 | 0.062 |  |
| `web.fellow.minimal` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 32 | 0.056 |  |
| `ig.allbirds.price` | instagram | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 24 | 0.060 |  |
| `ig.loopy.rules` | instagram | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 28 | 0.062 |  |
| `edit.fellow.headline` | website | 2 | ✗ | ✓ | ✓ | ✓ | – | ✓ | 29 + 24 | 0.115 | 0.0% pixels changed outside the text |
| `edit.dieux.lighting` | website | 1 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | 28 | 0.059 | 84.3% pixels changed outside the text |

Contact sheet: `evals/out/2026-12-08-images-bdccb38-gemini-nano-banana-2.1-v2.html` (open it in a browser).
