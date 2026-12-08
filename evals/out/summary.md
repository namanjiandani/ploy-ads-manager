# Eval summary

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
