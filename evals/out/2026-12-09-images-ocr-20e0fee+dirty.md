# OCR bake-off: 2026-12-09

Images from: sunburst-v3 (`2026-12-09-images-20e0fee+dirty-gpt-image-2.6-sunburst-website-v3.jsonl`).

6 images, 3 models, no fallback, 16s wall. Agreement is per image against anthropic/claude-sonnet-5.5 read in this same run: the exact/not-exact verdicts on headline, CTA and price (text), and the in/out-of-band verdict (band).

| Model | Text agreement | Band agreement | Both | Passes all checks | Errors | p50 / p90 | Cost per check |
|---|---|---|---|---|---|---|---|
| `anthropic/claude-sonnet-5.5` (reference) | 100% (6/6) | 100% (6/6) | 100% (6/6) | 100% (6/6) | 0 | 3.2 / 3.5 s | $0.0071 |
| `anthropic/claude-haiku-5.5` | 100% (6/6) | 100% (6/6) | 100% (6/6) | 100% (6/6) | 0 | 4.1 / 6.5 s | $0.0006 |
| `openai/gpt-6-luna` | 100% (6/6) | 100% (6/6) | 100% (6/6) | 100% (6/6) | 0 | 4.2 / 6.3 s | $0.0005 |

## Disagreements

| Image | Model | Model read | Sonnet read |
|---|---|---|---|
