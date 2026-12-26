# Product template test (R13)

Draws the product ad templates on real products (`run.ts`), the thumbnails in
`public/templates/` (`thumbs.ts`) and own styles (`styles.ts`). Findings: [docs/research/product-templates.md](../../docs/research/product-templates.md).

Unlike other spikes it imports the app's code, because the question is what
the app's own prompts draw. Costs about $0.05 a picture.

    RAW_DIR=<folder for full-size PNGs> node --env-file=.env.local --import ./evals/register.mjs --import tsx spikes/product-templates/run.ts [bold] [names]
    node spikes/product-templates/sheets.cjs
    node --env-file=.env.local --import ./evals/register.mjs --import tsx spikes/product-templates/styles.ts [typed|picture]
    RAW_DIR=<folder for full-size PNGs> node --env-file=.env.local --import ./evals/register.mjs --import tsx spikes/product-templates/thumbs.ts [kind|template|kind-template]
