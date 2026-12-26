# In use template test

Today's "In use" product ad template against two rewrites, on eight products.
Findings: [docs/research/product-templates.md](../../docs/research/product-templates.md).

Imports the app's code, because the question is what the app's own prompts
draw. `run.ts` needs AI Gateway credit, about $1.30 for 24 pictures; it keeps
what it has, so run it again after a failure. The rest are free.

    export RAW_DIR=<folder for full-size PNGs>
    node --env-file=.env.local --import ./evals/register.mjs --import tsx spikes/in-use/run.ts [names]
    node --env-file=.env.local --import ./evals/register.mjs --import tsx spikes/in-use/ads.ts [ids]
    node --import ./evals/register.mjs --import tsx spikes/in-use/sheet.ts
    node spikes/in-use/tally.mjs
