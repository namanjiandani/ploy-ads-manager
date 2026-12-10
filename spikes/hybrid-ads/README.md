# Spike: hybrid ads (model photo + real packshot + code-set type)

Throwaway scripts for issue #264. Findings are in
[docs/research/hybrid-ads.md](../../docs/research/hybrid-ads.md). To judge the
ads blind, open [sheet.html](sheet.html) in a browser (labels hidden until you
press Reveal).

Needs Node 22+. `AI_GATEWAY_API_KEY` is read from the repo's `.env.local`.
`fonts.mjs` also needs a Python with `fonttools` (`pip install fonttools brotli`).

```bash
cd spikes/hybrid-ads && pnpm install --ignore-workspace
node fonts.mjs --python <python with fonttools>   # site woff2 -> TTF -> static weights, out/fonts/font-test.png
node cutout.mjs --models openai/gpt-image-2,microsoft/mai-image-2.7   # flood / ISNet / hull / image-model cutouts
node build.mjs                 # 3 briefs x 4 templates: scene, place, relight, layout (cached per step)
node build.mjs --relight-again java:scrim   # redo one relight after moving the product
node baseline.mjs --runs 2     # today's prompt (copied from src/lib/jobs/prompt.ts), same briefs
node analyse.mjs               # cost / latency / pixel-change tables -> out/analysis.md
node export.mjs                # scene JPEGs, relight montage, sheet.html
node grid.mjs <out.jpg> <cols> <tileWidth> <files...>   # contact-sheet helper
```

| File | What it does |
|---|---|
| `lib.mjs` | Env, one Gateway image call that logs step, latency and cost to `out/calls.jsonl`, download cache |
| `products.mjs` | The three Loopy products: white packshot (a per-phone-model variant image) and the first Shopify image today's pipeline sends |
| `briefs.mjs` | The 3 reused briefs, extra copy per template (real homepage quotes, callouts), the 4 templates' geometry, the scene prompt builder (reserved space, banned clichés, no text) |
| `fonts.mjs`, `fonts_instance.py` | Loopy's Exo2 and Roboto Flex from the site's `@font-face`, woff2 -> TTF (`wawoff2`), pinned to static weights (fontTools), and the Google Fonts fallback |
| `cutout.mjs` | Flood fill (code), ISNet (`@imgly/background-removal-node`, local), convex hull of both, and image-model cutouts |
| `build.mjs` | Scene -> composite with code shadows -> relight edit + pixel diff in the product mask -> Satori layout with logo variant/chip |
| `baseline.mjs` | Today's `imagePrompt` (image_generate@3), copied, run on Sunburst with the product's first image |
| `analyse.mjs`, `export.mjs` | Numbers, montages, the blind sheet |

Spike-only dependencies (not in the app): `satori`, `@resvg/resvg-js` (type to
PNG, as S2 did), `wawoff2` (woff2 decode), `@imgly/background-removal-node`
(the dedicated removal model: the Gateway lists none), `@fontsource/*` (the
fallback fonts), `zod@4` (pinned because ISNet pulled an old zod that breaks `ai`).

## out/

| Path | What it is |
|---|---|
| `ads/*.jpg` | The 12 hybrid ads on the sheet (composite with code shadows, no relight call) |
| `ads/relit/*.jpg` | The same 12 laid out on the relit photo (relight edit, real product pixels put back with the edit's colour shift) |
| `baseline/*.jpg`, `baseline/prompts.json` | Today's pipeline, 2 runs per brief, and the exact prompts |
| `scenes/*.jpg` | The 12 text-free scenes as returned (before the product) |
| `relight-compare.jpg` | Per ad: composite / relit by the model / relit with the real product put back |
| `cutouts/` | Cutouts per method, `cutout-compare.jpg` (each method on dark and mint, with a 3x edge zoom), `cutouts.json` |
| `fonts/font-test.png`, `fonts/timings.json` | The font loading test |
| `logo-variants.png` | The logo as published (dark) and the light variant made in code |
| `calls.jsonl`, `measures.json`, `analysis.md` | Every model call (latency, cost), per-ad measures, the summary tables |
| `sheet-key.json` | Which sheet tile is which (don't open before judging) |

Full-size PNG intermediates and downloads live in `.cache/` (gitignored).
