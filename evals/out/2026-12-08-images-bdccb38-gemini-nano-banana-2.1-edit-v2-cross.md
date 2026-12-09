# Eval `images`: 2026-12-08, commit `bdccb38`

Model `google/gemini-nano-banana-2.1`; prompts image_generate@2 · image_edit@2 · `d3bab3ea2d`; edit: 2 cases (edits of 2026-12-08-images-bdccb38-gpt-image-2.6-sunburst-v2.jsonl); 1 run per case. 55s wall, 3 images, 0 cases with no image. Image calls p50 22.5 s, p90 25.7 s; whole case (draw, check, retry) p50 25 s, p90 55 s. Images $0.170 ($0.057 per image), OCR $0.021.

| Metric | Result |
|---|---|
| Pass (kept image: headline, CTA, price, band) | 100% (2/2) |
| First-pass | 50% (1/2) |
| Needed the retry | 50% (1/2) |
| Headline exact | 100% (2/2) |
| CTA exact | 100% (2/2) |
| Price exact (cases with a price) | 100% (1/1) |
| Inside the placement's band | 100% (2/2) |
| Website generates | n/a |
| Instagram generates | n/a |
| Edits | 100% (2/2) |

## Cases

| Case | Placement | Images | 1st | Final | Headline | CTA | Price | Band | Image s | Cost | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `edit.fellow.headline` | website | 1 | ✓ | ✓ | ✓ | ✓ | – | ✓ | 23 | 0.056 | 4.2% pixels changed outside the text |
| `edit.dieux.lighting` | website | 2 | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | 26 + 22 | 0.114 | 86.2% pixels changed outside the text |

Contact sheet: `evals/out/2026-12-08-images-bdccb38-gemini-nano-banana-2.1-edit-v2-cross.html` (open it in a browser).
