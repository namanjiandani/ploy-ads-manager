# R5: 9:16 Meta static ad anatomy and prompt patterns

Issue: #43. Question: what do strong 9:16 Stories/Reels static ecommerce ads do,
angle by angle, and how should our brief-writing and image prompts change to
get closer to them?

Desk research with live web sources, 2026-12-05, plus a re-read of our own S2
outputs (`spikes/image-gen/out/`).
- Explainer: [9:16 Ad Anatomy](https://claude.ai/artifact/TSRa2qHH8Csk3bRtgn1aBe) (Claude artifact, 2026-12-05)

**Status: input for v1.1, not v1.** By the user's instruction (2026-12-05) this
doc does not gate E5 (#32), E6 (#33) or #22. v1 builds to docs/spec.md as it
stands. Every recommendation in §5 is a proposal. It will be merged with other
research streams into the v1.1 spec, and the user decides before anything
changes.

How to read it:
- **Observed** means it was on a page we loaded, or in our own spike outputs.
  Every observed line has a link.
- **Inference** is our reading of what we observed.
- **Proposal** (§5 only) is a suggested change for v1.1.
- Quotes of ad copy come from teardown articles that reproduce the ads. We did
  not see most of the creatives themselves, and some articles don't say
  whether a line was on the image or in the caption.

## TL;DR

- **Our safe band matches Meta exactly. Meta's band also covers the product,
  not only text.** Meta's ads guide asks for "text, logos, or other key creative
  elements" to stay out of the top 14%, the bottom 35% and 6% on each side
  ([FB Stories](https://www.facebook.com/business/ads-guide/update/image/facebook-story),
  [IG Reels](https://www.facebook.com/business/ads-guide/update/image/instagram-reels)).
  Spec §4.4 only places text. In S2, the product's identifying feature (the
  loop strap) often sat in the bottom 35%, under Meta's CTA overlay.
- **Real ads are specific. Generic AI copy is abstract.** Headlines that
  teardown writers praise carry one concrete thing:
  - a number (e.g. "6g of prebiotic fiber")
  - a physical pain (e.g. "GOODBYE BLOAT")
  - a recipient
  - a customer's own words (e.g. "I wish I ordered more shades.")

  A banned-word list doesn't fix abstract copy. Requiring one concrete
  specific per headline does.
- **Each angle has a recognisable headline shape.**
  - offer: number first plus scope
  - problem-solution: a blunt pain question, or "Goodbye/Stop + pain"
  - social-proof: a customer quote or exact count
  - lifestyle: identity or wit
  - gift: recipient plus use
  - feature: a number or an us-vs-them comparison

  §1 has the table.
- **Price: show it on offers, frame the discount by size, never invent
  urgency.**
  - A % reads bigger under about $100 and $ off above it (Rule of 100).
  - Show a "was" price only if it was really charged.
  - Use an end date only if the offer has one.
  - We found no published test showing that a price in the image lifts
    conversion on non-offer angles.
- **What the Ad Library shows (Loopy and four strong DTC brands, §2).**
  - Jones Road, Ridge, Graza and Kizik use the same layout: one short headline
    at the top, the product hero in the middle, and an offer or proof element
    below.
  - The Meta button is "Shop Now" every time. Only Jones Road drew its own CTA
    on the image.
  - Loopy's own image ads carry no text on the image at all. All its proof is
    in the post text, e.g. "75,000+ Five-Star Reviews".
- **Clean beats busy.**
  - Sources agree on:
    - one focal point
    - a big 2-3 word headline
    - at most about three text elements
    - no logo, because the profile avatar already shows it
    - small badges, or none
  - Evidence that lo-fi "ugly" statics win is mostly vendor anecdote, and the
    sources disagree.
- **Sienna's colour inversion: likely causes, both untested.**
  - Re-reading S2, the Sienna scenes surrounded the case with cream sketch
    paper with floral line art and terracotta pencils. That is the product's
    own palette and motif, so the scene became a camouflage field.
  - We also never told the model which colour is the base and which is the
    print.
  - Proposal (untested): describe figure and ground explicitly, and keep props
    out of the product's colours and motif. #22 can test this cheaply.
- **Prompt guides from OpenAI (GPT-Image-2.6) and Google (Nano Banana) agree on
  structure.**
  - Lead with the use and composition.
  - Quote exact text once.
  - State what must stay identical, e.g. "Preserve product geometry and label
    legibility exactly."
  - Name one light direction.
  - End with exclusions. Nano Banana wants narrative prose and references
    named by role.

## 1. Angle-by-angle copy patterns

### Observed

| Angle | Observed headlines (brand) | Structure | Source |
|---|---|---|---|
| offer | "25% OFF EVERYTHING!" (Charlotte Tilbury), "Try Huel for 15% less" (Huel), "30% off sitewide" (SKIMS) | Number first, scope word (everything, sitewide), event name small | [ManyPixels](https://www.manypixels.co/blog/marketing-design/black-friday-ad-examples) |
| offer | "30% OFF + FREE GIFT" (Dose) | Number + bonus | [Brick by Brick](https://brick-by-brick.beehiiv.com/p/5-static-ads-that-caught-our-eye-this-week) |
| offer | "40% off" + "Limited Time Only" (Ritual) | Number + urgency label | [Foreplay](https://www.foreplay.co/post/best-holiday-facebook-ads) |
| offer | "only $1/day" (Curology) | Per-unit price | [Backlinko](https://backlinko.com/static-ad-examples) |
| problem-solution | "GOODBYE BLOAT" (ARMRA), "Ditch The Cakey Makeup" (Jones Road), "Want longer, thicker hair?" (Tropeaka) | "Goodbye/Ditch + pain" or a pain question | [Brick by Brick](https://brick-by-brick.beehiiv.com/p/static-ads-every-dtc-marketer-should-study) |
| problem-solution | "Trouble pooping?" (AG1), "Struggling with Frizzy Hair?" (Arata) | Blunt pain question | [Backlinko](https://backlinko.com/static-ad-examples) |
| problem-solution | "Stop wasting sunbeds. Stop burning. Stop fading." (X5) | Repeated "Stop X" | [TrendTrack](https://www.trendtrack.io/blog-post/static-ads-examples) |
| problem-solution | "Wedding Bands Are Weird." (Ridge) | Contrarian statement | [Growth Waves](https://www.growthwaves.io/p/four-killer-static-ads) |
| social-proof | "I wish I ordered more shades." (Jones Road) | First-person customer quote | [Motion / runneth](https://runneth.com/blog/social-proof-facebook-ads) |
| social-proof | Customer-voice headline + "3,600 reviews" (Meno) | Quote + exact count | [Alex Cooper](https://alexcooper.beehiiv.com/p/how-to-make-better-static-ads-in-2026) |
| social-proof | "11,000+" reviews + "No.1 in Vogue" (AKT London) | Exact count + named press | [TrendTrack](https://www.trendtrack.io/blog-post/static-ads-examples) |
| lifestyle | "HOT PEOPLE SLEEP HERE" (Sunday Bedding) | Identity + wit | [Brick by Brick](https://brick-by-brick.beehiiv.com/p/static-ads-every-dtc-marketer-should-study) |
| lifestyle | "Gear crafted for every adventure…" (Helly Hansen), "Any time. Anywhere." (Nike) | Generic big-brand lines, for contrast | [TrendTrack](https://www.trendtrack.io/blog-post/static-ads-examples) |
| gift | "Get them the gift they'll enjoy using every day, twice a day." + "Save up to 30%" (SURI) | Recipient + frequency of use, plus an offer | [TrendTrack](https://www.trendtrack.io/blog-post/static-ads-examples) |
| gift | "Better than a box of chocolates" (Holden Rings) | Comparison to the default gift | [Foreplay](https://www.foreplay.co/post/best-holiday-facebook-ads) |
| gift | "BEST GIFT EVER!" + 5-star graphic (Merry People) | Gift + proof | [Brick by Brick](https://brick-by-brick.beehiiv.com/p/static-ads-every-dtc-marketer-should-study) |
| feature | "The proof is in the poop" + "6g of prebiotic fiber" (Gruns) | Wit + a number callout | [Brick by Brick](https://brick-by-brick.beehiiv.com/p/static-ads-every-dtc-marketer-should-study) |
| feature | "12 weeks to thicker, fuller looking hair" (The Body Shop) | Timeframe + result | [TrendTrack](https://www.trendtrack.io/blog-post/static-ads-examples) |
| feature | Us-vs-them callouts: "laptop sleeve", "secret pockets", "machine washable" (Brevitē) | Comparison table | [Brick by Brick](https://brick-by-brick.beehiiv.com/p/static-ads-every-dtc-marketer-should-study) |

**Practitioner rules for copy**
- [Motion (now runneth)](https://runneth.com/blog/static-ads-creative-strategy):
  - a big 2-3 word headline, read first
  - at most three benefit callouts
  - no logo
- [Alex Cooper](https://alexcooper.beehiiv.com/p/how-to-make-better-static-ads-in-2026):
  - take headlines from customers' review language
  - plain beats clever
  - write for someone who has never heard of the brand

**Price and discount framing**
- [ManyPixels](https://www.manypixels.co/blog/marketing-design/black-friday-ad-examples):
  - Make the number the biggest element and the event name a small label.
  - Use % below about $100 and $ off above it (the "Rule of 100",
    [Shortform summary of Berger](https://www.shortform.com/blog/rule-of-100/)).
  - Say "everything" when the discount is sitewide.
  - Prefer urgency the shopper can check (a date) over "ends soon".
- [Darkroom](https://www.darkroomagency.com/observatory/black-friday-ad-campaigns):
  - Order the ad as discount, product, end date, one CTA.
  - Show a "was" price only if it was really charged (it cites the FTC
    deceptive pricing guides).
  - Countdowns work only if the deadline is real.
- [Intelligems](https://www.intelligems.io/resources/blog/should-i-use-percentage-off-or-dollar-off)
  has margin math on % vs $ off, but no test data.
- [AdRoll](https://www.adroll.com/blog/ad-copy-5-data-driven-best-practices)
  reports these from its own platform data, not independently checked:
  - 10-15% higher CTR with the price in the ad text
  - "Shop now" gets about 2× the clicks of "Learn more"
- None of the TrendTrack examples used a strikethrough or "from $X". Graza's
  bundle ad in the Ad Library does use one (§2).

**CTAs**
- Seen on example ads: "Shop now" (Alo, Helly Hansen), "Order now", "Start
  for free".
- We found no controlled test of a specific CTA ("Get 30% off") against "Shop
  now". A test log we saw only in search results said there is no universal
  winner.
- Meta adds its own CTA button in the bottom UI. That button is why the bottom
  35% is reserved
  ([FB Stories guide](https://www.facebook.com/business/ads-guide/update/image/facebook-story)).

**Generic AI copy tells**
[HumanizeAI](https://humanizeai.com/blog/signs-of-ai-writing-in-marketing-copy/)
lists:
- inflated verbs: leverage, unlock, elevate, seamless
- "not just X, it's Y"
- rule-of-three triplets
- unsourced proof ("Trusted by…")
- hedging
- slogan closers ("No hype. No shortcuts.")
- vague audiences

[eesel](https://www.eesel.ai/blog/can-ai-write-ad-copy) calls "Learn more" and
"Get started" safe but uninspired.

### Real ad vs generic AI copy

These pairs are illustrations we wrote, not ads we observed. The left column
uses the observed structures above. The right column uses the observed tells.

| Angle | Shaped like the observed ads | Generic AI shape |
|---|---|---|
| offer | "30% off the Leopard loop" | "Unlock amazing savings today" |
| problem-solution | "Phone slipping? Slip a finger in." (a real S3 Astra output, [text-model.md](text-model.md)) | "Say goodbye to phone worries" |
| social-proof | "75,000+ five-star reviews" (Loopy's own ad copy, §2) | "Loved by customers everywhere" |
| gift | "For the friend who sketches everything" | "The perfect gift for everyone" |
| feature | a number or physical detail from the product page | "Elevate your everyday carry" |

### Inference

- Across angles, praised ads carry one specific a stranger can picture:
  - a number or unit
  - a body part or pain
  - a named recipient
  - a customer's own sentence

  The failures are abstractions ("your journey", "crafted for", "experience
  the difference").
- S3 already found that Astra avoids "Shop now" and kit sample lines
  ([text-model.md §2](text-model.md)). Specificity is the next gap, and the
  avoid list can't enforce it.
- Gift headlines usually borrow from another angle (offer, proof or
  comparison). The gift angle only needs to add the recipient.
- Our sale format, "$27.99 (was $39.99)", fits a secondary price line. The
  headline carries the % (most Shopify DTC products are under $100).

## 2. Brand ads observed (Loopy and DTC brands)

### How we looked

- The [Meta Ad Library](https://www.facebook.com/ads/library/) loaded without
  a login in the built-in browser. Filters: US, active ads, seen 2026-12-05.
- We looked at Loopy (keyword search) and the advertiser pages of four
  brands, by `view_all_page_id`:
  - Jones Road Beauty (JRB): 107371600800343
  - The Ridge: 176366735873065
  - Graza: 102637398978655
  - Kizik: 2016247925274302
- Olipop had no active US ads. Casetify, Liquid Death, Glossier, Bombas and
  Brightland were not tried.
- The Library IDs below let anyone find each ad again. For ads with several
  versions, the image we saw may be one variant, so a few JRB pairings of ID
  and image are approximate.
- Copy is quoted as it appears on the image unless the row says otherwise. The
  CTA column is Meta's own button unless the row says otherwise.

### Observed

| Brand (Library ID) | Angle | Headline on the image | CTA | Price | Layout |
|---|---|---|---|---|---|
| Loopy (~22 active image ads, e.g. 3830744193885189, 1164674999259259) | Launch or restock, gift, proof in the post text | **None.** The proof is in the post text and link headline: "75,000+ Five-Star Reviews", "[NEW] Cocoa Checkered", "Holiday, Your Way" | Shop now / Order now | No | Plain product or lifestyle photos: a case on a matching bag against a two-tone tan background, a hand through the loop, a person holding several cases by a tree. Mostly 3:4 or square, not 9:16 |
| JRB (2040326499990203) | Problem-solution aimed at an age group | "YOUR SKIN HAS A NEW GLOW AFTER 50" | Shop Now. "Take the quiz →" is drawn on the image | No | 9:16, white. Headline at the top with a pink highlight bar, a grid of pots in the middle, black pill below |
| JRB (937534906105561) | Problem-solution | "TIRED OF GUESSING WHAT SHADE IS RIGHT FOR YOUR SKIN?" | "TAKE THE QUIZ" drawn on the image | No | Headline in a pink box at the top, 2 pots in the middle, black CTA bar |
| JRB (ID not recorded) | Identity + proof | "The no-makeup makeup for chronically late people" | Shop Now | No | Serif headline at the top, one pot centred, "29,931 5 STAR REVIEWS" badge |
| JRB (1638405284596551) | Feature | "NO HEAVY POWDERS. NO FILLERS. JUST COVERAGE." | Shop Now | No | Heavy black type on the left, 4 sticks fanned on the right, white |
| JRB (2028641601139260) | Feature (range) | "30 SHADES" | Shop Now | No | Big headline at the top, grid of sticks |
| Ridge (2024564888212373) | Offer | "SORRY IF YOU PAID FULL PRICE" | Shop Now | Yes: bar "BLACK FRIDAY SALE UP TO 49% OFF" | Huge white headline at the top, grid of wallet colours, offer bar at the bottom. 4:5 |
| Ridge (2156986525184201) | Gift + offer | "THE BEST GIFT FOR ANY SPORTS FAN" | Shop Now | Yes: "up to 52% OFF" corner badge + "FREE BEANIE GIFT" | Stacked wallets on the left, headline at the bottom right |
| Ridge (4506375056295580) | Offer as a founder letter | "WE'RE SAYING GOODBYE" | Shop Now | Yes, in the body: "UP TO 49% OFF" | Small product, red headline, letter-style paragraph, black background |
| Graza (2098705790713745) | Offer / bundle | "3 MONTHS OF OLIVE OIL FOR: ~~$60~~ $45" | Shop Now | Yes: struck-through anchor + "FREE FRIZZLE SPRAY!" sticker | 9:16, yellow. Price headline at the top, bottles in a box in the middle, "LIMITED TIME ONLY" at the bottom |
| Graza (2281013135966316) | UGC / proof | "Thank you @getgraza" | Shop Now | No | Phone photo with Instagram Story text stickers |
| Kizik (1112583741749804) | Feature | "SLIP INTO SOMETHING WATERPROOF" | Shop Now | No | Boots fill the frame, small headline at the top |
| Kizik (1581853456820225) | Use case | "#1 PARENTING WIN / HANDS FREE SHOES" | Shop Now | No | Grid of 3 lifestyle photos, headline in a white panel |
| Kizik (1132746106411097) | Seasonal / gift | "SLIP-ON SHOES FOR THE HOLIDAYS" | Shop Now | No | Shoes on a wood floor, headline at the top. Post text: "150,000+ 5-star reviews" |

**loopycases.com (seen 2026-12-05)**
- **Current offer.** The [holiday deals page](https://www.loopycases.com/pages/holiday-deals-2026)
  runs until 12/13/2026:
  - 15% off sitewide with code HOLIDAY15
  - buy 2, get 20% off with HOLIDAY20
  - free US shipping on orders over $50
- **Prices.** The [All Cases](https://www.loopycases.com/collections/all-cases)
  collection shows regular prices only, no compare-at: $39.99-45.99, mostly
  $42.99.
- **Proof.** The [Cocoa Checkered page](https://www.loopycases.com/products/cocoa-checkered)
  lists:
  - 5.0 stars from 293 reviews
  - 8-foot drop tested
  - 30-day trial
  - Lifetime Guarantee
  - Righty / Lefty / Ambidextrous loop options
- **Ad copy.** Loopy's ads cite "70,000+" to "75,000+" five-star reviews.
- **Voice.** Warm and playful, with lines such as "Say hello to…" and "Gift
  one, keep one."

Teardown pages add more ads of the same kind:
- [Backlinko](https://backlinko.com/static-ad-examples): AG1's headline with
  the product directly under it, True Classic as a Story mirror selfie with
  callouts
- [TrendTrack (FR)](https://www.trendtrack.io/fr/blog-post/static-ads-examples):
  AKT London's flat-lay with offer + review count + press line

### Inference

- **Headline position.** Strong DTC statics put one short headline (3-10
  words) at the top of the frame, the product hero in the middle, and an offer
  or proof element at the bottom. In 9:16 Stories, that bottom element would
  sit in Meta's reserved 35%. Several of these creatives are 4:5 feed ads, so
  their bottom badges don't carry over to our format: a proof or offer line
  belongs just under the headline or just under the product.
- **Price.** A price appears only with a sale or bundle, and always as % off
  or a struck-through anchor (Ridge, Graza, AKT), never a bare price. This
  supports B6 in §5.
- **CTA.** The Meta button was "Shop Now" on every ad we recorded. Only JRB
  drew its own CTA on the image ("Take the quiz →"). An in-image CTA pill is a
  minority pattern (question 1 in §6).
- **Loopy itself runs text-free photos.** All its persuasion (review count,
  launch, gift) is in the post text. For a Loopy demo, our ads bring the
  headline into the image, which none of its current ads do. Its own photos (a
  hand through the loop, a case against a two-tone tan background) are good
  scene references.

## 3. 9:16 composition and typography

### Observed

- **Safe band (Meta, official).** Keep roughly 14% top, 35% bottom and 6% each
  side free of "text, logos, or other key creative elements", so the CTA and
  profile icon don't cover them.
  - Sources: [FB Stories](https://www.facebook.com/business/ads-guide/update/image/facebook-story),
    [IG Stories](https://www.facebook.com/business/ads-guide/update/image/instagram-story),
    [IG Reels](https://www.facebook.com/business/ads-guide/update/image/instagram-reels).
  - Numbers are the same across all three. Recommended size is 1440x2560.
  - Headline limit 40 characters (FB Stories). Reels primary text is 44
    characters.
  - Older third-party guides still say 20% bottom
    ([Bannerbear](https://www.bannerbear.com/blog/5-minute-crash-course-to-facebook-single-image-ads/)).
  - [Billo](https://billo.app/blog/meta-ads-safe-zones) says Stories and Reels
    were merged into one zone in March 2026, but cites no Meta announcement.
- **Text amount.** Meta dropped the 20% text rule
  ([SEJ](https://www.searchenginejournal.com/facebook-removes-the-20-text-limit-on-ad-images/)).
  Its older guidance said low-text images perform better
  ([Adzooma](https://adzooma.com/blog/facebook-advertising-removes-20-text-rule-on-images)).
  We couldn't load Meta's current help page on text overlays: only its title
  rendered ([help 980593475366490](https://www.facebook.com/business/help/980593475366490)).
- **Hierarchy.**
  - One focal point: one product or one face
    ([Adobe](https://www.adobe.com/express/learn/blog/how-to-design-an-ad)).
  - One message, one value proposition, one action; trust badges small and
    near the product ([Segwise](https://segwise.ai/blog/anatomy-high-converting-static-ad)).
  - The headline is largest and read first. Small benefit text was hard to
    read while scrolling
    ([Motion / runneth](https://runneth.com/blog/static-ads-creative-strategy)).
  - Let the product shot carry the ad. Text should be readable at a glance
    within 3 seconds
    ([Hootsuite](https://blog.hootsuite.com/instagram-ad-design/)).
  - Put text over white space and keep it away from the top label
    ([Sprout](https://sproutsocial.com/insights/instagram-story-ads/)).
- **Numbers from one agency**
  ([ATTN](https://www.attnagency.com/blog/static-image-ad-design-principles)):
  - the hero element fills 60% or more of the image
  - 20-30% of the image is negative space
  - three text elements
  - CTA as a bold button

  No methodology, and the px sizes assume a smaller canvas. Treat it as
  opinion.
- **Lo-fi vs polished: the evidence disagrees.**
  - For lo-fi:
    - Motion: 42% of top-spending ads were lo-fi
      ([Creative Trends](https://motionapp.com/creative-trends), seen in a search
      summary only).
    - A Funnelfox recap says lo-fi wins if it means native rather than careless
      ([Funnelfox](https://blog.funnelfox.com/creative-that-converts)).
  - Against:
    - [Knowlify](https://knowlify.com/articles/lo-fi-vs-polished-ads-on-meta-which-performs-better)
      and [AppsFlyer](https://www.appsflyer.com/resources/reports/creative-optimization-report/)
      find no category winner.

### Observed in our own S2 outputs

From the [arm A review montage](../../spikes/image-gen/out/review-A-x.jpg)
and the [Sienna fidelity sheet](../../spikes/image-gen/out/fidelity-sienna-sketches.jpg):

- **What the S2 prompt asked for.** Headline at 15-38% and CTA pill at 45-63%,
  so all text sits in the upper half and the product below it
  (`spikes/image-gen/out/prompts.json`).
- **Where the product landed.** In most Leopard and Matcha images the case and
  hand fill roughly 40-95% of the height. The loop strap, which is the
  product's point, often falls below the 65% line, where Meta's CTA and
  caption overlay sit.
- **Backgrounds behind text.** Headlines sit on busy backgrounds: a street
  with cars, wood grain, leaves. They stay legible because the type is very
  bold and dark. Nothing in the prompt asked for a calm area behind the text.
- **Scale.** In arm B the product is small (about 15-20% of frame height),
  which cuts against the "hero element fills 60% or more" advice above.

### Inference

- Our band has three jobs, from top to bottom:
  - headline
  - product, including its key feature
  - CTA

  It runs from y 269 to y 1248 on 1920, which is 51% of the height. The
  product can bleed into the bottom 35% (a hand, a table edge), but its
  identifying part should not.
- A workable stack inside 14-65%:
  - headline at 15-28%
  - product at 28-60%
  - CTA pill at 58-64%, right under the product

  A centred, single-column stack matches the one-focal-point advice. This
  layout is our inference, not something we observed.
- Legibility without a flyer look: ask for a calm, low-detail area behind the
  headline (wall, sky, out-of-focus background). Don't ask for a band, scrim
  or box: S2 arm B showed models "reserve" space by pasting flat bands
  ([image-gen.md](image-gen.md)).
- Meta's own CTA button makes our in-image pill partly redundant. Keeping it
  is a product call (§6).

## 4. Product fidelity and scene writing

### Observed

- **Making AI product images look real**
  ([Photoroom](https://www.photoroom.com/blog/how-to-make-ai-product-images-look-real-for-e-commerce)):
  - one light source shared by product and background (direction, softness,
    colour temperature)
  - a contact shadow matching the light
  - the product resting on the surface, at a believable scale
  - natural blur
  - Over-sharpening, over-saturation and uniform gloss read as CGI.
- **[Jamey Gannon talk](https://runneth.com/library/talk/how-to-make-ai-product-photography-that-doesn-t-look-fake-nano-banana-pro-gpt/):**
  - Name one light direction and a real lens.
  - Add a directive that geometry, colours and fonts stay unchanged. She
    estimates this made results about 50% more accurate (her own estimate).
  - Ask the model to adjust the product's angle and lighting to the scene, or
    it looks like a sticker.
  - Long prompts lower adherence.
- **Hands**
  ([Coinis](https://coinis.com/blog/hand-holding-ad-image-preset-coinis)):
  in-hand shots suit small items whose size is hard to judge. Use one hand, a
  natural grip, a simple background and the product unobstructed. AI hands
  need checking.
- **How often models keep product details**
  ([Photoroom benchmark](https://www.photoroom.com/blog/top-editing-image-models-maintain-product-details-only-28-of-the-time),
  850 products, vendor source):
  - Only 27-29% of outputs had no fidelity issue (Nano Banana 2, Pro and
    GPT Image 2).
  - Failure rates:
    - logo or text distortion: 20.1%
    - missing elements: 12.5%
    - pattern changes: 11.4%
    - colour shifts: 8.1%
- **Hex colours**
  ([img.ly](https://img.ly/ai-benchmarks/findings/brand-color/), vendor):
  - Hex codes help but don't guarantee the colour.
  - GPT Image 2.5 Sunburst scored 4.00/5 and Nano Banana 2 about 3.0-3.4.
  - Neither OpenAI nor Google documents hex input
    ([Novoads](https://novoads.ai/blog/ai-image-brand-colors-hex-codes)).
  - Practitioners pair a name with the hex ("deep teal #0f766e")
    ([Morphic](https://morphic.com/es/resources/how-to/specify-colors-ai-image-generation)).
- **Colour inversion.** We found no source on figure/ground inversion
  specifically.
- **OpenAI GPT-Image-2.6 prompting guide**
  ([guide](https://developers.openai.com/api/docs/guides/image-prompting?model=gpt-image-2.6)).
  Its worked examples are labelled 2.5 Sunburst.
  - Lead with the result: use (an ad), composition, aspect ratio, placement.
    Use labelled sections (scene, subject, details, constraints).
  - Quote text exactly and say how many times it appears. Exclude any other
    text.
  - For products, the guide's wording is "Preserve product geometry and label
    legibility exactly."
  - Match lighting, shadows and colour temperature.
  - Number input images and give each a role.
  - End with explicit exclusions.
  - Its self-check asks whether product shapes, labels and text are intact.
- **Google Nano Banana guidance**
  - "Describe the scene, don't just list keywords."
  - Product mockups name the surface, the lighting setup, the camera angle and
    the sharp-focus area. Leave a named empty area for text. Phrase negatives
    positively ("an empty street", not "no cars").
    ([Gemini 2.5 Flash Image blog](https://developers.googleblog.com/en/how-to-prompt-gemini-2-5-flash-image-generation-for-the-best-results/))
  - With references: [references] + [relationship instruction] + [new
    scenario]. Start with a strong verb.
    ([Cloud Nano Banana guide](https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana))
  - Give each referenced object a distinct name
    ([DeepMind guide](https://deepmind.google/models/gemini-image/prompt-guide/)).
  - We found no guide written for 2.1 specifically.
- **Logos.** Nano Banana changing logos despite "keep exactly the same" is
  reported, with no fix
  ([Google forum](https://discuss.ai.google.dev/t/how-to-keep-logo-intact-on-a-product-image/106665)).
  This matches S2's garbled "loopy" wordmark.

### Observed in our own S2 outputs (Sienna Sketches)

- **The product.** The packshot has a terracotta base with cream floral line
  art and a terracotta strap.
- **The scene.** It surrounded the case with:
  - cream sketchbooks with floral line drawings
  - terracotta and natural pencils
  - warm honey-coloured wood

  These are the product's own two colours and motif.
- **The failure.** The wrong outputs (27 of 28 "wrong" verdicts in S2) are
  cream cases with terracotta flowers. That is the colour of the sketch paper
  next to them. Sources:
  [fidelity sheet](../../spikes/image-gen/out/fidelity-sienna-sketches.jpg),
  [image-gen.md](image-gen.md#product-fidelity).
- **What the prompt said.** It described the case in one phrase and never said
  which colour is the base and which is the print (prompts.json).

### Inference (untested; candidates for #22)

- **Two likely causes, which may combine:**
  - the figure/ground relation was never stated
  - the props echoed the product's palette and motif
- **What would test it.** A prompt that:
  - states the base colour first ("a dark terracotta case; thin cream
    line-art flowers printed on top")
  - picks props in contrasting neutrals with no line art

  This could cut inversions without any model change. Seedream (13/13 wrong)
  is a good stress test.
- **Small and vertical products** (phone cases, lipsticks, bottles):
  - Scale them up with a hand-held or close-up shot, or raise them to
    mid-frame on a surface or pedestal.
  - State the product's height as a share of the frame.
  - Keep the identifying part inside 28-60%.

## 5. Proposals for v1.1 (not v1)

None of these change v1. Each needs the user's decision and a line in
docs/decisions.md before it reaches the spec. They are grouped by the v1 work
they would later touch.

### 5.1 Brief writing (touches E5, #32 code, after v1)

| # | Proposal | Evidence | Spec change? |
|---|---|---|---|
| B1 | Add an angle playbook to the brief prompt: one line per angle with the headline shapes in §1 | §1 table | Prompt only |
| B2 | Each headline must carry one concrete specific: a number, a physical detail, a pain, a recipient or a verbatim proof point. It must come from the kit or the product facts; never invent one | §1 inference; S3 shows specificity is the gap | Prompt only |
| B3 | Extend the default avoid list with the AI tells: unlock, elevate, seamless, game-changer, journey, "not just … it's", "experience the" | HumanizeAI, eesel | §4.3 avoid-term check, small |
| B4 | CTA = verb + object, tied to the angle ("Get 30% off", "Gift the print", "Shop the loop"). "Learn more" never. "Shop now" at most once per product | AdRoll, eesel; no test favours specific CTAs, so this is a taste rule | Prompt only |
| B5 | Offer headlines: the number first; % under $100, $ off at or above $100; wording must match `campaigns.offer.text`; an end date only if `offer.ends_at` is set | ManyPixels, Darkroom | Prompt + a code check that any % or $ in the headline matches the offer |
| B6 | Price defaults: `show_price` true for `offer` and whenever the product is on sale; otherwise the model chooses. The evidence for price on non-offer angles is weak | AdRoll (platform data), Segwise | Prompt only |
| B7 | Write `scene` in a fixed order (§5.4) so the image prompt stays predictable and fits 700 chars | OpenAI and Google guides | Prompt only |

### 5.2 Image prompt (touches E6, #33 code, after v1)

| # | Proposal | Evidence | Spec change? |
|---|---|---|---|
| I1 | Add a **product look line** stating base colour, print colour, and the key feature with its position ("dark terracotta case #B5654A; thin cream line-art flowers printed on top; terracotta finger-loop strap on the back"). Written once per product from the packshot by a vision call and cached | Sienna (§4); OpenAI "preserve product geometry" | New `products` field + one vision call per product (§4.3, §3.2) |
| I2 | Props rule: at most 2-3 props, in colours that contrast with the product. Never repeat the product's print, motif or main colour in the scene | Sienna observation; Segwise "one focal point" | Prompt (brief + image) |
| I3 | **Key-element band:** the product's identifying part sits between 28% and 60% of the height. Only a hand or surface may extend into the bottom 35% | Meta "key creative elements"; S2 strap placement | §4.4 placement line; maybe the OCR/vision check |
| I4 | Hierarchy: headline largest, then one CTA pill, then a small price line. No other text, logo, badge or sticker. A calm, low-detail area behind the headline, never a flat band | Motion, Segwise, Hootsuite; S2 arm B seams | Prompt only |
| I5 | Realism block: one named light direction, a matching contact shadow, real lens/depth of field, natural texture; "adjust the product's angle and lighting to the scene" | Photoroom, Gannon | Prompt only |
| I6 | Product scale: the product (with hand if held) fills about 30-40% of the frame height. ATTN's "60%" is for the whole hero element and assumes no reserved bands | ATTN, S2 arm B | Prompt only |
| I7 | Per-model wording: GPT gets labelled sections and a closing self-check line. Nano Banana gets narrative prose, opens with a verb, and refers to "the product in image 1" by role | OpenAI guide, Google guides | Two prompt builders behind one interface |

### 5.3 Taste re-test (#22)

Possible arms, cheap enough to run alongside #22's existing plan:

1. **Sienna inversion.** S2 prompt vs S2 + I1 + I2, on
   gpt-2.6-sunburst, Nano Banana 2.1 and Seedream as a stress test. 3 runs
   each. Same vision-judge verdict as S2.
2. **Key-element band.** S2 placement wording vs I3 wording. Measure with a
   vision judge: where is the strap (y fraction)?
3. **Copy specificity.** Briefs written with B1 + B2 vs the v1 prompt, scored
   blind by the user on "would stop my scroll" and "sounds like an ad, not
   AI".

### 5.4 Templates

**Scene order** (B7; fits in 700 chars):
1. setting and surface
2. light (direction, time, quality)
3. how the product appears: held or placed, angle, scale and position, and
   where the key feature faces
4. 2-3 props in contrasting colours
5. the calm area behind the headline
6. mood in brand terms (from `imagery_style`)

All three examples below are illustrations. The Leopard and Sienna products
and prices are from S2 and spec §4.3. No proof points are invented: where a
brief would need one, it shows a slot.

**Example brief 1: offer (Leopard, with Loopy's live HOLIDAY15 offer, §2)**
- campaign offer: `{ text: "15% off sitewide", code: "HOLIDAY15", ends_at: 2026-12-13 }`
- headline: `15% off every Loopy case` (24 chars)
- cta: `Use code HOLIDAY15` (18 chars, 3 words)
- show_price: false. The discount is a code, so Shopify has no compare-at
  price to show, and a bare price under a % headline reads oddly.
- If the product were on sale in Shopify (spec §4.3 example "$27.99 (was
  $39.99)"):
  - the headline would be `30% off the Leopard loop` (24 chars)
  - `show_price` would be true
- scene (~450 chars):
  > Sunlit outdoor café table, pale stone top. Late-afternoon sun from the left,
  > soft long shadows. One hand holds the Leopard case upright at mid-frame,
  > fingers through the black loop strap so the strap faces the camera; the
  > case fills about a third of the frame height. A white espresso cup and a
  > folded linen napkin, both plain. Behind the upper third, a softly blurred
  > cream wall with no detail. Warm, candid, shot-on-phone feel.

**Example brief 2: problem-solution (Matcha Green)**
- headline: `Phone slipping? Slip a finger in.` (33 chars)
- cta: `Shop the loop` (13 chars)
- show_price: false
- scene: a kitchen counter in morning light from a window on the right. A hand
  holds the case by the loop over the counter, with the loop at the centre of
  the frame. Props: one ceramic mug in charcoal, chosen to contrast with the
  green. A plain off-white tiled wall, out of focus, behind the upper third.

**Example brief 3: gift (Sienna Sketches)**
- headline: `For the friend who sketches everything` (38 chars)
- cta: `Gift the print` (14 chars, 3 words)
- show_price: false
- scene: the case lies at a slight angle on a slate-grey linen surface, with
  soft daylight from the top left and a gentle contact shadow. Props: a
  deep-green ribbon and a plain kraft gift tag with no writing.
  - What changed from S2: no sketchbooks, no terracotta pencils, no floral
    paper (I2).
  - Behind the upper third: a softly lit plain grey wall.

**Image prompt template, GPT-Image (I1-I7 applied)**

```text
Use: a photorealistic vertical 9:16 Instagram/Facebook Story ad, 1088x1920.

Scene: {brief.scene}

Product (image 1 is the product reference): {product_look_line}.
Preserve the product's geometry, colours, print and strap exactly as in
image 1. The base colour is {base}; the print sits on top of it. Adjust only
the product's angle and lighting to match the scene. Keep the {key_feature}
clearly visible between 28% and 60% of the image height.

Light: one {light_direction} light; product and scene share it; a soft
contact shadow under the product. Natural texture, no CGI gloss.

Text (render each exactly once, character for character):
- Headline "{headline}": the largest element, bold {font_style}, in
  {text_colour}, centred, between y=270 and y=540 of 1920, over a calm,
  low-detail part of the scene.
- Button: a rounded pill in {accent_hex} containing "{cta}", directly
  below the product, above y=1245.
- {if price} Small line "{price_text}" under the headline.
All text at least 65 px from each side. Nothing in the top 270 px or below
y=1248 except background, a hand or a surface.

Exclude: any other text, logos, badges, stickers, watermarks or UI. Do not
add text to the product. Do not repeat the product's print or colours in
the props.

Before finishing, check: the product matches image 1, the base colour is
{base}, and the text is exact and inside the stated area.
```

**Nano Banana variant (I7)**: the same content as narrative prose. Open with
the verb ("Create a vertical 9:16 photograph for a social story ad…"), refer
to "the phone case from the reference image" by name, describe the calm area
for the headline positively, and keep the exact text in quotes.

## 6. Open questions for the user (for v1.1)

1. **Keep the in-image CTA pill?** Meta already adds a CTA button at the
   bottom. The pill helps the static read as an ad when shared, and S2 made it
   reliably. Options:
   - keep it
   - make it optional per brief
   - drop it and use the space for the product
2. **Product look line (I1).** It needs one vision call per product and a new
   field. Options:
   - add it
   - let the brief model write it from text only, which is weaker because it
     never sees the packshot
3. **Copy tone.** The ads teardown writers praise are often blunt or rude
   ("Trouble pooping?"). Should the brief prompt allow that when the kit's
   voice permits it, or keep a polite floor?

## Sources

**Meta**
- https://www.facebook.com/business/ads-guide/update/image/facebook-story
- https://www.facebook.com/business/ads-guide/update/image/instagram-story
- https://www.facebook.com/business/ads-guide/update/image/instagram-reels
- https://www.facebook.com/business/help/980593475366490 (title only)

**Ad Library and Loopy (seen 2026-12-05)**
- https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=loopy%20cases&search_type=keyword_unordered&media_type=image
- https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&search_type=page&view_all_page_id=107371600800343 (Jones Road)
- https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&search_type=page&view_all_page_id=176366735873065 (Ridge)
- https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&search_type=page&view_all_page_id=102637398978655 (Graza)
- https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&search_type=page&view_all_page_id=2016247925274302 (Kizik)
- https://www.loopycases.com/pages/holiday-deals-2026
- https://www.loopycases.com/collections/all-cases
- https://www.loopycases.com/products/cocoa-checkered
- https://www.trendtrack.io/fr/blog-post/static-ads-examples

**Teardowns and copy**
- https://www.manypixels.co/blog/marketing-design/black-friday-ad-examples
- https://www.foreplay.co/post/best-holiday-facebook-ads
- https://www.foreplay.co/post/how-brands-like-alo-yoga-launch-facebook-ads-that-work
- https://brick-by-brick.beehiiv.com/p/static-ads-every-dtc-marketer-should-study
- https://brick-by-brick.beehiiv.com/p/5-static-ads-that-caught-our-eye-this-week
- https://backlinko.com/static-ad-examples
- https://www.trendtrack.io/blog-post/static-ads-examples
- https://www.growthwaves.io/p/four-killer-static-ads
- https://runneth.com/blog/social-proof-facebook-ads
- https://runneth.com/blog/static-ads-creative-strategy
- https://alexcooper.beehiiv.com/p/how-to-make-better-static-ads-in-2026
- https://www.darkroomagency.com/observatory/black-friday-ad-campaigns
- https://www.shortform.com/blog/rule-of-100/
- https://www.intelligems.io/resources/blog/should-i-use-percentage-off-or-dollar-off
- https://www.adroll.com/blog/ad-copy-5-data-driven-best-practices
- https://humanizeai.com/blog/signs-of-ai-writing-in-marketing-copy/
- https://www.eesel.ai/blog/can-ai-write-ad-copy

**Composition**
- https://www.attnagency.com/blog/static-image-ad-design-principles
- https://segwise.ai/blog/anatomy-high-converting-static-ad
- https://sproutsocial.com/insights/instagram-story-ads/
- https://blog.hootsuite.com/instagram-ad-design/
- https://www.adobe.com/express/learn/blog/how-to-design-an-ad
- https://www.searchenginejournal.com/facebook-removes-the-20-text-limit-on-ad-images/
- https://adzooma.com/blog/facebook-advertising-removes-20-text-rule-on-images
- https://www.bannerbear.com/blog/5-minute-crash-course-to-facebook-single-image-ads/
- https://billo.app/blog/meta-ads-safe-zones
- https://blog.funnelfox.com/creative-that-converts
- https://knowlify.com/articles/lo-fi-vs-polished-ads-on-meta-which-performs-better
- https://www.appsflyer.com/resources/reports/creative-optimization-report/
- https://motionapp.com/creative-trends (search summary only)

**Image models and fidelity**
- https://developers.openai.com/api/docs/guides/image-prompting?model=gpt-image-2.6
- https://developers.googleblog.com/en/how-to-prompt-gemini-2-5-flash-image-generation-for-the-best-results/
- https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana
- https://deepmind.google/models/gemini-image/prompt-guide/
- https://www.photoroom.com/blog/how-to-make-ai-product-images-look-real-for-e-commerce
- https://www.photoroom.com/blog/top-editing-image-models-maintain-product-details-only-28-of-the-time
- https://runneth.com/library/talk/how-to-make-ai-product-photography-that-doesn-t-look-fake-nano-banana-pro-gpt/
- https://coinis.com/blog/hand-holding-ad-image-preset-coinis
- https://img.ly/ai-benchmarks/findings/brand-color/
- https://novoads.ai/blog/ai-image-brand-colors-hex-codes
- https://morphic.com/es/resources/how-to/specify-colors-ai-image-generation
- https://discuss.ai.google.dev/t/how-to-keep-logo-intact-on-a-product-image/106665

**Could not load**
- MagicBrief's static-ads post now redirects to Canva.
- Jon Loomer's CTA page returned 403.
- Meta's creative best-practices page returned 404.
- Search Engine Land's "ugly ads" piece returned 403.
- No Foreplay, Atria or Common Thread Collective teardown with headline copy
  turned up.
