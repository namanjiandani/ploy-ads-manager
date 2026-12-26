# Real photos test

Can a brand's own photos run as ads with only our text on top? Ten Shopify
photos, each made into ads three ways (kept whole, cropped, backdrop
extended), next to two of today's generated ads with the same words.

Imports the app's code, because the question is how these compare with what
the app makes. `run.ts` needs AI Gateway credit, about $1.20 for 20 pictures;
it keeps what it has, so run it again after a failure. The other two are free.

    export RAW_DIR=<folder for full-size files>
    node --env-file=.env.local --import ./evals/register.mjs --import tsx spikes/real-photos/run.ts [ids]
    node --env-file=.env.local --import ./evals/register.mjs --import tsx spikes/real-photos/ads.ts [ids]
    node --import ./evals/register.mjs --import tsx spikes/real-photos/sheet.ts

`tally.mjs` scores the marks in `out/marks.txt`. `pick.ts` tests the app's own
photo picker on real catalogs (about $1.30 a run; it keeps its reads in
`RAW_DIR`).

`COPY=<file>` makes `ads.ts` read other headlines than `out/results.json`.
