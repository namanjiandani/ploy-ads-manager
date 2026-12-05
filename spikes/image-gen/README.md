# Spike S2: image generation bake-off

Throwaway scripts for issue #2. Findings are in
[docs/research/image-gen.md](../../docs/research/image-gen.md). To score the results, open
[contact-sheet.html](contact-sheet.html) in a browser.

Needs Node 22+ (AI SDK v7). `.node-version` pins 22 for fnm and nvm.
`AI_GATEWAY_API_KEY` is read from the repo's `.env.local`.

```bash
cd spikes/image-gen && pnpm install --ignore-workspace
node run.mjs smoke              # 1 product x 6 models, arm A
node run.mjs main --budget 38   # arms A, B (2 zones), C, multi-reference
node run.mjs edits --budget 38  # headline edit (A), B re-render, "warmer" edit vs re-prompt
node run.mjs vision             # OCR checks with a vision model
node run.mjs zones              # vision judge: is the reserved zone clean, intruded, cluttered or a pasted panel
node fidelity.mjs               # vision judge: does the case match the packshot
node cost-check.mjs gpt-image-2 # one isolated call per listed model, credit delta vs logged cost
node analyse.mjs                # rate tables (saved as out/analysis.md)
node montage.mjs B upper        # review montage, one row per model
node build-sheet.mjs            # writes contact-sheet.html
```

Runs can be resumed: a job that already has a successful row in `out/results.jsonl` is skipped.
The budget guard stops new calls once the logged cost reaches `--budget`.

| File | What it does |
|---|---|
| `lib.mjs` | Env, model list and per-model size options, reference loading (GIFs dropped), one `generate()` for both `generateImage` models and Gemini (`generateText` files), normalising to 1080x1920, result log |
| `briefs.mjs` | The written brief per product (headline, CTA, scene) and the prompts for each arm |
| `composite.mjs` | Arm B/C text layer: satori (HTML/CSS layout, Exo 2 + Roboto) → SVG → resvg → PNG → sharp composite. Picks charcoal or white text by WCAG contrast; adds a feathered scrim when contrast < 4.5 or the zone is busy |
| `measure.mjs` | Zone clutter (Sobel edge density, luminance std), mean absolute difference between images, WCAG contrast |
| `vision.mjs` | Vision-model transcription (`anthropic/claude-sonnet-5.5`), with strict and loose exact-match checks done in code |
| `run.mjs` | Phases, concurrency, budget guard |
| `probe.mjs` | One-off probes behind the Flux size and Seedream watermark settings |
| `build-sheet.mjs` | Builds `contact-sheet.html` |
| `fidelity.mjs` | Product fidelity judge (packshot vs generated image) |
| `analyse.mjs` | Prints the rate tables used in the findings doc |
| `fidelity-sheets.mjs` | High-res per-product fidelity sheets (`out/fidelity-<product>.jpg`) |
| `montage.mjs` | Review montages with zone boxes, edge density and judge verdicts |
| `cost-check.mjs` | Isolated per-model billing check |

## out/

| Path | What it is |
|---|---|
| `results.jsonl` | One row per generation: model, arm, zone, run, latency, cost, warnings, native size, zone stats, composites. Rows with `error` are failed calls (credit errors before top-up, moderation) |
| `prompts.json` | Exact prompt text per arm/product |
| `vision.json` | OCR transcription and match results per image |
| `zone-judge.json`, `fidelity.json` | Vision-judge verdicts per image (zone keyed `file#zone`) |
| `cost-check.json` | Isolated billing check |
| `analysis.md` | Output of `analyse.mjs` |
| `review-*.jpg` | Review montages |
| `edit-measures.json` | Pixel change and warmth change for the edit experiments |
| `<model>/<product>/*.webp` | Model outputs normalised to 1080x1920 (`A-r1.webp`), and composites (`B-upper-r1.comp-upper.webp`) |
| `refs/` | Reference images as sent (JPEG, long side ≤ 2048) |
| `probes/` | The probe outputs |
| `*.log` | Console output of each run, including every `warnings` array and credit snapshots |
