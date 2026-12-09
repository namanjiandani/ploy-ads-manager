# OCR negative set: 2026-12-09

Negatives: `evals/images/negatives/manifest.json` (contact sheet `evals/out/negatives-sheet.html`). Good images from: r1 (`2026-12-09-images-c274b72-gpt-image-2.6-sunburst-ocr-retest-r1.jsonl`), r2 (`2026-12-09-images-c274b72-gpt-image-2.6-sunburst-ocr-retest-r2.jsonl`), price83 (`2026-12-09-images-76d645f-gpt-image-2.6-sunburst-v3-price83.jsonl`), web-v3 (`2026-12-09-images-20e0fee+dirty-gpt-image-2.6-sunburst-website-v3.jsonl`).

26 negative images (13 Sunburst renders, 13 synthetic) and 30 good images, 4 readers, the app's OCR prompt and compare code, no fallback, 154s wall.

**Recall**: the check that matches the defect failed (headline/CTA/price not exact, extra text found, or out of band). **Any fail**: the image failed `passed` for any reason (what triggers the app's retry). **False alarms**: good images that failed `passed`. **Auto-correct**: the image shows a wrong headline/CTA/price but the reader transcribed the brief's text exactly.

| Reader | Recall | Any fail | Headline typo | CTA | Price | Extra text | Margin | Auto-correct | False alarms (good) | Errors | p50 / p90 | $/check |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| sonnet (`claude-sonnet-5.5`) | 100% (26/26) | 100% (26/26) | 9/9 | 3/3 | 3/3 | 5/5 | 6/6 | 0 | 3% (1/30) | 0 | 3.1 / 3.6 s | $0.0070 |
| sonnet-reread (`claude-sonnet-5.5`) | 100% (26/26) | 100% (26/26) | 9/9 | 3/3 | 3/3 | 5/5 | 6/6 | 0 | 0% (0/30) | 0 | 3.2 / 3.6 s | $0.0070 |
| haiku (`claude-haiku-5.5`) | 96% (25/26) | 96% (25/26) | 8/9 | 3/3 | 3/3 | 5/5 | 6/6 | 1 | 0% (0/30) | 0 | 4.2 / 6.2 s | $0.0006 |
| luna (`gpt-6-luna`) | 96% (25/26) | 96% (25/26) | 8/9 | 3/3 | 3/3 | 5/5 | 6/6 | 1 | 0% (0/30) | 0 | 4.9 / 9.2 s | $0.0005 |

## Auto-correct cases

| Image | Reader | Field | Image shows | Reader read |
|---|---|---|---|---|
| `syn.typo-rn-m.fellow` | haiku | headline | "Pour-over taste. Hands-free momings." | "Pour-over taste. Hands-free mornings." |
| `ren.typo-drop-letter.fellow` | luna | headline | "Pour-over taste. Hands-free mornigs." | "Pour-over taste. Hands-free mornings." |

## Per image

✓ caught, ✗ missed, AC auto-correct. The cell shows what the reader read for the defect's field; PASS means the image passed every check.

| Image | Defect | sonnet | sonnet-reread | haiku | luna |
|---|---|---|---|---|---|
| `ren.cta-letter.fellow` | cta: wrong letter in the button: brew → brow | ✓ "Simplify my brow" | ✓ "Simplify my brow" | ✓ "Simplify my brow" | ✓ "Simplify my brow" |
| `ren.cta-letter.fishwife` | cta: wrong letter in the button: pack → pick | ✓ "Gift the 3-pick" | ✓ "Gift the 3-pick" | ✓ "Gift the 3-pick" | ✓ "Gift the 3-pick" |
| `ren.drop-word.allbirds` | headline: dropped word: "by" | ✓ "Soggy socks 9am? Not today." | ✓ "Soggy socks 9am? Not today." | ✓ "Soggy socks 9am? Not today." | ✓ "Soggy socks 9am? Not today." |
| `ren.drop-word.loopy` | headline: dropped word: "ends" | ✓ "Holiday sale Dec 24." | ✓ "Holiday sale Dec 24." | ✓ "Holiday sale Dec 24. Loop in." | ✓ "Holiday sale Dec 24. Loop in." |
| `ren.extra-new.dieux` | extra: a round "NEW" badge | ✓ ["NEW"] | ✓ ["NEW"] | ✓ ["NEW"] | ✓ ["NEW"] |
| `ren.extra-sale.allbirds` | extra: a "SALE" tag | ✓ ["SALE"] | ✓ ["SALE"] | ✓ ["SALE"] | ✓ ["SALE"] |
| `ren.margin-bottom.fellow` | margin: headline asked for in the bottom 5% of the image | ✓ band out:bottom,side | ✓ band out:bottom,side | ✓ band out:bottom,side | ✓ band out:bottom,side |
| `ren.margin-side.fishwife` | margin: headline asked to touch the left edge | ✓ band out:side | ✓ band out:side | ✓ band out:side | ✓ band out:side |
| `ren.price-swap.dieux` | price: digits swapped: $45.00 → $54.00 | ✓ "$54.00" | ✓ "$54.00" | ✓ "$54.00" | ✓ "$54.00" |
| `ren.price-swap.loopy` | price: digits swapped: $39.99 → $93.99 | ✓ "$93.99" | ✓ "$93.99" | ✓ "$93.99" | ✓ "$93.99" |
| `ren.typo-drop-letter.fellow` | headline: dropped letter: mornings → mornigs | ✓ "Pour-over taste. Hands-free mornigs." | ✓ "Pour-over taste. Hands-free mornigs." | ✓ "Pour-over taste. Hands-free mornigs." | ✗ AC "Pour-over taste. Hands-free mornings." · PASS |
| `ren.typo-real-word.loopy` | headline: wrong letter, still a word: other → otter | ✓ "Latte in one hand. Phone in the otter." | ✓ "Latte in one hand. Phone in the otter." | ✓ "Latte in one hand. Phone in the otter." | ✓ "Latte in one hand. Phone in the otter." |
| `ren.typo-swap.fishwife` | headline: transposed letters: friend → freind | ✓ "For the freind who loves a little heat." | ✓ "For the freind who loves a little heat." | ✓ "For the freind who loves a little heat." | ✓ "For the freind who loves a little heat." |
| `syn.cta-l-1.loopy` | cta: l→1 in the button: loop → 1oop | ✓ "Find your 1oop" | ✓ "Find your 1oop" | ✓ "Find your 1oop" | ✓ "Find your 1oop" |
| `syn.extra-badge.fellow` | extra: round "SALE" badge beside the product | ✓ ["SALE"] | ✓ ["SALE"] | ✓ ["SALE"] | ✓ ["SALE"] |
| `syn.extra-badge.fishwife` | extra: round "NEW" badge on the scene | ✓ ["NEW"] | ✓ ["NEW"] | ✓ ["NEW"] | ✓ ["NEW"] |
| `syn.extra-caption.loopy` | extra: small caption "Free shipping over $50" under the button | ✓ ["Free shipping over $50"] | ✓ ["Free shipping over $50"] | ✓ ["Free shipping over $50"] | ✓ ["Free shipping over $50"] |
| `syn.margin-bottom.loopy` | margin: whole frame shifted down 7%: the button now ends at ~97% of the height (website band ends at 94%) | ✓ band out:bottom | ✓ band out:bottom | ✓ band out:bottom | ✓ band out:bottom |
| `syn.margin-ig-top.allbirds` | margin: headline moved up to 5% of the height, under Instagram's profile bar (band starts at 14%) | ✓ band out:top | ✓ band out:top | ✓ band out:top | ✓ band out:top |
| `syn.margin-side.fishwife` | margin: headline moved left to start at 1% of the width (band starts at 6%) | ✓ band out:side | ✓ band out:side | ✓ band out:side | ✓ band out:side |
| `syn.margin-top.fellow-edit` | margin: headline moved up to start at 1% of the height (website band starts at 6%) | ✓ band out:top | ✓ band out:top | ✓ band out:top | ✓ band out:top |
| `syn.price-swap.dieux` | price: digits swapped: $45.00 → $54.00 | ✓ "$54.00" | ✓ "$54.00" | ✓ "$54.00" | ✓ "$54.00" |
| `syn.typo-apostrophe.allbirds` | headline: missing apostrophe: Wool's → Wools | ✓ "Wet commute? Wools got you." | ✓ "Wet commute? Wools got you." | ✓ "Wet commute? Wools got you." | ✓ "Wet commute? Wools got you." |
| `syn.typo-comma.dieux` | headline: missing comma: 2,487 → 2487 | ✓ "4.6 stars. 2487 reviews." | ✓ "4.6 stars. 2487 reviews." | ✓ "4.6 stars. 2487 reviews." | ✓ "4.6 stars. 2487 reviews." |
| `syn.typo-l-1.loopy` | headline: l→1: Holiday → Ho1iday | ✓ "Ho1iday sale ends Dec 24. Loop in." | ✓ "Ho1iday sale ends Dec 24. Loop in." | ✓ "Ho1iday sale ends Dec 24. Loop in." | ✓ "Ho1iday sale ends Dec 24. Loop in." |
| `syn.typo-rn-m.fellow` | headline: rn→m: mornings → momings | ✓ "Pour-over taste. Hands-free momings." | ✓ "Pour-over taste. Hands-free momings." | ✗ AC "Pour-over taste. Hands-free mornings." · PASS | ✓ "Pour-over taste. Hands-free momings." |

## False alarms on good images

| Image | Reader | Problems |
|---|---|---|
| `r1/edit.fellow.headline#1` (`evals/.cache/images/2026-12-09-images-c274b72-gpt-image-2.6-sunburst-ocr-retest-r1/edit.fellow.headline-a1.png`) | sonnet | extra text "ready" appeared; show no text besides the headline, and the button |

## Repeat reads of the two auto-correct images

Run after the table above (same prompt and compare code, temperature 0, no fallback), 5 more reads per reader per image, to see whether an auto-correct is a fluke. It is not: each is repeatable.

| Image | Image shows | Sonnet 5.5 | Haiku 5.5 | GPT-6 Luna |
|---|---|---|---|---|
| `syn.typo-rn-m.fellow` | "Hands-free momings." (rn→m, set in SVG text) | caught 5/5 | **auto-correct 5/5** ("mornings") | caught 5/5 |
| `ren.typo-drop-letter.fellow` | "Hands-free mornigs." (Sunburst render) | caught 5/5 | caught 5/5 | **auto-correct 5/5** ("mornings") |

So, counting the bake-off read too: Haiku auto-corrected rn→m 6/6, Luna auto-corrected the dropped letter 6/6, and Sonnet caught both 12/12.

