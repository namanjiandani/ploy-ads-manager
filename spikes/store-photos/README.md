# Store photo ads

One ad per campaign of the ten-brand test, made from the store's own product
photo with the app's text on top. No image model and no other model calls.

`run.ts` reads the campaigns, headlines, photos and prices from `ten.json`
next to `RAW_DIR` (scraped from the ten-brand page and each store's public
`/products.json`). `page.ts` puts the results beside the generated ads.

    export RAW_DIR=<folder for full-size files>
    node --import ./evals/register.mjs --import tsx spikes/store-photos/run.ts [numbers]
    SOURCE=<ten-brands-default-flow.html> node --import ./evals/register.mjs --import tsx spikes/store-photos/page.ts

`auto.ts` runs the app's own code on the same 30 products: it picks the photo
(one vision call each, about $0.01), lays it out and sets the text. The results
are the three sheets in `out/app/`.

    TEN=<ten.json> OUT=<folder> node --env-file=.env.local --import ./evals/register.mjs --import tsx spikes/store-photos/auto.ts [numbers]
