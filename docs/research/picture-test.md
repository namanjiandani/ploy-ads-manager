# Picture test: which image model draws a picture the text layer can sit on?

R11 D14, 2026-12-24. Code and pictures: [spikes/picture-test](../../spikes/picture-test/).

## Question
R11 draws a picture with no text and sets the words over it. Earlier work
([image-gen.md](image-gen.md)) found that Sunburst often paints a flat band
where a headline goes. Does it still, and does Nano Banana do better?

## Method
- 3 stores (Loopy, Fishwife, Fellow), 4 scenes each, 2 models: 24 pictures.
- The app's own scene writer, picture prompt and picture check. One draw each,
  no retries.
- The check looks for stray text, a product under the headline, low contrast
  behind the headline and a pasted-looking band.

## Results

| | Sunburst | Nano Banana |
|---|---|---|
| Passed the check on the first draw | 12 of 12 | 12 of 12 |
| Time, p50 | 27.6 s | 24.9 s |
| Cost per picture | $0.053 | $0.058 |

## Decision
Keep Sunburst, with Nano Banana as the fallback, as before. Both pass, and
Sunburst is slightly cheaper.

## Limits
- 12 pictures per model, on three stores.
- The band is judged by a vision model, not by people. No blind comparison of
  which pictures look better was done.
