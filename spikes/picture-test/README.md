# Picture test (R11 D14)

Findings: [docs/research/picture-test.md](../../docs/research/picture-test.md).

Draws 3 stores x 4 scenes on Sunburst and Nano Banana with the app's own
prompt and check. It imports from `src/` and `evals/` on purpose, because it
tests the app's prompt. Full-size PNGs go to `RAW_DIR`; small copies and the
scenes are in `out/`.

```bash
RAW_DIR=/tmp/picture-test node --env-file=.env.local --import ./evals/register.mjs --import tsx spikes/picture-test/run.ts
```

About $1.35 per run. `sheets.cjs` makes the contact sheets.
