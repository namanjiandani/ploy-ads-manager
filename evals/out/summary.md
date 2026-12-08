# Eval summary

One row per `pnpm eval` run (newest last). Pass rates are per attempt; `route` is the right-tool rate on spec §2.2 cases; `refusals` the full pass rate on refusal cases; `no missing UI` the share of replies that don't point at UI that doesn't exist.

| Date | Commit | Model | Prompt hashes | Cases × runs | Pass | Run session | Ad session | §2.2 route | Refusals | No missing UI | Cost | Time |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-08 | `4ff8eed` | `anthropic/claude-haiku-5.5` | run `af379ef403` · ad `e30650bf97` | all 79 × 3 | 95% (226/237) | 93% | 97% | 100% | 95% | 99% | $0.052 | 61s |
| 2026-12-08 | `0e326a7` | `anthropic/claude-haiku-5.5` | run `fbb1318137` · ad `b86d072dfc` | all 79 × 3 | 93% (222/237) | 93% | 94% | 100% | 97% | 100% | $0.050 | 60s |
