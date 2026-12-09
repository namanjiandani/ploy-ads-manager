# OCR bake-off: 2026-12-09

Images from: r1 (`2026-12-09-images-c274b72-gpt-image-2.6-sunburst-ocr-retest-r1.jsonl`), r2 (`2026-12-09-images-c274b72-gpt-image-2.6-sunburst-ocr-retest-r2.jsonl`), price83 (`2026-12-09-images-76d645f-gpt-image-2.6-sunburst-v3-price83.jsonl`), web-v3 (`2026-12-09-images-20e0fee+dirty-gpt-image-2.6-sunburst-website-v3.jsonl`).

30 images (15 with a price), 4 readers, no fallback, 76s wall. Agreement is per image against the reference read in this same run. **Text**: headline and CTA exact verdicts. **Price**: the price exact verdict (images with a price). **Extra**: extra text found or not (#83). **Band**: in/out of the placement's band. **All checks**: every one of those the same. **Verdict**: the same overall pass/fail (`passed`, what triggers the app's retry). `sonnet-reread` is Sonnet reading each image a second time: the noise floor.

| Reader | Text | Price | Extra | Band | All checks | Verdict (pass/fail) | Passes all | Errors | p50 / p90 | $/check |
|---|---|---|---|---|---|---|---|---|---|---|
| sonnet (`claude-sonnet-5.5`) · reference | 100% (30/30) | 100% (15/15) | 100% (30/30) | 100% (30/30) | 100% (30/30) | 100% (30/30) | 97% (29/30) | 0 | 2.9 / 3.5 s | $0.0069 |
| sonnet-reread (`claude-sonnet-5.5`) | 100% (30/30) | 100% (15/15) | 100% (30/30) | 97% (29/30) | 97% (29/30) | 97% (29/30) | 100% (30/30) | 0 | 2.9 / 3.5 s | $0.0069 |
| haiku (`claude-haiku-5.5`) | 100% (30/30) | 100% (15/15) | 100% (30/30) | 97% (29/30) | 97% (29/30) | 97% (29/30) | 100% (30/30) | 0 | 4.0 / 5.9 s | $0.0006 |
| luna (`gpt-6-luna`) | 100% (30/30) | 100% (15/15) | 100% (30/30) | 97% (29/30) | 97% (29/30) | 97% (29/30) | 100% (30/30) | 0 | 4.0 / 5.1 s | $0.0005 |

## Disagreements with the reference

Each read: h/c/p = headline/CTA/price exact (1/0, - when no price), x = extra text found, b = inside the band, then the overall verdict.

| Image | Reader | Reader's read | Reference read |
|---|---|---|---|
| `price83/web.loopy.offer#1` (`evals/.cache/images/2026-12-09-images-76d645f-gpt-image-2.6-sunburst-v3-price83/web.loopy.offer-a1.png`) | sonnet-reread | h1 c1 p1 x0 b1 PASS: H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" | h1 c1 p1 x0 b0 FAIL out:side: H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" |
| `price83/web.loopy.offer#1` (`evals/.cache/images/2026-12-09-images-76d645f-gpt-image-2.6-sunburst-v3-price83/web.loopy.offer-a1.png`) | haiku | h1 c1 p1 x0 b1 PASS: H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" | h1 c1 p1 x0 b0 FAIL out:side: H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" |
| `price83/web.loopy.offer#1` (`evals/.cache/images/2026-12-09-images-76d645f-gpt-image-2.6-sunburst-v3-price83/web.loopy.offer-a1.png`) | luna | h1 c1 p1 x0 b1 PASS: H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" | h1 c1 p1 x0 b0 FAIL out:side: H "Holiday sale ends Dec 24. Loop in." · C "Shop holiday cases" · P "$39.99" |
