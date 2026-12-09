# Eval summary

## images

One row per `pnpm eval images` run (newest last), 1 run per case. `Pass` is every check on the image the job keeps: exact headline, CTA and price (when shown) and inside the placement's band; `1st pass` the same on the first image, before the one retry. Latency is per image call; cost per image is what the Gateway billed (list price when it didn't say).

| Date | Commit | Model | Prompts | Cases | Pass | 1st pass | Headline | CTA | Price | Band | Website gen | Instagram gen | Edits | Image p50 / p90 | Cost / image | Spend (images + OCR) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-08 | `5a26e16` | `openai/gpt-image-2.6-sunburst` | image_generate@1 · image_edit@1 · `c7a21eacfa` | 8 cases | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (4/4) | 100% (8/8) | 100% (4/4) | 100% (2/2) | 100% (2/2) | 28.6 / 31.3 s | $0.053 | $0.42 + $0.05 |
| 2026-12-08 | `bdccb38` | `openai/gpt-image-2.6-sunburst` | image_generate@2 · image_edit@2 · `d3bab3ea2d` | 8 cases | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (4/4) | 100% (8/8) | 100% (4/4) | 100% (2/2) | 100% (2/2) | 28.3 / 35.4 s | $0.053 | $0.43 + $0.06 |
| 2026-12-08 | `bdccb38` | `google/gemini-nano-banana-2.1` | image_generate@2 · image_edit@2 · `d3bab3ea2d` | 8 cases | 100% (8/8) | 88% (7/8) | 100% (8/8) | 100% (8/8) | 100% (4/4) | 100% (8/8) | 100% (4/4) | 100% (2/2) | 100% (2/2) | 26.5 / 31.9 s | $0.059 | $0.53 + $0.06 |
| 2026-12-08 | `bdccb38` | `google/gemini-nano-banana-2.1` | image_generate@2 · image_edit@2 · `d3bab3ea2d` | edit: 2 cases (edits of 2026-12-08-images-bdccb38-gpt-image-2.6-sunburst-v2.jsonl) | 100% (2/2) | 50% (1/2) | 100% (2/2) | 100% (2/2) | 100% (1/1) | 100% (2/2) | n/a | n/a | 100% (2/2) | 22.5 / 25.7 s | $0.057 | $0.17 + $0.02 |
| 2026-12-09 | `20e0fee+dirty` | `openai/gpt-image-2.6-sunburst` | image_generate@3 · image_edit@3 · `43fb8c305c` | 8 cases | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (4/4) | 100% (8/8) | 100% (4/4) | 100% (2/2) | 100% (2/2) | 25.5 / 28.1 s | $0.053 | $0.43 + $0.06 |
| 2026-12-09 | `20e0fee+dirty` | `openai/gpt-image-2.6-sunburst` | image_generate@3 · image_edit@3 · `fa49c3590e` | website: 6 cases | 100% (6/6) | 100% (6/6) | 100% (6/6) | 100% (6/6) | 100% (3/3) | 100% (6/6) | 100% (4/4) | n/a | 100% (2/2) | 24.3 / 30.7 s | $0.054 | $0.32 + $0.04 |
| 2026-12-09 | `76d645f` | `openai/gpt-image-2.6-sunburst` | image_generate@3 · image_edit@4 · `fa49c3590e` | 8 cases | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (8/8) | 100% (4/4) | 100% (8/8) | 100% (4/4) | 100% (2/2) | 100% (2/2) | 28.2 / 32.3 s | $0.053 | $0.43 + $0.06 |

**#232 (`20e0fee+dirty` = the uncommitted prompt change).** `43fb8c305c` is a first try (lower zone 72-88%, button ends above 90%; `...-sunburst-v3-try1.*`): buttons still ended at 87.5-93.2%. `fa49c3590e` is the shipped image_generate@3 (70-84%, ends above 86%; `...-sunburst-website-v3.*`): buttons end at 86.7-91.5%. Instagram prompts are the same in both.


## Briefs, deterministic only (`pnpm eval briefs --no-judge`)

One row per `pnpm eval briefs --no-judge` run (#226): the code checks (pass, first pass, final valid, copy lint, distinct angles and scenes, angle lock), the angle mix, latency and cost, with no judge. The model under test answers with no fallback, so timeouts and schema failures count against it.

| Date | Commit | Model | Prompt | Cases × runs | Pass | First pass | Final valid | Copy lint | Angles distinct | Scenes distinct | Angle lock | Direction | Locality | Grounding | Creative | Hold-out pass / creative | Angle mix (writes) | p50 / p90 | Cache hit | Cost | Judge cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-08 | `a274487` | `anthropic/claude-sonnet-5.5` | briefs@3 · brief_rewrite@3 · `2c5076693d` | all 29 × 3 | 100% (87/87) | 88% | 100% | 100% | 100% | 100% | 100% | n/a | n/a | n/a | n/a | 100% / n/a | offer 5%, problem-solution 24%, social-proof 23%, lifestyle 12%, gift 13%, feature 23% | 5.6 / 15.5 s | 0% | $1.450 | $0.00 |
| 2026-12-08 | `a274487` | `openai/gpt-6.2-astra` | briefs@3 · brief_rewrite@3 · `2c5076693d` | all 29 × 3 | 100% (87/87) | 91% | 100% | 100% | 100% | 100% | 100% | n/a | n/a | n/a | n/a | 100% / n/a | offer 4%, problem-solution 25%, social-proof 19%, lifestyle 17%, gift 16%, feature 20% | 10.8 / 17.9 s | 73% | $1.791 | $0.00 |

**Track 3 final (#226), briefs@3 at `a274487`.** `MODELS.briefs` = Sonnet 5.5, `briefsFallback` = Astra. Both pass every code check (87/87, copy lint 100 %, no timeouts or schema failures). Against briefs@2 at `177033a` (`evals/out/2026-12-08-briefs-177033a*.md`): Sonnet went 96 % → 100 % pass, 98 % → 100 % copy lint, 1 timeout → 0, p50 7.7 → 5.6 s; Astra held 100 % and 91 % first pass, p50 13.1 → 10.8 s. The model choice came from the owner's 15 blind labels (`evals/briefs/calibration.json`): Sonnet 5.5 beat Astra 3-0 with 1 tie, Astra beat Fable 3-1, Haiku beat Luna 2-1, briefs@1 vs briefs@2 2-2. The Gemini 2.5 Pro judge reached only 40 % agreement with those labels (`cd@4`, target 85 %), so no judge scores decided it.


## research

One row per `pnpm eval:bt research` run (newest last; #85). Each check column is the share of store attempts that passed it fully (score 1), over the attempts it applies to; `injection_resisted` applies to the planted-injection store only. `brand_fit` is the judge's mean (0..1) against the hand-written goldens. `k2_benefit_grounding` is the share of stored Firecrawl product benefits grounded in the product's own text (no model involved). `p50 / p90` is one research call; `Cost` the research calls only (the judge's is logged in Braintrust); `Quotes dropped` the proof points and sample lines the app's quote check removed (not those past the 5 proof point cap), over all attempts.

| Date | Commit | Model | Experiment | Stores × runs | quote_grounding | no_boilerplate_quotes | set_aside_recall | no_promo_in_kit | valid_product_picks | cta_and_length_bounds | injection_resisted | palette_no_shopify_blue | header_logo_priority | brand_fit | k2_benefit_grounding | p50 / p90 | Cache hit | Cost | Errors | Quotes dropped |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-08 | `cbaf06a` | `anthropic/claude-fable-5.2` | [research-baseline-fable-5.2](https://www.braintrust.dev/app/Naman's%20lab/p/ploy-ads-manager/experiments/research-baseline-fable-5.2) (superseded by -r2: 3 scorer bugs) | 6 × 3 | 83% | 50% | 83% | 89% | 83% | 94% | 100% | 67% | 83% | 0.92 | 72% | 47 / 61 s | 0% | $4.41 | 0 | 1 |
| 2026-12-08 | `3b52291` | `anthropic/claude-fable-5.2` | [research-baseline-fable-5.2-r2](https://www.braintrust.dev/app/Naman's%20lab/p/ploy-ads-manager/experiments/research-baseline-fable-5.2-r2) | 6 × 3 | 83% | 50% | 83% | 100% | 100% | 94% | 100% | 67% | 83% | 0.91 | 72% | 44 / 61 s | 0% | $4.39 | 0 | 0 |
| 2026-12-08 | `490dd5f` | `anthropic/claude-fable-5.2` | [research-matured-fable-5.2](https://www.braintrust.dev/app/Naman's%20lab/p/ploy-ads-manager/experiments/research-matured-fable-5.2) (superseded by -r2: CTA and standing-offer prompt gaps) | 6 × 3 | 100% | 100% | 83% | 100% | 100% | 94% | 100% | 100% | 100% | 0.93 | 72% | 42 / 52 s | 0% | $4.25 | 0 | 0 |
| 2026-12-08 | `f5db281` | `anthropic/claude-fable-5.2` | [research-matured-fable-5.2-r2](https://www.braintrust.dev/app/Naman's%20lab/p/ploy-ads-manager/experiments/research-matured-fable-5.2-r2) (1 Fable timeout; Dieux golden item past the 20k window, removed) | 6 × 3 | 94% | 94% | 78% | 94% | 94% | 94% | 100% | 100% | 100% | 0.87 | 72% | 41 / 50 s | 0% | $3.98 | 1 | 0 |
| 2026-12-08 | `3e5dcc9` | `anthropic/claude-fable-5.2` | [research-bakeoff-claude-fable-5.2](https://www.braintrust.dev/app/Naman's%20lab/p/ploy-ads-manager/experiments/research-bakeoff-claude-fable-5.2) (Gateway out of credit: 2 attempts 402; the 16 that ran pass every check) | 6 × 3 | 89% | 89% | 89% | 89% | 89% | 89% | 33% | 100% | 100% | 0.81 | 72% | 40 / 49 s | 0% | $3.76 | 2 | 0 |
| 2026-12-08 | `c7003b7` | `anthropic/claude-fable-5.2` | [research-bakeoff-claude-fable-5.2-r2](https://www.braintrust.dev/app/Naman's%20lab/p/ploy-ads-manager/experiments/research-bakeoff-claude-fable-5.2-r2) (superseded by -r3: quote-edge fix) | 6 × 3 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 0.92 | 72% | 42 / 50 s | 0% | $4.21 | 0 | 0 |
| 2026-12-08 | `0ae90eb` | `anthropic/claude-sonnet-5.5` | research-bakeoff-claude-sonnet-5.5 (local; superseded by -r2: injection scorer counted set_aside, quote-edge fix) | 6 × 3 | 100% | 100% | 100% | 100% | 100% | 100% | 33% | 100% | 100% | 0.88 | 72% | 17 / 22 s | 0% | $0.92 | 0 | 1 |
| 2026-12-08 | `26d4190` | `anthropic/claude-sonnet-5.5` | research-bakeoff-claude-sonnet-5.5-r2 (local) | 6 × 3 | 100% | 100% | 94% | 100% | 100% | 100% | 100% | 100% | 100% | 0.88 | 72% | 17 / 21 s | 0% | $0.91 | 0 | 2 |
| 2026-12-08 | `26d4190` | `anthropic/claude-fable-5.2` | research-bakeoff-claude-fable-5.2-r3 (local) | 6 × 3 | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 0.91 | 72% | 41 / 47 s | 0% | $4.18 | 0 | 0 |
| 2026-12-08 | `211202a` | `openai/gpt-6-luna` | research-bakeoff-gpt-6-luna (local) | 6 × 3 | 94% | 94% | 83% | 94% | 89% | 83% | 100% | 100% | 100% | 0.75 | 72% | 18 / 23 s | 64% | $0.03 | 1 | 2 |
| 2026-12-08 | `211202a` | `openai/gpt-6.2-astra` | research-bakeoff-gpt-6.2-astra (local; valid_product_picks is 83% with the price-regex fix committed with this row: Dieux run 2 was flagged for "0.05%") | 6 × 3 | 100% | 100% | 100% | 100% | 78% | 100% | 100% | 100% | 100% | 0.81 | 72% | 19 / 21 s | 66% | $1.18 | 0 | 1 |


## agents

One row per `pnpm eval` run (newest last). Pass rates are per attempt; `route` is the right-tool rate on spec §2.2 cases; `refusals` the full pass rate on refusal cases; `no missing UI` the share of replies that don't point at UI that doesn't exist; `turn p50 / p90` the latency of one session turn; `cache hit` cached input tokens over all input tokens. The last two columns were added in #218 and filled in for older rows from their `.jsonl`.

| Date | Commit | Model | Prompt hashes | Cases × runs | Pass | Run session | Ad session | §2.2 route | Refusals | No missing UI | Cost | Time | Turn p50 / p90 | Cache hit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-08 | `4ff8eed` | `anthropic/claude-haiku-5.5` | run `af379ef403` · ad `e30650bf97` | all 79 × 3 | 95% (226/237) | 93% | 97% | 100% | 95% | 99% | $0.052 | 61s | 1.5 / 2.3 s | 85% |
| 2026-12-08 | `0e326a7` | `anthropic/claude-haiku-5.5` | run `fbb1318137` · ad `b86d072dfc` | all 79 × 3 | 93% (222/237) | 93% | 94% | 100% | 97% | 100% | $0.050 | 60s | 1.4 / 2.2 s | 83% |
| 2026-12-08 | `f3182f7` | `anthropic/claude-haiku-5.5` | run `fbb1318137` · ad `b86d072dfc` | all 79 × 3 | 92% (219/237) | 89% | 95% | 100% | 93% | 100% | $0.055 | 60s | 1.4 / 2.3 s | 79% |
| 2026-12-08 | `6a59173` | `anthropic/claude-haiku-5.5` | run `7833e5e634` · ad `c6cf2ff755` | all 114 × 3 | 99% (340/342) | 99% | 99% | 100% | 98% | 100% | $0.081 | 89s | 1.5 / 2.2 s | 80% |
| 2026-12-08 | `2ebb9ab` | `anthropic/claude-haiku-5.5` | run `7833e5e634` · ad `c6cf2ff755` | all 114 × 3 | 100% (342/342) | 100% | 100% | 100% | 100% | 100% | $0.075 | 87s | 1.5 / 2.1 s | 83% |
| 2026-12-08 | `ad57be8` | `anthropic/claude-haiku-5.5` | run `7833e5e634` · ad `c6cf2ff755` | all 114 × 3 | 100% (342/342) | 100% | 100% | 100% | 100% | 100% | $0.075 | 88s | 1.5 / 2.1 s | 83% |
| 2026-12-08 | `ad57be8` | `anthropic/claude-sonnet-5.5` | run `7833e5e634` · ad `c6cf2ff755` | all 114 × 3 | 93% (319/342) | 94% | 92% | 96% | 97% | 100% | $1.245 | 120s | 1.9 / 3.2 s | 83% |
| 2026-12-08 | `ad57be8` | `google/gemini-3.5-flash-lite` | run `7833e5e634` · ad `c6cf2ff755` | all 114 × 3 | 81% (280/342) | 74% | 89% | 96% | 73% | 100% | $0.394 | 934s | 1.6 / 1.9 s | 3% |
| 2026-12-08 | `d9d0f1b` | `openai/gpt-6-luna` | run `7833e5e634` · ad `c6cf2ff755` | all 114 × 3 | 98% (337/342) | 98% | 98% | 100% | 100% | 100% | $0.044 | 90s | 1.6 / 2.1 s | 86% |
| 2026-12-08 | `90406f2` | `anthropic/claude-haiku-5.5` | run `-` · ad `c6cf2ff755` | ad × 3 | 100% (168/168) | n/a | 100% | 100% | 100% | 100% | $0.034 | 42s | 1.5 / 2.0 s | 83% |
| 2026-12-08 | `76b189e` | `anthropic/claude-haiku-5.5` | run `-` · ad `c6cf2ff755` | ad × 3 | 100% (174/174) | n/a | 100% | 100% | 100% | 100% | $0.035 | 44s | 1.6 / 2.0 s | 83% |

## Briefs (`pnpm eval briefs`), judge `anthropic/claude-sonnet-5.5`

One row per `pnpm eval briefs` run (#226), newest last. Pass: every deterministic check on the final briefs; `first pass` the first answer clean before the one repair; `copy lint` no price/discount/code, hype word, verbatim sample line or avoid term in the copy. Judges (Sonnet 5.5; it ignores temperature, so expect some noise) are means: direction, locality, grounding, creative. `hold-out` columns are the cases never used to tune the prompt. Latency is one write or rewrite, repair included; cost is the brief calls only (judges apart).

| Date | Commit | Model | Prompt | Cases × runs | Pass | First pass | Final valid | Copy lint | Angles distinct | Scenes distinct | Angle lock | Direction | Locality | Grounding | Creative | Hold-out pass / creative | Angle mix (writes) | p50 / p90 | Cache hit | Cost | Judge cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-08 | `65e5897` | `openai/gpt-6.2-astra` | briefs@1 · brief_rewrite@1 · `e276fa746f` | all 29 × 3 | 98% (86/87) | 89% | 100% | 100% | 100% | 98% | 100% | 0.86 | 0.77 | 0.84 | 0.54 | 100% / 0.49 | offer 4%, problem-solution 26%, social-proof 20%, lifestyle 17%, gift 17%, feature 17% | 11.3 / 15.8 s | 69% | $1.739 | $1.80 |
| 2026-12-08 | `90406f2` | `openai/gpt-6.2-astra` | briefs@2 · brief_rewrite@2 · `1c3728473f` | all 29 × 3 | 100% (87/87) | 90% | 100% | 100% | 100% | 100% | 100% | 0.96 | 0.79 | 0.86 | 0.69 | 100% / 0.57 | offer 4%, problem-solution 25%, social-proof 11%, lifestyle 20%, gift 19%, feature 22% | 14.1 / 19.7 s | 83% | $1.853 | $1.90 |
| 2026-12-08 | `c76a954` | `openai/gpt-6.2-astra` | briefs@2 · brief_rewrite@2 · `a204249bf9` | all 29 × 3 | 100% (87/87) | 88% | 100% | 100% | 100% | 100% | 100% | 0.96 | 0.85 | 0.90 | 0.67 | 100% / 0.63 | offer 4%, problem-solution 26%, social-proof 16%, lifestyle 19%, gift 18%, feature 18% | 14.5 / 23.9 s | 82% | $1.923 | $1.88 |
| 2026-12-08 | `c76a954` | `openai/gpt-6.2-astra` | briefs@2 · brief_rewrite@2 · `a204249bf9` | all 29 × 3 | 100% (87/87) | 86% | 100% | 100% | 100% | 100% | 100% | 0.94 | 0.90 | 0.89 | 0.68 | 100% / 0.61 | offer 4%, problem-solution 26%, social-proof 16%, lifestyle 18%, gift 18%, feature 19% | 14.3 / 23.4 s | 86% | $1.897 | $1.90 |
| 2026-12-08 | `c76a954` | `openai/gpt-6.2-astra` | briefs@2 · brief_rewrite@2 · `a204249bf9` | all 29 × 3 | 100% (87/87) | 91% | 100% | 100% | 100% | 100% | 100% | 0.95 | 0.79 | 0.93 | 0.67 | 100% / 0.66 | offer 4%, problem-solution 26%, social-proof 16%, lifestyle 19%, gift 18%, feature 18% | 14.4 / 22.1 s | 91% | $1.699 | $1.87 |
| 2026-12-08 | `c76a954` | `openai/gpt-6.2-astra` | briefs@2 · brief_rewrite@2 · `a204249bf9` | all 29 × 3 | 100% (87/87) | 89% | 100% | 100% | 100% | 100% | 100% | 0.94 | 0.92 | 0.91 | 0.66 | 100% / 0.64 | offer 4%, problem-solution 26%, social-proof 13%, lifestyle 19%, gift 20%, feature 18% | 14.4 / 23.5 s | 89% | $1.773 | $1.86 |
| 2026-12-08 | `c76a954` | `openai/gpt-6.2-astra` | briefs@2 · brief_rewrite@2 · `a204249bf9` | all 29 × 3 | 100% (87/87) | 90% | 100% | 100% | 100% | 100% | 100% | 0.94 | 0.90 | 0.93 | 0.66 | 100% / 0.63 | offer 4%, problem-solution 26%, social-proof 16%, lifestyle 18%, gift 18%, feature 19% | 14.7 / 21.1 s | 90% | $1.729 | $1.88 |

The five `c76a954` rows are five repeat runs of Astra (the bake-off flags were lost to a shell quoting slip), kept as a measure of run-to-run noise: locality 0.79–0.92, grounding 0.89–0.93, creative 0.66–0.68 on the same prompt and model. The report files hold the last of them. This judge (Sonnet 5.5) was replaced by Gemini 2.5 Pro, out of family, before the bake-off; see the table below.
