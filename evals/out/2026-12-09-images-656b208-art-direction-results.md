# Track 5 experiment: control vs art direction

24 briefs x 2 arms, Sunburst, 255s wall. Contact sheet: `evals/out/2026-12-09-images-656b208-art-direction-compare.html`. Blind label set: 24 pairs and 16 sets in `evals/images/label-set/` (`pnpm eval:label images`).

| Arm | Pass | First pass | Headline | CTA | Price | Band | No extra text | Retried | Image p50 | Spend (images + OCR) |
|---|---|---|---|---|---|---|---|---|---|---|
| control (image_generate@3) | 100% (24/24) | 96% (23/24) | 100% (24/24) | 100% (24/24) | 100% (12/12) | 100% (24/24) | 100% (24/24) | 4% (1/24) | 32.1 s | $1.35 + $0.01 |
| art_direction@1 + image_generate@4 | 92% (22/24) | 83% (20/24) | 100% (24/24) | 100% (24/24) | 100% (12/12) | 92% (22/24) | 100% (24/24) | 17% (4/24) | 31.6 s | $1.52 + $0.02 |

Bar: the art arm's pass and first-pass may trail the control by at most 1 case. Pass 22 vs 24 (**outside**), first pass 20 vs 23 (**outside**).

## Archetypes per product (art arm)

| Product | Plans | Distinct archetypes |
|---|---|---|
| loopy.sand-dollar-checkered | problem-solution → lifestyle_in_use; social-proof → lifestyle_in_use; feature → texture_macro | 2 |
| loopy.java-dots | lifestyle → lifestyle_in_use; problem-solution → lifestyle_in_use; social-proof → flat_lay | 2 |
| fishwife.smoked-salmon-with-flybyjing-sichuan-chili-crisp | problem-solution → lifestyle_in_use; gift → gift_moment; feature → texture_macro | 3 |
| fishwife.the-spicy-trio | problem-solution → lifestyle_in_use; feature → flat_lay; gift → gift_moment | 3 |
| dieux.instant-angel | problem-solution → lifestyle_in_use; social-proof → color_block; feature → texture_macro | 3 |
| dieux.star-powered-skin-gift-set | problem-solution → lifestyle_in_use; social-proof → color_block; gift → gift_moment | 3 |
| allbirds.womens-wool-runner-up-mizzles-medium-grey | problem-solution → lifestyle_in_use; feature → texture_macro; lifestyle → lifestyle_in_use | 2 |
| fellow.aiden-precision-coffee-maker | problem-solution → lifestyle_in_use; feature → texture_macro; social-proof → hero_still_life | 3 |

The control arm has no archetypes; its sameness is what the set view in the label page measures.

## Per case

| Case | Control | Art |
|---|---|---|
| `art.loopy.sand-dollar-checkered.problem-solution` | pass | pass |
| `art.loopy.sand-dollar-checkered.social-proof` | pass | pass |
| `art.loopy.sand-dollar-checkered.feature` | pass (retried) | pass |
| `art.loopy.java-dots.lifestyle` | pass | pass |
| `art.loopy.java-dots.problem-solution` | pass | FAIL (retried): the button ended at 96% of the height; keep the bottom 6% clear, so move it up |
| `art.loopy.java-dots.social-proof` | pass | pass |
| `art.fishwife.smoked-salmon-with-flybyjing-sichuan-chili-crisp.problem-solution` | pass | pass |
| `art.fishwife.smoked-salmon-with-flybyjing-sichuan-chili-crisp.gift` | pass | pass |
| `art.fishwife.smoked-salmon-with-flybyjing-sichuan-chili-crisp.feature` | pass | pass |
| `art.fishwife.the-spicy-trio.problem-solution` | pass | FAIL (retried): the button ended at 96% of the height; keep the bottom 6% clear, so move it up |
| `art.fishwife.the-spicy-trio.feature` | pass | pass (retried) |
| `art.fishwife.the-spicy-trio.gift` | pass | pass |
| `art.dieux.instant-angel.problem-solution` | pass | pass |
| `art.dieux.instant-angel.social-proof` | pass | pass |
| `art.dieux.instant-angel.feature` | pass | pass |
| `art.dieux.star-powered-skin-gift-set.problem-solution` | pass | pass |
| `art.dieux.star-powered-skin-gift-set.social-proof` | pass | pass |
| `art.dieux.star-powered-skin-gift-set.gift` | pass | pass (retried) |
| `art.allbirds.womens-wool-runner-up-mizzles-medium-grey.problem-solution` | pass | pass |
| `art.allbirds.womens-wool-runner-up-mizzles-medium-grey.feature` | pass | pass |
| `art.allbirds.womens-wool-runner-up-mizzles-medium-grey.lifestyle` | pass | pass |
| `art.fellow.aiden-precision-coffee-maker.problem-solution` | pass | pass |
| `art.fellow.aiden-precision-coffee-maker.feature` | pass | pass |
| `art.fellow.aiden-precision-coffee-maker.social-proof` | pass | pass |

## Owner's blind labels (2026-12-10, `evals/images/labels.json`)

**Pairs: control 16, art 7, tie 1 (24/24 labelled).** By the art arm's archetype:

| Archetype (art arm) | Art | Control | Tie |
|---|---|---|---|
| lifestyle_in_use, problem-solution briefs | 5 | 3 | 0 |
| lifestyle_in_use, other angles | 0 | 3 | 0 |
| texture_macro | 1 | 4 | 0 |
| color_block | 0 | 2 | 0 |
| flat_lay | 0 | 2 | 0 |
| hero_still_life | 0 | 1 | 0 |
| gift_moment | 1 | 1 | 1 |

- Reasons for control: "more professional", "cleaner", "better lighting", "product in focus", "packaging matters when it's a gift".
- Reasons for art: "brighter and more eye catching", "warmer colors", "better contrast and color variation", "size of product looks more correct".
- **Sets (8/16 rated):** variety art 2.75 vs control 2.50 (n = 4 each), too few to read.

**Verdict: `image_generate@4` does not ship as is.** The only place art direction won is lifestyle shots for problem-solution briefs (5-3); the macro, colour-block, flat-lay and still-life plans lost 1-9. `ART_DIRECTION_ENABLED` stays false.
