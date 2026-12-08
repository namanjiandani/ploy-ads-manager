# Eval summary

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
