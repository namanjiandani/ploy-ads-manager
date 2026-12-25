# Pomelli teardown: every step from URL to ads

Hands-on run on 2026-12-24, signed in with a fresh Google account at
[labs.google.com/pomelli](https://labs.google.com/pomelli), on
www.loopycases.com. **Status: confirmed.** The changes to
our app are in `docs/spec.md` (R11).

How to read it: "Saw" is what was on screen. "Inferred" is our reading of it.
Times come from a script that logged page changes every 0.25 s. Each is **one
run on one store**, so treat them as rough. Nothing was downloaded, published
or connected.

## TL;DR

1. **The first ads are ready before you ask.** One click after the brand
   profile there are 3 campaign ideas, each with a finished 9:16 ad on it.
   Opening one shows 4 finished ads in 0.5 s.
2. **Their generation isn't fast. The waiting is hidden.** Six ads from our own prompt
   took 86 s, about 95 s counting the brief.
3. **Text and photo are separate layers.** A headline edit re-renders in 5.5 s
   and leaves the photo alone. No new image is drawn.
4. **At least three of the six prompted ads reuse the store's own photo** in a branded frame. That
   keeps the product exact.
5. **There is a brief pause, but only for your own prompt**, and it is one
   short brief per campaign, not one per ad.

## The flow

| # | Screen | What you do | Wait |
|---|---|---|---|
| 1 | Landing, then Welcome | "Let's get started", "Let's go!" | none |
| 2 | Enter your website | Type the URL, Continue | 57 s |
| 3 | Your Business Profile | Look it over, "Let's go" | none |
| 4 | "Your Business Profile is ready" | Choose Campaigns | 0.8 s |
| 5 | Campaigns | Click one of 3 ideas | 0.5 s |
| 6 | Campaign | See 4 finished ads | none |
| 7 | Editor | Click an ad | 0.7 s |

After the URL that is **3 clicks to a page of finished ads**: Let's go,
Campaigns, an idea.

### 1. Landing and welcome
- Landing: the name, one sentence, one button. Brand pieces float around it
  (swatches with hex codes, a font card, tone words, product shots).
- Welcome: five numbered cards (Business Profile, Campaign ideas, Photoshoot,
  Promo Video, Brand Book and Website) and "Let's go!".

### 2. URL and analysis
- One centred card: "Enter your website", one field, Continue (disabled while
  empty), and "No website yet?".
- The same card becomes "Generating your Business Profile": "It will take
  several minutes. Feel free to come back later."
- At 7.5 s a **screenshot of the store's homepage** appears in the card.
- One status pill changes every 3 s: Analyzing your website, Gathering colors,
  Studying your brand values, Determining your visual aesthetic, Picking brand
  fonts, Pulling images, Summarizing your business, Finding your logo, Learning
  your tone of voice, Writing your tagline. Then it **loops** from Gathering
  colors. Inferred: it is a timer, not real progress.
- No checklist, no step times. Finished at 57 s, well under what it promised.

### 3. Business Profile (their brand kit)
- A grid of visual cards, not a form: name and URL, logo, fonts (as "Aa"),
  colours (large circles with hex), tagline (large italic), brand values,
  aesthetic and tone (chips), business overview (paragraph).
- A second tab, Business details: address, hours, social links, CTA links,
  industry.
- Cards have no visible controls. Hover outlines a card. Clicking a colour opened a
  small dialog (Add color, Apply).
- **The agent sits beside it.** Opening the colours made it say "Looking at
  brand colors", then offer "Add more" and "Rethink".
- "100% complete" and one button, "Let's go", stay pinned at the bottom.
- No source badges or quotes.
- It took the seasonal logo with a Santa hat. Our kit already guards against
  that (spec §1.4).

### 4. What next
- A dialog: Campaigns, Photoshoot, Promo Video, Brand Book.

### 5. Campaigns (the home screen from here on)
- A **prompt box** at the top: "Describe the campaign you want to create", with
  Product, Images and Aspect Ratio (9:16, 1:1, 4:5) chips and **Generate Brief**.
- Product opens a popover grid of the catalog. Choosing Midnight Stripes also
  attached its 6 photos.
- Below it, **"Suggestions based on Business Profile"**: 3 cards, each a
  finished ad, a title and one sentence. Ours were "Made for Life's Hands-Full
  Moments", "Love at First Loop" and "Power Your Day in Four New Colors".
- Inferred: the ideas and their ads were made while we were on the profile
  screen, about 2 minutes. We don't know what someone who clicks straight
  through sees.
- The catalog still said "Generating..." in the side menu. It doesn't block.

### 6. A campaign
- The campaign's title, description, product and source photos, then the ads
  large in a grid.
- Each ad has share and a menu: Duplicate (same size, 4:5, 1:1) and Delete.
- Share offers Google Ads, Instagram, Google Drive and Download.
- **Add Creative** floats at the bottom and opens a prompt box over the page.
- We saw no approve, reject or "to review" state.

### 7. Your own prompt
- "New Year campaign for commuters who are tired of dropping their phone", with
  Midnight Stripes, then Generate Brief: 8.8 s.
- **One dialog for the whole campaign**: title, description, goal, offer
  (optional). All prefilled except the offer. Confirm.
- 28 s of "Generating your campaign", then the page with 6 loading tiles. Ads
  landed one by one from 69 s to 86 s, each usable at once.
- One ad was a new generated scene (a train platform). At least three were the
  store's own photos in a frame.

### 8. Editor
- The ad on one side, collapsible sections on the other: Image, Header,
  Description, Call To Action. Version history (1/1) sits above the ad.
- Header has text, Help me write, font, colour, size, line height and hide.

| Edit | Time | New version? |
|---|---|---|
| Change the headline | 5.5 s, after leaving the field | No |
| Add a call to action | 76 s | Yes |
| Fix Layout | 37 s | Yes |
| Change the photo | Not run | Unknown |

- The whole ad blanks to a shimmer during any edit, even a headline change.
- The Image section only swaps in another photo. We found no prompt for "make
  the light warmer", and no agent chat, in the editor.
- None of the ads we saw came with a **call to action**. You add it yourself.

## Next to our app

Measured the same day: [ploy-flow-audit.md](ploy-flow-audit.md).

| | Pomelli | Us |
|---|---|---|
| Research | 57 s | 55.5 s |
| Steps from brand to finished ads | Pick an idea | Product, composer, briefs, Generate |
| First ads | Already made | About 75 s of waiting after the brand screen |
| Brief pause | Own prompt only, one per campaign | Always, one card per ad |
| Headline edit | 5.5 s, photo untouched | 31 s, photo barely changed |
| Change the scene in words | Not found in the editor | Yes, through the ad's agent |
| Call to action | Added by hand | On every ad |
| Approve / reject | Not seen | Yes |
| Where brand facts came from | Not shown | Badges and quotes |

## What we should copy

1. Ideas with finished ads waiting, made while the user reviews the brand.
2. Campaigns as the home screen: prompt box on top, ideas under it.
3. The brand kit as visual cards that open to edit.
4. One status and the store's own homepage while researching.
5. One short campaign brief instead of a card per ad.
6. Ads that land one by one and work straight away.

## What we should beat or keep

- **Faster text edits.** Update the headline as you type, with no shimmer.
- **Keep** the CTA on every ad, the ad's agent, approve and reject, and proof
  sources.
- **Don't copy** the looping fake progress. Our steps are real.

## The decision this reopens: layered ads (#265)

Pomelli's quick text edits depend on text being its own layer. Our image model
draws the text, so we can't match that by changing screens alone.

Our own blind test favoured layers: 9 of 12 ads marked "run", against 0 of 6
for today's ([hybrid-ads.md](hybrid-ads.md)). It was deferred on 2026-12-10. That
entry is on the unmerged branch `claude/keep-model-drawn-ads`, not in
`decisions.md` on main. It gives six reasons:

| Reason we deferred | With Pomelli's approach |
|---|---|
| Cutouts only proven on phone cases | Goes away. No cutout seen: it uses the whole store photo, or a full generated scene |
| A pasted packshot can't show the product in use | Goes away. Store photos and generated scenes both can |
| Stores may not have good packshots | Mostly goes away. Any good photo works |
| It rewrites a working pipeline | Still true |
| Unproven on Vercel (cutout model, fonts) | Cutout model goes away. Fonts still open |
| Thin evidence: one judge, one brand | Still true, and this version hasn't been tested at all |

Two limits: a generated scene can still drift from the real product, and a
store with only plain packshots has fewer photos worth framing. The brief also
asks for image models to turn product photos into ads, so framed store photos
can't be the only kind we make.

## Not covered

- Other stores, repeat timings, phones, and errors.
- Photoshoot, Promo Video, Brand Book and Websites.
- Download, Google Ads, Instagram and Drive.
- Whether the profile changes later ads after an edit.

## Correction to earlier notes

Before this run, from public write-ups, we said Pomelli had no brief step. It
does, for your own prompts (step 7).
