# Store photo ads: the store's own photo with the words on top

Question: can one ad per campaign be the store's existing product photo, with
only the headline, price and button added? Tested 2026-12-26 on the 30 campaigns
of the ten-brand test ([test-brands.md](test-brands.md)). No image model was
used.

## Answer
Yes, for all 30. The owner on the hand-picked prototypes: "these all look great,
and better than the other ads in most cases."

| Test | Photo chosen by | Result |
|---|---|---|
| Prototype | Hand | 28 extended, 2 cropped. By our eye 25 clean, 5 with a flaw |
| The app's code | The app | 30 extended. Same 30 photos picked in the last two runs |

## Every product has a photo, but not every photo is an ad
All 30 products had photos (1 to 99 each). Using the first one as it is would
have worked for about 19 of 30. The others:
- **Text or icons on the photo**: all 3 Keychron keyboards.
- **A room or a pattern**: Lick's wallpaper, The Sill's money tree. The headline
  lands on something busy.
- **The product cut off**: two gorjana chains leave the top of the frame. A
  median filter on the extended backdrop stops their ends smearing upward.

## What we learned while building it
- **The right colour matters less than a clean backdrop**, when the title doesn't
  name a colour. The first ranking insisted on the main photo's pot colour and
  chose a cropped room shot. Another pot on a plain wall is the better ad.
- **A product just under the photo's top edge** first counted as a busy backdrop.
  Only one that touches the edge should.
- Picking takes 2 to 8 s, while the writer is working. Laying out takes under
  0.5 s.

## Known limits
- Two Keychron ads keep a loose switch and spare keys: no photo without them.
- A much longer headline typed later can reach the product, because the picture
  isn't laid out again.
- The photos were judged by eye, by one person each time.

Code: `src/lib/ads/store-photo.ts`, `src/lib/product-ads/choose-photo.ts`.
Test scripts: [spikes/store-photos](../../spikes/store-photos/).
