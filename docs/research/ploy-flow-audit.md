# Our app, measured the same way as Pomelli

Run on 2026-12-24 on the live app
([ploy-ads-manager-three.vercel.app](https://ploy-ads-manager-three.vercel.app))
in a new, empty workspace. Same store (www.loopycases.com), product (Midnight
Stripes), prompt and page timer (0.25 s) as
[pomelli-teardown.md](pomelli-teardown.md).

**One run each**, so treat times as rough. The window was 736 px wide, so the
"screens tall" figures would be smaller on a laptop. We made 5 ads and Pomelli
made 6.

## TL;DR

1. **We generate faster.** Five ads in 44 s, against six in 86 s.
2. **We feel slower because the user waits for all of it.** After the brand is
   confirmed, the first ad is about 75 s of waiting away. In Pomelli it was
   about 1 s, because the ads were already made.
3. **Clicks aren't the gap.** From the brand screen: 4 for us, 3 for Pomelli.
   Reading and deciding are: a 24-field form, a composer, then a card per ad.
4. **Headline edits are our slowest moment next to theirs:** 31 s against 5.5 s.
5. **Our agent does something we couldn't find in their editor:** it changed
   the scene from a sentence in 41 s and kept the composition.

## Side by side

| Measure | Pomelli | Us |
|---|---|---|
| URL to brand screen | 57 s | **55.5 s** |
| Brand confirmed to next screen ready | **0.8 s** | 6.5 s |
| Clicks from brand screen to finished ads | **3** | 4, with a suggested product |
| Waiting from brand screen to first ad | **about 1 s** | about 75 s |
| Own prompt: brief ready | **8.8 s** | 29 s |
| Own prompt: brief to first ad | 69 s | **39 s** |
| Own prompt: brief to all ads | 86 s (6 ads) | **44 s (5 ads)** |
| Own prompt: total waiting | 95 s | **73 s** |
| Open an ad | 0.7 s | 0.2 s, details at 2 s |
| Change the headline | **5.5 s** | 31 s |
| Change the scene in words | Not found | **41 s** |
| Call to action on the ad | Added by hand, 76 s | **Always there** |
| Fix a text layout | 37 s | Not run |

Waiting leaves out reading and typing. Our 75 s is 6.5 s for products, 0.8 s for
the composer, 29 s for briefs and 39 s for the first ad.

## Step by step

### 1. URL and research
- 4.3 s of "Checking store" on the button before the page changes. Pomelli
  changed in 0.5 s.
- Then a five-step checklist with real progress, a running clock and real
  product photos. Brand voice alone is 40 s.
- The store's own homepage never appears.

### 2. Check your brand
- A form: 24 inputs, 44 controls, 3.3 screens tall, five yellow "Inferred: check
  this" badges. It reads as homework. Pomelli's reads as a result.
- Better than Pomelli: source quotes, proof points, a clean logo (theirs has a
  Santa hat), and holiday promotions kept out of the brand.
- Primary and accent were the same green.
- **Nothing is made while the user reads.** The page says so: "Nothing is
  generated until you confirm."

### 3. Products
- Grey placeholders until 6.5 s. We didn't look into why.
- Then three suggestions with reasons, over 242 products. They suggest
  *products*. Pomelli suggests *ads*.

### 4. Composer
- Opens in 0.8 s. Placement, variations, goal, offer, photo, then the prompt.
- **"Tell the agent what you want" is last.** In Pomelli it is the screen.
- It picked the plain packshot, though the store has photos of the case in use.

### 5. Briefs
- Mostly empty placeholders until 5.4 s, then "Writing 6 briefs". Ready at 29 s.
- Five cards, 4.6 screens tall, each with photo, headline, CTA, price and scene.
- We asked for 6 and got 5. Every allowed angle was used up. A small line says
  so, but nothing says "you asked for 6".

### 6. Ads
- 5.8 s on the brief page after Generate, then all five draw together.
- The first shows at about 39 s and all by 44 s.
- Headlines were specific to the prompt: "New year, same commute. Firmer grip."

### 7. Editing an ad
- Headline: 31 s, with the ad dimmed and every action locked. The photo below
  the headline barely changed (0.3% of pixels moved noticeably).
- Agent: "less busy background, cooler light, like a winter morning". It
  replied in 6 s and the new version was ready at 41 s.

## Keep, change, cut, add

These were the proposals going into stage 3. The outcomes are in
[decisions.md](../decisions.md), under 2026-12-24.

| | What | Why |
|---|---|---|
| **Keep** | Research speed, real progress | Level with Pomelli |
| **Keep** | Image generation | About twice as fast on this run |
| **Keep** | CTA on every ad, the ad's agent, approve and reject, versions | Not found in Pomelli's ad flow |
| **Keep** | Source quotes, shown on demand | Trust, without the yellow badges |
| **Change** | Brand form to visual cards | 24 fields before any reward |
| **Change** | Composer to one prompt box with optional chips | The prompt comes last today |
| **Change** | A brief card per ad to one brief per campaign | 4.6 screens to approve |
| **Change** | Headline and CTA edits | 31 s. Needs text as its own layer (#265) |
| **Cut** | Brief review as a required stop for suggested ideas | Pomelli only asks on your own prompt |
| **Cut** | Placeholder screens after Confirm and Write briefs | 6.5 s and 5.4 s with nothing to read |
| **Add** | Ad ideas made while the user checks the brand | The biggest win: it hides the 75 s |
| **Add** | The store's homepage during research | Shows it's really their store |

## What this means for stage 3

- **Making ads early costs money on brands nobody finishes.** At about $0.06 an
  image, 3 ideas with one ad each is about $0.18 a brand. Pomelli's shape (3
  ideas, 4 ads each) is about $0.70, and 12 of the 60 images a visitor gets a
  day.
- **It also goes against "nothing is generated until you confirm"** (D1.4). An
  edit to the brand could make those early ads wrong.
- **The two big changes are separate.** Early ads need no pipeline rewrite.
  Fast text edits do.

## Not covered

- Repeat runs, other stores, phones, errors, and a laptop-width window.
- Approve, reject, download, change photo and a CTA edit.
- Which app makes better ads. That needs a blind comparison.

## After R11: the same steps on the live app

2026-12-24 (evening, US time), production, right after the R11 deploy. **One
run, on eatfishwife.com**, because the test workspace already had a Loopy
brand. A different store makes the research and drawing times only roughly
comparable with the table above.

| Step | Before | After | Pomelli |
|---|---|---|---|
| URL to brand screen | 55.5 s | 72 s | 57 s |
| Looks good to the next screen | 6.5 s | 0.6 s | not timed |
| Brand screen to first finished ad | about 75 s of waiting | 54 s, made while the user reads | about 1 s |
| Brand screen to all 12 ads | not offered | about 65 s | not timed |
| Own prompt: brief written | 29 s | 4.4 s | 8.8 s |
| Own prompt: ads after the brief | 44 s (5 ads, 1 product) | about 60 s (4 ads, 4 products) | 86 s (6 ads) |
| Change a headline | 31 s | as you type | 5.5 s |
| Change the light in words | 41 s | about 40 s | not found |

- **Someone who confirms the brand in under a minute still sees ads filling
  in.** Writing takes about 25 s of the 54 s and drawing about 30 s.
- Loopy on a local build the same day took 68 s to the brand screen, so
  research didn't get faster and may be slower than the 55.5 s run. Most of it
  (54 s here) is the one research model call.
- On tall products the price and button sit over the bottom of the product.
  The picture check only looks at the headline area.
