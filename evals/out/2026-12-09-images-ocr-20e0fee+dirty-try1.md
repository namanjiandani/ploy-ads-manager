# OCR bake-off: 2026-12-09

Images from: sunburst-v3 (`2026-12-09-images-20e0fee+dirty-gpt-image-2.6-sunburst-v3-try1.jsonl`).

8 images, 3 models, no fallback, 19s wall. Agreement is per image against anthropic/claude-sonnet-5.5 read in this same run: the exact/not-exact verdicts on headline, CTA and price (text), and the in/out-of-band verdict (band).

| Model | Text agreement | Band agreement | Both | Passes all checks | Errors | p50 / p90 | Cost per check |
|---|---|---|---|---|---|---|---|
| `anthropic/claude-sonnet-5.5` (reference) | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (8/8) | 0 | 2.8 / 4.0 s | $0.0069 |
| `anthropic/claude-haiku-5.5` | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (8/8) | 0 | 4.3 / 6.7 s | $0.0006 |
| `openai/gpt-6-luna` | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (8/8) | 0 | 3.6 / 5.4 s | $0.0004 |

## Disagreements

| Image | Model | Model read | Sonnet read |
|---|---|---|---|
