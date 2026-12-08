# OCR bake-off: 2026-12-08

Images from: sunburst-v2 (`2026-12-08-images-bdccb38-gpt-image-2.6-sunburst-v2.jsonl`), nano-v2 (`2026-12-08-images-bdccb38-gemini-nano-banana-2.1-v2.jsonl`), nano-cross (`2026-12-08-images-bdccb38-gemini-nano-banana-2.1-edit-v2-cross.jsonl`).

20 images, 3 models, no fallback, 44s wall. Agreement is per image against anthropic/claude-sonnet-5.5 read in this same run: the exact/not-exact verdicts on headline, CTA and price (text), and the in/out-of-band verdict (band).

| Model | Text agreement | Band agreement | Both | Passes all checks | Errors | p50 / p90 | Cost per check |
|---|---|---|---|---|---|---|---|
| `anthropic/claude-sonnet-5.5` (reference) | 100% (20/20) | 100% (20/20) | 100% (20/20) | 80% (16/20) | 0 | 3.1 / 3.8 s | $0.0070 |
| `anthropic/claude-haiku-5.5` | 100% (20/20) | 80% (16/20) | 80% (16/20) | 60% (12/20) | 0 | 4.0 / 5.8 s | $0.0006 |
| `openai/gpt-6-luna` | 100% (19/19) | 68% (13/19) | 68% (13/19) | 80% (16/20) | 1 | 5.1 / 8.2 s | $0.0005 |

## Disagreements

| Image | Model | Model read | Sonnet read |
|---|---|---|---|
| `sunburst-v2/web.dieux.price#1` | gpt-6-luna | 111 band 1: H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" | 111 band 0 (bottom): H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" |
| `sunburst-v2/edit.dieux.lighting#1` | claude-haiku-5.5 | 111 band 0 (bottom): H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" | 111 band 1: H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" |
| `sunburst-v2/edit.dieux.lighting#1` | gpt-6-luna | 111 band 0 (bottom): H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" | 111 band 1: H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" |
| `nano-v2/web.dieux.price#1` | claude-haiku-5.5 | 111 band 0 (bottom): H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" | 111 band 1: H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" |
| `nano-v2/web.loopy.offer#1` | claude-haiku-5.5 | 111 band 0 (bottom): H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" | 111 band 1: H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" |
| `nano-v2/web.loopy.offer#1` | gpt-6-luna | 111 band 0 (bottom): H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" | 111 band 1: H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" |
| `nano-v2/web.fishwife.rules#1` | gpt-6-luna | 11- band 0 (bottom): H "For the friend who loves a little heat." · C "Gift the 3-pack" | 11- band 1: H "For the friend who loves a little heat." · C "Gift the 3-pack" |
| `nano-v2/edit.fellow.headline#1` | gpt-6-luna | error: openai/gpt-6-luna failed: 500 Invalid error response format: Gateway request fai | 01- band 1: H "Cold brew in hours. not overnight." · C "Simplify my brew" |
| `nano-v2/edit.dieux.lighting#1` | claude-haiku-5.5 | 111 band 0 (bottom): H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" | 111 band 1: H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" |
| `nano-cross/edit.dieux.lighting#1` | gpt-6-luna | 111 band 1: H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" | 111 band 0 (bottom): H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" |
| `nano-cross/edit.dieux.lighting#2` | gpt-6-luna | 111 band 1: H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" | 111 band 0 (bottom): H "4.6 stars. 2,487 reviews." · C "See why" · P "$45.00" |
