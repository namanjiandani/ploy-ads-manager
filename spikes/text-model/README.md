# Spike S3: text model bake-off

Issue #17. Throwaway scripts that compare 6 Gateway text models on the
agent's three language jobs: brand research, brief writing and the chat
loop. Findings are in
[docs/research/text-model.md](../../docs/research/text-model.md).

Standalone: it has its own `package.json` (`ai@7.1.1`, `zod`) and imports
nothing from the app. AI SDK v7 needs **Node 22+**.

```bash
cd spikes/text-model
pnpm install --ignore-workspace
node run.mjs --runs 1        # smoke test: 1 run per model per task
node run.mjs --runs 3        # full matrix; runs that already exist are skipped
node check.mjs               # automatic checks -> out/checks.json, out/summary.{json,md}
node build-review.mjs        # -> review.html
```

`AI_GATEWAY_API_KEY` is read from `.env.local` at the repo root. The Gateway
account needs paid credit: on the free tier every model here returns 403.

## Files

| File | What it does |
|---|---|
| `models.mjs` | The 6 models, why each was picked, prices from the catalog snapshot. `node models.mjs` re-checks the tags |
| `inputs.mjs` | Builds the fixed inputs from `spikes/extraction/out/`. `node inputs.mjs` writes them to `out/inputs/` |
| `harness.mjs` | One timed `streamText` call: TTFT, total time, usage, Gateway-reported cost, tool calls, approval requests |
| `task-brand.mjs` | Task 1: raw scrapes → R3 brand kit (structured output) |
| `task-briefs.mjs` | Task 2: 3 angle-based briefs per product, one call per product |
| `task-chat.mjs` | Task 3: scripted conversation with `askUser` (no execute), `generateAd` (`toolApproval`), `reviseAd`; automatic checks on the trace |
| `run.mjs` | Runs the matrix. Models in parallel, each model's calls in sequence. A run with an error is retried once and the failure kept |
| `check.mjs` | Mechanical checks: schema validity, limits, quotes found in sources, holiday terms, angle distinctness, variance |
| `build-review.mjs`, `review.template.html` | Build `review.html` |
| `review.html` | Every output side by side, with score inputs and a blind toggle |

## out/

| Path | What |
|---|---|
| `catalog-raw.json` | `GET /v1/models` on 2026-12-04 |
| `inputs/` | The exact inputs every model got |
| `<task>/<provider>__<model>/run-N.json` | Raw result of each run: outputs, every call's timing, usage and cost, chat trace and messages |
| `checks.json`, `summary.json`, `summary.md` | Output of `check.mjs` |
| `claims-review.json` | Manual pass over every brand kit: invented or unsupported claims |
