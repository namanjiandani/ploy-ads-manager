# Spec: source of truth for what we build

Issue #4 (D2). Written 2026-12-05 from the D1 decisions (#10), R1-R4 and S1-S3.
- Explainer (superseded by R10): [Ads Manager Wireframes](https://claude.ai/artifact/YZgghX2e62uHREuSX2pVA4) (Claude artifact, 2026-12-05; needs claude.ai sign-in). Low-fidelity wireframes of the pre-R10 campaign screens. They no longer match this file: for the R10 screens see the mocks linked from `docs/research/brand-product-ad.md`. This file stays the source of truth.
Code follows this file. If code has to diverge, update this file and log a
decision in `docs/decisions.md` in the same PR.

R10 (2026-12-07) replaced campaigns with Brand → Product → Ad and the global
chat with per-run and per-ad agent sessions: §0–§2, §3.2–§3.6, §4, §5.4,
§6.4 and §7 changed. Design input and mocks:
`docs/research/brand-product-ad.md`; decisions R10 D1–D12.

R11 (2026-12-24) brings campaigns back in a new form, modelled on Google's
Pomelli: the agent proposes them and their ads are already made. §0–§2,
§3.2–§3.4, §3.7, §4, §5.5, §6 and §7 changed. Design input:
`docs/research/pomelli-teardown.md`, `ploy-flow-audit.md` and
`features-to-keep.md`; decisions R11 D1–D14.
- Prototype: [Campaign flow prototype](https://claude.ai/artifact/4V7cuJPtNpRHScQLYR79ZZ)
  (Claude artifact, 2026-12-24; needs claude.ai sign-in; source in
  `spikes/pomelli-flow/`). Where it and this file disagree, this file wins.
- Built on 2026-12-24 (#295). For the R10 text, read this file at commit
  `40c4217`. Old tables and columns stay until the contract migration (§3.7).

Where a number or choice comes from, the source is given in brackets:
`[D1.3]` is decision 3 of #10 in `docs/decisions.md`, `[D2.x]` is a decision
logged with this spec, `[S2]` is `docs/research/image-gen.md`, and so on.

## 0. The product in one paragraph

A marketer pastes their Shopify store URL. The agent researches the store and
shows the brand as a page of cards, with the store's own words as evidence.
The user fixes what's wrong and clicks **Let's go** (pause 1). Meanwhile the
agent has already been making three campaigns of four ads each, so the next
screen opens on ideas with finished ads. The user opens an idea, or describes
their own campaign and confirms one short brief (pause 2). Every ad is a 9:16
picture made from a real product photo, with a headline and a button on top.
Text changes show as the user types. For the picture, they tell the ad's agent
what to change, and the agent offers to save general feedback as a rule for
every later ad. Approved ads are locked and download as finished images.
[R11 D1–D4]

**What has to feel fast** [ploy-flow-audit.md]. Each is measured again when
R11 is built, on loopycases.com:

| Moment | Today | Target |
|---|---|---|
| Let's go → Campaigns on screen | 6.5 s | under 1 s |
| Brand screen shown → first finished ad | about 75 s, after clicks | 60 s, with no clicks |
| Brand screen shown → all 12 ads | not possible | 100 s |
| Opening a campaign with finished ads | n/a | under 0.5 s |
| Changing a headline | 31 s | as you type |
| Own prompt → brief ready | 29 s | 10 s |

The prototype assumed 45 s for the first ad. 60 s is the realistic target:
about 20-25 s to write the first ad, then 26 s to draw it and 10 s to check.

## 1. Screens and UX

### 1.1 Layout [R11 D1, R12]

- **`/`**: home. Shows the URL input and the user's brands.
- **`/how-it-works`** and **`/start`**: the welcome steps (§1.2a).
- **`/brands/[brandId]`**: brand workspace, one full-width panel, no chat pane.
  - While the kit is `draft`: research (§1.3), with nothing around it, or the brand screen (§1.4).
  - Once the kit is `approved`: four pages, **Campaigns** (default, §1.5),
    **Product ads** (§1.5c), **Ads** (§1.9) and **Brand kit** (§1.8).
- **The rail**: a slim bar on the left (along the bottom on a phone) with the
  brand's logo (to your brands), Brand kit, Campaigns, Product ads and Ads.
  It is there from the brand screen on; all but Brand kit wait until the kit
  is confirmed. Ads shows how many ads are waiting for a decision, leaving out
  ads still drawing.
- **Nothing waits for the server to look like it worked**: a click changes the
  screen at once and the saving happens behind it [R12].
- **URL state** (search params, no new routes, no remount):
  - `?view=campaigns|products|ads|kit` (none means `campaigns`)
  - `?campaign=<id>` opens a campaign (§1.5a), or a product set with
    `view=products`
  - `?product=<id>` with `view=products`: choosing templates for it (§1.5c)
  - `?ad=<id>` opens the ad editor (§1.7) over whatever is shown
  - `?filter=to_review|approved|rejected` on the Ads tab
  - Old links: `?product=` without `view=products`, and `?create=`, open Campaigns.
    `?run=<id>` opens the campaign that run became (§3.7).
- **The agent** has one chat, in the ad editor (§1.7). There is none on the
  brand kit page [owner, 2026-12-24] and none for a campaign.
- **Motion**: screens and new cards rise 8 px and fade in over about 200 ms, quick
  to start and soft to land (`ease-snap`). A
  finished ad appears in its own frame, so nothing around it moves. No
  motion under reduced motion.
- **While an ad is written or drawn**, the brand's own colours circle over
  its frame without stopping, and a band of light passes every 2.4 s. A small
  line says what is happening and changes every 2.4 s ("Setting the scene",
  "Placing your product"); it names only work that phase does. The colours stay
  until the picture has loaded, then fade off it in 400 ms as it settles. Over an older picture that is being
  redrawn they are see-through. A brand with no colours gets greys. Other
  placeholders (the brand screen, the brief) are grey with a light passing.
- **Every other wait on a model** (the brief, campaign ideas, Refresh from site,
  reading a style picture, a new photo, the ad's agent) shows the spinner and
  the same kind of looping line. No wait shows a running clock [2026-12-26].
- **Time estimates** are round and in words ("about a minute", "just a few
  seconds"), and round up from what the logs show, so most waits end early.
- **The spinner** is four dots that gather and spread as they turn, the same
  everywhere. Under reduced motion it only fades.
- **Theme** [owner, 2026-12-25]: light or dark. It follows the device until the
  visitor picks **Light**, **Dark** or **System** from the menu at the foot of
  the rail (on a phone, at the top of the Brand kit page). The choice is kept in the browser.
  - Dark is olive black with cream text, Ploy's lime for the main button, thin
    borders instead of shadows, and page titles in a serif italic. Light keeps
    its own look and title font.
  - Logos and product photos sit on a white tile in dark, unless the logo has
    the brand's own background.
  - Home stays light, like ploy.ai. The welcome steps and research follow the theme.
  - Ads look the same in both, and so do the files.
- **Phones**: one column, the ad grid goes two
  across, and the editor stacks the ad over its fields.

There is no login screen. On the first visit the app signs the visitor in
anonymously, so every visitor gets their own workspace [D2.4].

### 1.2 Home (`/`)

**Home is the landing page, for every visitor** [2026-12-08, revised
2026-12-09: one Home whether or not the visitor has brands]. Home reads
like a Ploy feature page (modelled on ploy.ai/features/ai-website-builder),
full width, top to bottom:
1. Nav: the Ploy wordmark (ploy.ai's SVG, linking to ploy.ai) then "Ads
   Manager", How it works (to `/how-it-works`, §1.2a), FAQ, **Your brands** (only with brands; scrolls
   to the brand list), and **Sign in** (anonymous only, not in the shared
   demo), which scrolls to and opens the sign-in form (in Your brands, or in
   section 8 with no brands).
2. Hero: "New in Ploy" pill (ploy.ai's "Built in Ploy" pill: #212121 with
   #C3DBFF text), "The AI ad maker built for stores.", "Ploy reads your brand
   and makes ads for your products, in your colours, in your voice.", the URL
   input with ploy.ai's "Build your first page" button as **Make ads** (same
   size, colours and hover/press/click animation), "No store handy? Pick one",
   a dropdown of six public Shopify stores that fills the input, and three
   tilted, gently floating approved ads. Make ads never greys out; pressed
   with an empty input it focuses the input.
2a. **Your brands** (only with brands), right under the hero: a card headed
   "Your brands" with one card per brand, then Save your work / Sign in.
3. Logo wall: ploy.ai's "Trusted by high-horsepower founding teams at" strip,
   the same 14 teams and marks (from Ploy's CDN), drifting left; each mark
   turns from grey to colour on hover.
4. Statement: "The first ad is the starting line, not the finish." Each word
   fills from faint to ink as it scrolls through the viewport, over Ploy's
   pink balloon video (served from Ploy's CDN).
5. How it works: five cards, Read, Check, Make, Review, Iterate, each a title,
   a sentence and three points.
6. "Ads, shipped with Ploy.": a looping strip of ten approved ads made in this
   app (`public/landing/`), each labelled with its store. Pauses on hover.
7. Who it's for: Shopify founders; Agencies and Any store marked Coming soon.
8. FAQ (six questions), then Save your work / Sign in (anonymous only, and
   only with no brands: with brands it sits under the brand list). No
   closing URL input.
- Reduced motion: the heading renders filled, the balloon shows its still
  poster, the hero ads, ad strip and logo wall stand still, and Make ads
  doesn't animate.

**Brand cards** (in Your brands): one card per brand, newest activity first (logo, name,
domain, "N approved ads · M campaigns", last activity). Clicking a
card opens the workspace on Campaigns [R11 D1].
- Kit `draft` (research done, never confirmed): the card says "Your first ads
  are waiting" and has **Finish setup**, which opens the brand screen (§1.4).
- **Save your work** (§3.5): a quiet link under the brand list (and at the
  end of the landing page with no brands) while the user is anonymous, next to "Already saved your work?
  Sign in". Once an email is saved, it shows "Signed in as <email>" and
  "Sign out" [R7 D10, revised 2026-12-06: email and password].
  - **Hidden while the shared demo workspace is on** (§3.5, #133): every
    visitor is the same user, so there is nothing to save.

**Submitting a URL** swaps the page for the research page (§1.3) straight away.
It stays until the brand page is up. If the
store can't be used, the form comes back with the reason. An address that
can't be one is caught in the browser. It runs the server action `startBrand(url)`. It runs store
detection before any brand exists, which takes about 1 s [S1]:

| Case | What the user sees |
|---|---|
| Not a URL | Inline: "That doesn't look like a web address." |
| Site unreachable or times out (5 s) | Inline: "We couldn't reach that site. Check the address and try again." Retry button |
| Not a Shopify store (no `/meta.json` or `/products.json`) | Inline: "Shopify stores only for now. We read the product catalog straight from Shopify, which keeps prices exact." No brand is created [D1.3] |
| Shopify, but the catalog is empty | Inline: "This store has no public products to make ads from." |
| Domain already in this workspace | Opens the existing brand |
| Shopify | Creates the brand, starts research (§5.4) and opens the workspace on the research screen (§1.3) |

### 1.2a Welcome steps (`/how-it-works`, `/start`) [R12]

A second way in, for someone who wants to know what this is first.
- **How it works**: "Welcome to Ploy ads", three numbered cards (Build your
  brand kit, Get campaign ideas, Make every ad yours) and **Let's go**.
- **Enter your store**: one card in the middle of the page with the same URL
  form as Home, and **Continue**.
- Both have the logo and a ✕, back to Home.

### 1.3 Research [R12]

A checklist of the steps really running (`brands.research_step`, through
Realtime), with nothing around it. It has the store's address, a changing
headline, "You can leave this page; it keeps going.", "Usually about a minute",
and a bar with "2 of 5 steps". There is no clock [2026-12-25]. After 75 s the
estimate becomes "Taking a little longer than usual". A soft light passes over
the filled part of the bar while a step runs, and is off under reduced motion.
Each row has its state and what it found, without its own time:

| Step | Row | Once done |
|---|---|---|
| `detect` | Store found | Shopify, and the number of products |
| `catalog` | Catalog | Product photos, without gift cards |
| `branding` | Brand look | Colours and fonts |
| `inferring` | Brand voice | The one-liner |
| `suggesting` | Picking products | |

**The headline** says what the running step is doing, one line every 2.6 s,
looping until the step ends [2026-12-25]:

| Step | Lines |
|---|---|
| `detect` | Opening your store |
| `catalog` | Reading your products · Checking prices and sales |
| `branding` | Reading your homepage · Picking out your colours · Matching your fonts · Looking for your logo |
| `inferring` | Learning how you sound · Working out who you sell to · Finding lines worth quoting · Looking for facts your ads can use · Leaving out sales that will end |
| `suggesting` | Choosing products for your first ads |
| `done` | Your brand is ready |

- Lines name only work the step really does. Their order within a step is for
  show; the rows and bar are the real progress.
- A new step takes over after the current line has had at least 1 s. The old
  line slides up and out as the new one rises in; under reduced motion it only
  fades. Screen readers hear one line per step.
- If research stops, the headline is "Research stopped" and nothing loops.

The same page shows from the click, with the first step running, while the
server checks the store (§1.2). When research
finishes it says "Your brand is ready" until the brand cards are loaded, then the
brand screen opens by itself.

| Failure | Behaviour |
|---|---|
| Firecrawl down, rate-limited or times out (30 s) | The Brand look row says "Skipped. We couldn't read the site's styling. You'll pick colours next." Research continues from Shopify data only. Colours and fonts are stored empty with provenance `missing` |
| Research model returns 429 or errors | Switch to the fallback model for that call, with no UI change [D1.8] |
| Fallback fails too | "We couldn't write your brand profile." with **Retry** and **Fill it in myself**. The second opens the brand screen with those cards empty; the first campaigns start on Let's go instead of before it (§5.5) |
| Tab closed mid-research | The server finishes anyway (`after()`, §5.4). On return the screen shows the saved state |

### 1.4 Brand screen (pause 1) [R11 D2, D5, D6]

"Here's your brand. Click anything that looks wrong. We're already making your
first ads." A grid of cards, shown only while the kit is `draft`. Each card
shows its value the way it looks, not as a form field. **Edit**, or a click
anywhere on the card, opens a small dialog for that one thing, with Save and
Cancel.

The cards read in this order: who you are (logo beside what you do), how you
look (colours over fonts, beside picture style), who you talk to and how, then
the rules. Phones keep the same order in one column.

| Card | Shows | Evidence |
|---|---|---|
| Logo and name | The chosen logo. The dialog offers the header logo, the share image (order as today: header first unless its file name is seasonal, blank images left out) and Upload | |
| What you do | The one-liner, large. Max 120 characters | Source quote behind ❝ |
| Colours | Large swatches with hex. The main one is labelled "Ad buttons". Repeats are shown once. Shopify's default link blues are never taken [#223] | |
| Fonts | "Aa" in the heading font, and the names. Read-only | |
| Picture style | Three of the store's own photos, large, and a sentence | The photos |
| Who you sell to | A summary and the audience groups as chips | Source quote behind ❝ |
| How you sound | 3 words, then 2-3 lines quoted from the site | The lines are the evidence. One found on a page links to it |
| Facts your ads can use | Up to 5 | Each opens the site at the line it came from |
| Never say | Words and claims to avoid, and saved rules (§2.3). Empty at first | |
| Left out of your brand | Only if research set something aside: what it was and why | **Make a campaign** on each |

- **Source quotes** work as before. ❝ opens the quote in the card, with where
  it's from. A quote on a page links to it highlighted (`#:~:text=`); one from
  the store description has no link. An edited field loses its quote.
- **No badges** for scraped or inferred, and no count of things to check. Only
  a missing value is marked, on its own card ("Pick a colour").
- **No default button text.** Each ad has its own [R11 D5].
- **Make a campaign** confirms the brand if it's still a draft, then opens
  Campaigns with the item in the prompt box, ready to edit. Nothing is sent.
- **Let's go**, always in view at the bottom. No count of ads; text sits beside
  it only when something went wrong (below).

**Let's go** opens "Your brand kit is ready. What do you want to make?" at
once, while `confirmKit` saves behind it (kit `approved`, `confirmed_at`,
`kit_updated_at`) [R12]:
- **Campaigns** opens Campaigns, however many ads are ready [R11 D2].
- **Product ads** opens Product ads (§1.5c) [R13].
- Closing it leaves the kit confirmed, on the Brand kit page.

It shows once per brand. **Make a campaign** skips it. Edits made on this screen are held in the browser until then,
and applied to the early ads once, by the rules in §2.5.

| Case | Behaviour |
|---|---|
| Name or "What you do" is empty | Let's go is disabled and the card is marked |
| No logo, or narrower than 200 px | A line on the card: "We didn't find a sharp logo. Upload one if you have it." Never blocks |
| Saving fails | The question closes and the bar shows the error with Retry; the edits are kept. In the Brand kit tab, where each dialog saves on its own, the dialog stays open |
| The early ads couldn't be written or drawn | The bar says "We'll finish your ads on the next screen". Let's go still works (§5.5) |

### 1.4a Product picker [R11 D1, R12]

Opened by **Product** on the prompt box, in a panel under it. One click picks
the product and closes the panel. A picked product is a chip with a ✕, and
**+** adds another (up to 4, one per ad). The campaign brief uses the same one.
- Search (title, type, tags), then chips **On sale · New · Bestsellers** and
  the **Type** menu. A chip hides when it would match everything or nothing.
- Research's three picks first, then products with ads, then the catalog, 60
  at a time. Each shows its photo, title and price, with the compare-at price
  struck.
- Unsuitable products follow the same rules as before [R9 D3, #235]: gift
  cards never show, sold-out and photo-less ones sit behind **Show
  unavailable**, and a small photo gets "The ad may look soft".
- If `brands.catalog_synced_at` is over 24 h old, the catalog is re-read in
  the background when Campaigns opens [R7 D6].

### 1.5 Campaigns (`?view=campaigns`) [R11 D1, D2, R12]

"Campaigns. Start from our suggestions, or describe a new campaign."
- **Prompt box**: a large text field, **Product**, **Offer** (text, code, end
  date) and **Generate brief**, which opens the campaign brief (§1.5b). It
  needs words or a product: a product alone is enough. The placeholder asks
  for what works best, a customer and their moment: "Who is it for, and what's
  going on in their life?" Under it: "You'll get 4 image ads. You check the
  brief first.", and three example ideas that fill the box on a click. They
  hide once there is an idea [#311].
- **Recent campaigns**, once there is one: campaigns the user started, and ideas
  with an approved ad, newest first.
- **Suggestions based on your brand kit**: the three suggested campaigns.
- **A campaign card** is its first finished ad, its title, the whole
  description, and "4 ads ready to review" or "2 of 4 ads ready". The picture
  is a real ad from the campaign, with its headline and button, not a separate
  cover.
- **One of a campaign's four ads is the store's own photo** (§4.4), usually
  the first to land, because nothing has to be drawn.
- **Ads still drawing**: the card is there from the start with its title. Its
  picture is the drifting brand colours until the first ad lands. The prompt box works throughout.
- Below a "picture style changed" note, when there is one (§2.5).

| Case | Behaviour |
|---|---|
| The ideas aren't written yet | Three placeholder cards under a looping line that starts "Thinking up your first campaigns" |
| Writing the ideas failed | "We couldn't come up with ideas." with **Try again**. The prompt box still works |
| Daily limit reached | Ideas keep their title and text. The picture says "You've hit today's limit of 60 images". Generate brief answers with the same line in its dialog |

### 1.5a Campaign page (`?campaign=<id>`) [R11 D1, R12]

- **Back to Campaigns**, top left.
- **The brief**, a panel on the left that stays in view (on top on narrow
  screens): title and description (both editable in place), products, offer,
  and **Delete campaign**.
- **Add ads** floats at the bottom of the grid.
- **Add ads** asks "Anything specific?" (optional) and makes 2 more, using
  angles this campaign hasn't used where it can.
- **Reject the rest** appears once something is approved. It rejects every
  finished ad still to review in this campaign, with Undo [R8 D4].
- **Ads**: a large grid, three across (four on very wide screens, two on
  narrow ones). Cards and deciding are §1.6. Rejected
  ads leave the grid, and a line says "2 rejected. Find them under Ads."
- **Delete campaign** deletes its ads too. The confirm says how many are
  approved. Refused while one is drawing.

### 1.5b Campaign brief (pause 2) [R11 D1]

For the user's own prompt only. A dialog over Campaigns:
1. "Writing your brief", with a looping line and a shimmer. Target 5 s. With a product and no
   words, the agent finds the strongest honest idea for that product.
2. **"Campaign brief. Does this sound right?"**: Title (max 60), What it's about (max 300),
   Goal (max 120) and Offer (optional), all filled in and editable. The offer
   is filled in only from what the user gave, in the Offer button or typed in
   the prompt; the agent never invents one.
   Its products, picked by the user or else by the agent, can be changed here.
   **A note** above the form says what the agent couldn't do (a product that
   isn't in the store, a claim with no proof, a video). It isn't saved and
   never reaches the ads. When the idea is about a product the store doesn't
   have, no product is filled in and the user picks one [#311].
3. **Make 4 ads** opens the campaign page with four drifting frames. Ads appear as
   they finish.

Cancel keeps the prompt in the box and discards the brief. If the writing
fails, the dialog says so with Retry, and the form can be filled in by hand.

### 1.5c Product ads (`?view=products`) [R13]

One product, up to six templates, one ad per template. Follows Pomelli's
Photoshoot (docs/research/pomelli-photoshoot.md), except that each result is a
finished ad with its headline and button, not a bare photo.

1. **Pick a product**: the catalog, with the picker's search and filters
   (§1.4a). One click goes on. Recent product ads sit above it.
2. **Choose templates**: **Suggested for this product** comes first, six tiles
   with a short reason under each, **already picked**. Store photo is first, one
   suits the season, the rest the kind of product. Templates this product has ads from say "Made
   before" and are suggested last. In use is never suggested, because its
   pictures often look staged; it can still be picked. **Your styles** is next: Add your own style,
   and the ones saved for this brand (below). More styles and More product shots follow. At six the
   rest are off until one is removed. The left panel shows the product, with
   Change product, and the templates picked. A bar at the bottom says "6 of 6
   picked" and holds **Make 6 ads**.
3. **The set's page** opens on that click with one drifting frame per
   template. It is the campaign page (§1.5a) with the templates in place of
   the description, ads in the order picked, and **Other templates** in place
   of Add ads: it goes back to step 2 for the same product, for a new set.

- **There is no brief to confirm**: the templates are the brief. Nothing is
  written or drawn before Make ads.
- **Cards** show the template's name where campaign ads show their angle.
  Editing, the agent, approving and downloading are the same (§1.6, §1.7).
- Sets are listed here, not under Campaigns. Their ads are under Ads too.
- **Store photo** is the product's own photo with the words on top (§4.4). Its
  tile shows this product's photo.
- **Templates** (`src/lib/product-ads/templates.ts`). Shots: Store photo, Studio, Floating,
  In use, In its setting, Flat lay, What it's made of, On a model (clothes and
  shoes only). Styles: Cozy winter, On ice, Golden hour, Watercolour, In my
  bag, and the bold ones [#324]: Colour pop, Splash (food and beauty only),
  Liquid metal, Neon night, Paper craft, Clay world, On a podium, Larger than
  life, In bloom, Comic book. Thumbnails show one made-up product per kind of product (a tin, a pump
  bottle, an overshirt, a mug, a phone case), so they read as examples [#322].

- **Your own style** [#325]: a dialog with a picture (optional), what it
  should look like (up to 600 characters) and a name (up to 30). A picture is
  read into words, which fill the fields the user hasn't typed in. Only the
  words reach the writer and the image model, so nothing in the picture ends up
  in an ad. Saving picks the style; with six picked, it takes the last one's
  place and a toast says so. Up to 12 per brand, for any product. The tile
  shows the picture, else the newest ad made from it, else the words. Remove
  takes it out of the picker; its ads, and Retry, keep working.

| Case | Behaviour |
|---|---|
| We can't read the picture's style | "Describe it in your own words", with the picture kept |
| A picked style was removed in another tab | The set isn't made: "One of your styles is no longer there" |
| Fewer images left today than templates | The first ones picked are made, and a line says how many images are left, with Retry for the rest |
| Some ads couldn't be written | "We couldn't make the ads for Flat lay.", with Retry for those only |
| The server refuses the set | Back to the templates, still picked, with the reason |
| The product sold out or lost its photo | "We can't make ads for this product", with Pick another product |

### 1.6 Ad cards and deciding

Cards update live through Realtime on `ads` by brand (§3.4).

**Hovering an ad** with a mouse shows it opens: the card lifts 4 px, leans up
to 5° toward the pointer with a soft light under it, and an **Edit** pill
slides in at the top left ("Open" once it is approved or while it is being
redrawn). Pressing pushes it in slightly. Keyboard focus shows the pill
without the lean. Reduced motion keeps only the pill and the shadow; touch
has none of it, since a tap opens the ad.

**Deciding** [R8 D1, D3]:
- Each finished ad has ✓ **Approve** and ✕ **Reject**: always visible on
  touch, on hover and focus on desktop. Both can be undone from the toast.
- Under each ad, its selling angle in plain words: "Solves a problem", "Shows
  a feature", "In everyday use", "Proof", "As a gift", "On offer".
- Reject is allowed on a finished or failed ad that isn't approved and has no
  job running. Rejected ads are left out of counts and downloads.

| Card state (`ads.status`) | What it shows |
|---|---|
| `queued`, `generating`, `checking_text` | The brand's colours drifting (§1.1), with what is happening. The picture appears only once it has been checked |
| `ready` | The ad. A click opens the editor |
| `failed`, no picture yet | The reason in plain words, **Retry** and **Try a different picture** |
| `failed`, with a picture (a change failed) | The previous picture, "That change didn't work", **Retry** and **Dismiss** |
| Headline being rewritten (§2.5) | The ad, tagged "Updating text" |
| Approved | Tagged "Approved". Shows the finished file |

An ad with a warning (§4.4) shows a small mark that explains it on hover.

**Download approved** [R8 D7]: a zip with one folder per campaign
(`<campaign>/<product-handle>-<angle>-<n>.png`) and `ads.csv`, one row per ad:
file, campaign, product, product URL, angle, headline, button, offer text,
offer code, approved at.

### 1.7 Ad editor [R11 D4, D7]

Its own page beside the rail (full screen on a phone), opened from any ad (`?ad=<id>`). The ad is on the
left at full height; everything that changes it is on the right.
- **Top**: **Back to <campaign>**, **Download**, **Reject**, **Approve**. On an
  approved ad, **Edit again** replaces the last two; on a rejected one,
  **Restore**.
- **Headline** (max 40) and **Button** (max 20, 4 words) update the ad **on
  every keystroke**, with nothing redrawn. Saved 600 ms after the last
  change. Over the limit, or using a "Never say" term, the field says why and
  the change isn't saved.
- **Font**: a menu with the brand's font (the default) and 14 curated ones,
  each name in its own face. A pick shows on the ad at once and is saved; the
  menu stays open so several can be tried. It sets the headline, offer, price
  and button of this ad only (§4.4).
- **Show price**: a switch. The price is formatted in code from Shopify, and
  sits just above the button.
- **Change the picture** is the ad's agent (§2.2): its conversation, an input,
  and quick prompts ("Warmer light", "Cooler light", "Softer background", and
  one for the angle). Each finished change links to the version it made.
- **Use another photo**: the product's photos in the shared picker (large
  preview, uncropped tiles). Draws a new version from the same idea, with the
  scene rewritten to fit [#267]. On a Store photo ad the photo is used as it
  is, with nothing rewritten or drawn.
- **Versions**: v1…vN under the ad. **A version is a picture** [R11 D7]: going
  back to an older one keeps the current headline and button. Text edits make
  no version.
- **Hold to compare** shows the version before this one while pressed.
- **While a picture is drawing**, the brand's colours drift over the ad,
  with the same changing line as on the ad cards (§1.1, Motion) and "usually
  less than a minute" ("taking a little longer than usual" after 60 s). There
  is no clock [2026-12-26]. The picture controls wait. Headline and Button keep working and apply to
  the new picture. Approve and Reject wait. This starts on the click, before
  the server has rewritten the scene, and ends once the new picture has loaded.
  The next version shows as a waiting chip, and older versions can be looked at
  uncovered meanwhile.
- **Moving between ads** keeps the page still: the ad stays one size, and the
  one before it stays up until the new picture has loaded (1.2 s at most),
  then fades off it in 200 ms. The ads on either side are loaded ahead.
- **Keys**: A approves, X rejects, U undoes, ← → move through the ads of the
  grid it was opened from, Esc closes. Ignored while typing. Approving stays
  on the ad; rejecting returns to the grid.
- **Approve** renders the finished file (§4.4), stores it and locks the ad. If
  the render fails, the ad stays unapproved with "Couldn't save the image.
  Try again."

**Ads made before R11** have their text drawn into the picture. They keep
today's editor behaviour: Headline and Button have **Apply**, which redraws
the image and makes a version (§4.4).

### 1.8 Brand kit tab

The same cards as §1.4, edited the same way, with no bottom bar and no agent.
Each save applies to unapproved ads by §2.5. It also has:
- **Refresh from site**: re-runs the branding and inferring steps (not the
  catalog). Shows each change, old → new, to accept one by one. Fields the
  user edited are listed as kept. Nothing is saved until **Apply**. While it
  reads, a bar says what is happening and "Usually about a minute".
- **Never say** lists saved rules one by one, each with Remove.
- **Delete brand** (#184), last on the page: a confirm that says what goes
  with it ("This deletes 3 campaigns and 14 ads (2 approved) with their
  images. This can't be undone."). Deletes the `brands` row, everything under
  it and its files in `ad-images`, then goes Home. Refused while an ad is
  drawing.

### 1.9 Ads tab (`?view=ads`)

Every ad of the brand, newest first.
- **To review · Approved · Rejected**, each with its count. Opens on To
  review while it has any, else Approved.
- Menus for **Campaign**, **Product** and **Angle**, each hidden when it has
  only one choice.
- **Download approved** (off when there are none).
- Rejected ads have **Restore**.
- Empty: "Nothing to review.", "Nothing approved yet.", "Nothing rejected."

## 2. Pause points and the feedback loop

### 2.1 The two pauses [R11 D2]

| # | Where | Mechanism | Resumes when |
|---|---|---|---|
| 1 | After research | The brand screen (§1.4), shown while `kit_status = 'draft'`. The first campaigns are made meanwhile, but none can be approved, edited or added to until it's done | The user clicks Let's go |
| 2 | After the user's own prompt | The campaign brief (§1.5b), while `campaigns.status = 'review'`. No ad is written or drawn before it | The user clicks Make 4 ads |

A suggested campaign has no second pause: its ads already exist, and the user
decides on those instead. This replaces "nothing is generated until you
confirm" [D1.4].

Smaller pauses in the ad's chat: `proposeStandingNote` uses `toolApproval`,
and `askUser` (no `execute`) asks a question with 2-3 quick replies. Approvals
are signed with `experimental_toolApprovalSecret` [R4 §5].

### 2.2 Feedback routing (agent decides) [D1.5, R11 D4]

Feedback is typed into the ad's chat. Every turn gets the ad's current text,
scene, version and campaign in its instructions. The chat model routes it by
these rules, which are in its instructions with examples:

| Feedback | Route | Tool | Image model |
|---|---|---|---|
| New words for the headline or button, or "make it punchier" | **Set the text** | `setText` | None: no redraw |
| A local change to the picture: light, colour, "less busy", remove an object | **Edit** the current picture | `editAd` | The model that made the current version [D1.5]; the generate model on a Store photo |
| A different scene, pose or idea ("show it in use") | **New picture**: rewrite the scene and draw again | `regenerateAd` | Generate model |
| A rule: "never…", "always…", "for all ads…" | **Propose a rule** (and fix this ad too if asked) | `proposeStandingNote` | n/a |
| Unclear ("make it pop") | **Ask**, with 2-3 concrete options | `askUser` | n/a |
| About other ads | Says it can only change this ad here, and offers a rule if it is one | n/a | n/a |

Every piece of feedback is stored in `feedback` with the route taken. Typing in
the Headline or Button field doesn't involve the agent.

### 2.3 Rules (standing notes) [D1.5, R10 D6]

When feedback is general, the agent calls `proposeStandingNote`. Rules are
always for the whole brand.
- **Kind**: `avoid` is a word or claim, and is also added to the kit's
  `voice.avoid`. `rule` is about style or content, such as "no dark
  backgrounds".
- The card in the chat reads "Save this for every new ad? 'Never use a dark
  background'" with **Save** and **Just this ad**. The message it came from is
  stored in `feedback` with route `standing_note` (E9).

**How rules reach later ads**
- Every brief prompt lists the active rules, `voice.avoid` and the campaign's
  `rules` as hard rules.
- Code rejects a headline or button containing an avoid term
  (case-insensitive, whole word). The model gets one rewrite. If that fails
  too, that ad is dropped and written again with another angle.
- The picture prompt includes every active `rule` and the campaign's `rules`.
- Rules never change existing pictures. A new `avoid` term follows §2.5.
- They are listed on the "Never say" card (§1.4, §1.8).

### 2.4 Campaigns [R11 D1, D9]

A campaign is one idea: a title, a sentence, its products, an optional goal
and offer, and its ads. It starts in one of two ways:

| | Suggested | The user's own |
|---|---|---|
| Starts | On its own, when research finishes (§5.5) | From the prompt box: words, a product, or both |
| How many | 3 per brand, once | Any number |
| Brief to confirm | No | Yes (§1.5b) |
| Ads | 4 | 4 |

- **Status** (`campaign_status`): `writing` → `review` (own prompt only) →
  `live`. `failed` when the writing failed, with Retry. A brief the user
  cancels is deleted.
- **One product per ad.** With several products, the ads are shared out as
  evenly as possible, in the order picked.
- **Different angles**: the ads of a campaign each use a different selling
  angle. When there are more ads than allowed angles, angles repeat with a new
  scene. The user always gets the number they were promised.
- A campaign stuck in `writing` for over 330 s becomes `failed` (the sweep in
  §5.3).

### 2.5 When the brand changes [R11 D3, D8]

Applies to ads that aren't approved or rejected. Approved ads never change.

| Changed | What happens | Cost |
|---|---|---|
| Colours | The button colour changes on every ad at once | Free |
| What you do, audience, voice, a fact removed, words to avoid | Headlines and buttons are rewritten to match, tagged "Updating text", with one Undo for all of them. The pictures stay | One text call per campaign |
| Picture style | A note on Campaigns: "Your picture style changed." with **Redraw 12 ads, about $0.71** and **Keep them** | Only if the user agrees |
| Name, logo | Nothing: neither is on the ads | Free |

- **Text the user typed is never rewritten** (`ads.text_by_user`). If it now
  contains a word to avoid, the ad gets a warning instead.
- On the brand screen this runs once, on Let's go, for all edits together.
  In the Brand kit tab it runs on each save.
- Ads not yet written or drawn simply use the new brand.
- Rewriting uses mode `retext` (§4.3) and keeps each ad's angle and scene. If
  it fails, the old text stays and a line offers Retry.

## 3. Data model (Supabase)

### 3.1 Conventions

- Every table has `id uuid primary key default gen_random_uuid()`,
  `owner_id uuid not null default auth.uid() references auth.users on delete
  cascade`, and `created_at timestamptz not null default now()`. Mutable
  tables also have `updated_at`, kept current by a trigger.
- Enums are Postgres enums, listed in §3.3.
- Foreign keys cascade on delete from the brand downwards.
- Money is `numeric(10,2)` plus a `currency` text, both from Shopify
  `/meta.json`. Prices are never parsed from model output.

### 3.2 Tables

```
brands ─1:1─ brand_kits
  │
  ├─< products
  ├─< standing_notes (brand-wide)
  └─< campaigns ─< campaign_products >─ products
        └─< briefs ─< ads ─< ad_versions (parent_version_id → ad_versions)
                       ├─1:1─ chats (the ad's agent) ─< chat_messages
                       ├─< jobs
                       └─< feedback
```

**`brands`**: the store and its research status.

| Column | Type | Notes |
|---|---|---|
| `domain` | text | Normalized host, unique per owner |
| `store_url` | text | The https origin the store answered on, after redirects (path dropped) [E2, #29] |
| `platform` | text | `'shopify'` (only value in v1) |
| `currency` | text | From `/meta.json` |
| `research_status` | `brand_status` | |
| `research_step` | `research_step` | Drives the status line in §1.3 |
| `screenshot_url` | text null | Unused since R12. Dropped with the contract migration (§3.7) |
| `starter_claimed_at` | timestamptz null | Set when the first campaigns are claimed, so they are made once (§5.5) [R11 D2] |
| `research_error` | text null | Plain-language reason |
| `research_warnings` | text[] | E.g. "firecrawl_skipped" |
| `catalog_synced_at` | timestamptz null | Last full read of `products.json`: research, or the 24 h re-read when Campaigns opens (§1.4a) [R7 D6] |
| `research_claimed_at` | timestamptz null | Set when a research run is claimed (§5.4) [R10 D3] |

**`brand_kits`** (primary key `brand_id`): the kit, with provenance per field
[D1.4, R3 §3].

| Column | Type | Notes |
|---|---|---|
| `name` | text | |
| `logo` | jsonb | `{ url, width, height, source: 'og'\|'header'\|'upload', candidates: [{url,width,height,source}] }` |
| `colors` | jsonb | `{ primary, accent, background, text }`, hex. Firecrawl `branding` plus the logo's own colours. Shopify theme variables are not used [D1.4] |
| `fonts` | jsonb | `{ heading, body }` |
| `one_liner` | text | ≤ 120 chars |
| `proof_points` | jsonb | `[{ text, source_quote, source_url }]`, ≤ 5, concrete claims only |
| `audience` | jsonb | `{ summary, segments: text[] }` |
| `voice` | jsonb | `{ adjectives: text[3], sample_lines: text[], avoid: text[] }` |
| `imagery_style` | text | |
| `set_aside` | jsonb | `[{ text, reason }]`: time-limited promotions the research model left out |
| `provenance` | jsonb | `{ <field>: { source: 'scraped'\|'inferred'\|'user'\|'missing', url?, quote?, at } }`. `quote` (one-liner, audience): the site text research based the field on, checked to be in the merchant's text |
| `sources` | jsonb | Raw research inputs (meta description, Firecrawl `branding` and `json`), kept for debugging and re-inference. `suggested_products` (`[{ product_id, reason, title, description }]`) becomes the first three campaigns [R10 D9, R11 D10] |
| `research_model` | text | The model id that actually wrote the kit (primary or fallback) |
| `confirmed_at` | timestamptz null | Set by pause 1: the time of first approval |
| `kit_status` | `kit_status` | `draft` until the first Confirm, then `approved` for good. Decides whether the workspace shows the brand screen (§1.4) or the tabs [R7 D8, R10 D7] |
| `ad_font` | jsonb null | The text layer's font: `{ requested, family, weight, url, widths }` (§4.4). Looked up again when the heading font changes |
| `picture_style_changed_at` | timestamptz null | Set by a picture style change, cleared by redrawing or **Keep them** (§2.5) |
| `kit_updated_at` | timestamptz null | Set to `confirmed_at` on first approval and bumped by every save in the Brand kit tab (§1.8). Drives §2.5 |

Rule for any later re-scrape: a field whose provenance is `user` is never
overwritten [D1.4].

**`products`**: the Shopify catalog, all products, upserted on research.

| Column | Type | Notes |
|---|---|---|
| `brand_id` | uuid | |
| `shopify_id` | bigint | Unique per brand |
| `handle`, `title`, `product_type` | text | |
| `tags` | text[] | |
| `price`, `compare_at_price` | numeric(10,2) | Of the first available variant. `compare_at_price` is null unless it is above `price` |
| `available` | boolean | Any variant available |
| `images` | jsonb | `[{ url, width, height, alt, kind: 'packshot'\|'lifestyle', variant_ids }]`. GIFs dropped. `kind` is packshot if it is linked to a variant, else lifestyle [S1] |
| `page_copy` | jsonb null | `{ description, benefits: text[], image_alts: text[], source: 'firecrawl'\|'shopify', fetched_at }` from a Firecrawl scrape of the product page plus alt text from `/products/<handle>.js`, fetched once when the product is first used in a campaign. `source: 'shopify'` (Firecrawl failed, description from `body_html`) is retried the next time ads are written |
| `published_at` | timestamptz | From Shopify, used for "new" |

**`campaigns`** [R11 D1]

| Column | Type | Notes |
|---|---|---|
| `brand_id` | uuid | |
| `origin` | text | `'suggested'` \| `'prompt'` \| `'product'` (a product set, §1.5c) |
| `templates` | text[], default `{}` | The template ids of a product set, in the order picked [R13]. A built-in id or a `brand_styles` id |
| `status` | `campaign_status` | §2.4 |
| `title` | text | ≤ 60 chars |
| `description` | text | ≤ 300 chars |
| `prompt` | text null | The user's own words. Every later brief and scene for this campaign sees them |
| `goal` | text null | ≤ 120 chars |
| `offer` | jsonb null | `{ text, code?, ends_at? }`. The `offer` angle is allowed only when it has text [D1.7] |
| `rules` | text[] | Extra direction for this campaign only |
| `placement` | text, default `'website'` | `'website'` or `'instagram'` (§6.3). Always `website` until R11 D13 is lifted |
| `position` | smallint null | 1-3 for suggested ones, which keeps their order |
| `error` | text null | Plain-language reason, when `failed` |

**`brand_styles`** [#325]: `brand_id`, `name` (≤ 30), `description` (≤ 600,
what the models are told), `image_url` null (the reference picture, only a
thumbnail) and `removed_at` null (out of the picker, the row stays).

**`campaign_products`**: `campaign_id`, `product_id` (unique together) and
`position`, the order they were picked.

**`briefs`**: the plan behind one ad. Not shown as a screen; ad versions keep a
snapshot.

| Column | Type | Notes |
|---|---|---|
| `brand_id`, `campaign_id`, `product_id` | uuid | |
| `angle` | `ad_angle` | |
| `headline` | text | ≤ 40 chars. As first written; the live text is on `ads` |
| `cta` | text | ≤ 20 chars, ≤ 4 words. Same |
| `show_price` | boolean | The price text itself is formatted in code |
| `scene` | text | ≤ 700 chars |
| `reference_image_url` | text | The packshot chosen in code, or a Store photo ad's chosen photo (§4.4) |
| `template` | text null | The template a product ad was made from [R13]. `store-photo` also marks a campaign's Store photo ad |
| `set_no` | int | Per campaign: 1 for its first ads, one more for each Add ads |
| `model` | text | The model id that wrote it |

**`ads`**: one card in the library. Holds the live state that the UI subscribes
to.

| Column | Type | Notes |
|---|---|---|
| `brand_id`, `campaign_id`, `brief_id`, `product_id` | uuid | |
| `layered` | boolean | True for R11 ads: the text sits on top of the picture. False for older ads, whose text is drawn in (§4.4) |
| `headline`, `cta` | text | The live text, saved as the user types [R11 D7] |
| `show_price` | boolean | |
| `text_tone` | text | `'dark'` \| `'light'`: chosen by code from the picture (§4.4) |
| `text_font` | text null | The id of a curated font the user picked (§4.4). Null: the brand's font |
| `text_updating_at` | timestamptz null | Set while a brand edit rewrites the words. Approve waits for it |
| `text_before` | jsonb null | `{ headline, cta }` before that rewrite, for Undo. Cleared by the user's own edit |
| `text_by_user` | boolean, default false | True once the user or their agent changes the text. Never rewritten automatically [R11 D8] |
| `final_path`, `final_url` | text null | The finished 1080×1920 PNG, with the text in it. Rendered on Approve or Download, cleared by any change to an unapproved ad |
| `status` | `ad_status` | The state of the latest job |
| `status_changed_at` | timestamptz | When that started. After 60 s the editor says a picture is running late |
| `current_version_id` | uuid null | FK → `ad_versions` |
| `approved_version_id` | uuid null | Set means approved and locked [D2.3] |
| `approved_at` | timestamptz null | |
| `rejected_at` | timestamptz null | Set by Reject, cleared by Restore. Never set together with `approved_version_id` [R8 D1] |
| `warning` | text null | The picture missed its check twice (§4.4) |
| `error` | text null | Plain-language reason of the last failure |

**`ad_versions`**: one row per picture that ever became visible. Append-only
[D1.5]. Text edits don't add a row [R11 D7].

| Column | Type | Notes |
|---|---|---|
| `ad_id` | uuid | |
| `version_no` | int | 1, 2, 3… per ad |
| `parent_version_id` | uuid null | The version edited or replaced |
| `kind` | `version_kind` | `generate` \| `edit` \| `regenerate` |
| `model` | text | The image model that made it. Edits read this [D1.5] |
| `prompt` | text | Exactly what was sent |
| `brief_snapshot` | jsonb | The brief at the time |
| `feedback_id` | uuid null | FK → `feedback` |
| `instruction` | text null | The edit instruction |
| `image_path` | text | `{owner_id}/{ad_id}/{version_id}.png` in `ad-images`. On a layered ad this is the picture with no text |
| `image_url` | text | Public URL |
| `width`, `height` | int | As returned by the model |
| `ocr` | jsonb | Layered ads: `{ extra_text[], product_box, pasted_band, contrast, attempts }`. Older ads: `{ headline: {text, exact, box}, cta: {…}, in_safe_band, attempts }` |
| `cost_usd` | numeric(10,4) | From Gateway generation info |
| `latency_ms` | int | |

**`feedback`**: everything the user said about an ad, and how it was routed.

| Column | Type | Notes |
|---|---|---|
| `brand_id` | uuid | |
| `ad_id` | uuid null | Null only on old run feedback |
| `text` | text | |
| `route` | `feedback_route` | |
| `source` | text | `'chat'` \| `'field'` (older ads' Apply) |

**`standing_notes`**

| Column | Type | Notes |
|---|---|---|
| `brand_id` | uuid | Always brand-wide [R10 D6] |
| `kind` | `note_kind` | `avoid` \| `rule` |
| `text` | text | |
| `status` | `note_status` | `active` \| `archived` |
| `feedback_id` | uuid null | Where it came from |

`avoid` notes are also copied into `brand_kits.voice.avoid`. The note row is the record of
where the rule came from.

**`jobs`**: one row per background run on an ad (§5).

| Column | Type | Notes |
|---|---|---|
| `ad_id` | uuid | |
| `kind` | `job_kind` | `generate` \| `edit` \| `regenerate` |
| `status` | `job_status` | |
| `input` | jsonb | `{ instruction?, brief_snapshot, source_version_id?, feedback_id? }`. An edit's `brief_snapshot` is the current version's with the change applied [E7, decisions.md] |
| `attempts` | jsonb | Log: `[{ phase, model, ms, ok, error? }]` |
| `started_at`, `heartbeat_at`, `finished_at` | timestamptz | |
| `error` | text null | |
| `result_version_id` | uuid null | |

**`chats`** [R11 D1]: `brand_id` and `ad_id` (unique, not null): one per ad.
**`chat_messages`** has
`chat_id`, `message_id` (text, from `createIdGenerator`), `role`, `parts`
(**`json`, not `jsonb`**, to keep key order for prompt caching [R4 §5]) and
`metadata` (json).

**`ai_calls`** [#194]: one row per model call, for cost, cache and
prompt-version reports (#82) and evals. Written by the server with the
secret key, after the call, never on the user's path: a failed write is
logged and dropped. Every call site writes: research (both attempts), the
campaign brief, ad writing and its one rewrite, rewrites (regenerate, photo,
retext), the picture check, every image generate and edit attempt, and every
step of an ad chat turn. Firecrawl's own extraction model is not ours
and isn't recorded.

| Column | Type | Notes |
|---|---|---|
| `skill` | text | `research` \| `campaign_brief` \| `retext` \| `briefs` \| `brief_rewrite` \| `ocr` \| `photo_pick` \| `image_generate` \| `image_edit` \| `ad_agent` (and `run_agent` on old rows) |
| `prompt_version` | text | `PROMPT_VERSIONS[skill]` (`src/lib/ai/prompt-versions.ts`), e.g. `briefs@1`. Bumped in the PR that changes what that model is told |
| `model_requested` | text | The role's model (§6.1) |
| `model` | text | The model that answered or failed. Differs from `model_requested` on a fallback attempt |
| `provider`, `generation_id` | text null | From `providerMetadata.gateway` when reported |
| `step` | int null | Session turns: step number within the turn |
| `brand_id`, `campaign_id`, `ad_id`, `job_id`, `chat_id` | uuid null | Trace ids; `on delete set null` so deleting a campaign keeps what it cost |
| `input_tokens`, `output_tokens` | int null | |
| `cached_input_tokens`, `cache_write_tokens` | int null | Prompt-cache reads and writes (`usage.inputTokenDetails`) |
| `cost_usd` | numeric(12,6) null | Gateway cost when reported |
| `ms` | int | Model call time. Session steps: the step's response time, without tool execution |
| `ok`, `error` | bool, text null | One row per failed attempt too |

**Braintrust traces**: where `BRAINTRUST_API_KEY` is set, the same calls are
also traced to the Braintrust project `ploy-ads-manager`, with what
`ai_calls` leaves out: prompts, replies and tool calls. Text only: image
bytes are removed before sending. `ai_calls` stays the record for cost and
reports; a Braintrust failure never affects a call.

### 3.3 Enums

| Enum | Values |
|---|---|
| `campaign_status` | `writing`, `review`, `live`, `failed` [R11 D1, §2.4] |
| `brand_status` | `researching`, `needs_confirmation`, `ready`, `research_failed` (where research is; kit approval is `kit_status`) |
| `kit_status` | `draft`, `approved` [R7 D8] |
| `research_step` | `detect`, `catalog`, `branding`, `inferring`, `suggesting`, `done` |
| `ad_angle` | `offer`, `problem-solution`, `social-proof`, `lifestyle`, `gift`, `feature` |
| `ad_status` | `queued`, `generating`, `checking_text`, `ready`, `failed` |
| `version_kind` | `generate`, `edit`, `regenerate` |
| `job_kind` | `generate`, `edit`, `regenerate` |
| `job_status` | `queued`, `running`, `succeeded`, `failed` |
| `feedback_route` | `text`, `edit`, `regenerate`, `standing_note`, `clarify` |
| `note_kind` | `avoid`, `rule` |
| `note_status` | `active`, `archived` |

**Ad status transitions**
- `queued → generating → checking_text → ready`
- Any running state → `failed`
- `ready` or `failed` → `generating` (when an edit, regenerate or retry starts)

Approval is not a status. It is `approved_version_id`, so an approved ad still
has a normal job status. Rejection is the same: `rejected_at` [R8 D1].

**Review state** (derived, for the UI) [R8 D1, D2]: approved
(`approved_version_id` set), rejected (`rejected_at` set), otherwise to
review.

**Kit and campaign transitions** [R7 D8, R11 D1]
- Kit: `draft → approved` on the first Let's go. Later saves keep
  `approved` and bump `kit_updated_at`. It never returns to `draft`.
- Campaign: suggested, `writing → live`. Own prompt, `writing → review →
  writing → live`. Either can go `writing → failed → writing` with Retry.

### 3.4 Realtime

These tables are in the `supabase_realtime` publication. The browser
subscribes to `postgres_changes` with a row filter. Realtime respects RLS, so
each visitor only receives their own rows.

| Table | Filter | Events | Columns the UI reacts to |
|---|---|---|---|
| `ads` | `brand_id=eq.{id}` [R10 D10] | INSERT, UPDATE | `status`, `status_changed_at`, `current_version_id`, `approved_version_id`, `rejected_at`, `headline`, `cta`, `text_tone`, `warning`, `error` |
| `campaigns` | `brand_id=eq.{id}` | INSERT, UPDATE | `status`, `title`, `description` (Campaigns, the brief dialog, the brand screen's bottom bar) |
| `brands` | `id=eq.{id}` | UPDATE | `research_status`, `research_step`, `research_warnings` |

`ad_versions` is not subscribed: when an ad's `current_version_id` changes,
the client refetches that ad [R10 D10]. A text change saved in this tab is
ignored when it comes back, so it never overwrites what the user is typing.

Everything else (kit, rules) is read on navigation and after the
user's own server actions. It doesn't change behind the user's back.

### 3.5 Auth and RLS [D2.4]

- **Shared demo workspace, for now** [2026-12-06, #133]. When
  `DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` are set (server-only env vars),
  `proxy.ts` signs every visitor in as that one user with
  `signInWithPassword`, unless their session already has that email.
  `/api/jobs` is skipped.
  - Everyone sees and changes the same brands, products and ads. RLS below is
    unchanged; every row is the demo user's.
  - Anonymous sign-in and Save your work below are off while it is set, but
    kept: unset both vars to bring them back.
  - Existing data moved over with `scripts/claim-demo-workspace.mjs`.
  - The daily image cap (§6.4) is shared by every visitor.
- **Anonymous sign-in.** On the first visit with no session, the app calls
  `supabase.auth.signInAnonymously()`. Anonymous users get the
  `authenticated` role.
  - Needs: anonymous sign-ins switched on in the Supabase project, and a
    `proxy.ts` that refreshes the session cookie. That proxy was deferred in
    #5 until auth existed.
  - Supabase's built-in rate limit on anonymous sign-ins (per IP) stays on.
- **RLS on every table.** For the `authenticated` role, one policy for each of
  select, insert, update and delete: `owner_id = auth.uid()`. `anon` gets no
  policies.
- **`ai_calls` is the exception**: `authenticated` may only select its own
  rows. Rows are inserted by the server's secret-key client, so a browser
  can't forge or erase telemetry.
- **Server writes**:
  - Server actions and the chat route use `server.ts` (the user's session), so
    RLS applies.
  - Background jobs have no user session. They use `admin.ts` (secret key),
    load the job row first, and act only on rows with that job's `owner_id`.
- **Storage**: `ad-images` stays public-read with server-only writes [#5].
  Paths start with `owner_id`. Uploaded logos go to
  `{owner_id}/brands/{brand_id}/logo.{ext}`.
- **Save your work** [R7 D10, revised 2026-12-06]: a new browser used to
  mean a new anonymous user, so research and the brand check ran again.
  Saving an email and password keeps the workspace across browsers. No email
  is sent in this version.
  - **Save**: the anonymous user enters an email and a password, and the app
    calls `supabase.auth.updateUser({ email, password })`. With "Confirm
    email" off in Supabase Auth, the user is permanent at once.
    - The `auth.uid()` doesn't change, so every row, RLS policy and Storage
      path keeps working with no data migration.
    - An email that already has a workspace is told to use Sign in.
  - **Sign in elsewhere**: "Already saved your work? Sign in" calls
    `signInWithPassword({ email, password })`.
    - If the current browser's anonymous user owns any brand, a dialog warns
      first: "This browser's brands (Loopy) will be left behind." Their data
      isn't merged.
    - A wrong password and an unknown email get the same message, so the form
      doesn't reveal which emails exist.
  - **Sign out**: only for saved users. It clears the session and starts a
    fresh anonymous workspace.
  - Needs: "Confirm email" off in Supabase Auth (Email provider). No SMTP.
  - **Known limits, accepted for the demo**: the email isn't verified, and
    there's no password reset (both need email). Adding SMTP later and
    turning confirmation on changes no data. `/auth/confirm` (token hash or
    PKCE code) is already in place for that.
- **Accepted risk**: an anonymous user who never links an email still loses
  the workspace when cookies are cleared.

### 3.6 R10 migration: expand, then contract [R10 D11]

**Done.** Kept as the record; §3.7 undoes part of it.

Card PRs target `r10/brand-product-ad`. There is one hosted database, so the
prod app (campaigns) and R10 previews share it until the merge.

**Expand** (first migration, additive only; the prod app keeps working):
- `run_status` enum; `ad_artifacts`, `ad_runs` with RLS, `updated_at`
  triggers and indexes (`ad_runs (brand_id, product_id, created_at)`,
  `ads (brand_id, created_at)`).
- `briefs.brand_id`, `briefs.run_id`, `ads.brand_id`, `ads.run_id`,
  `feedback.brand_id`: nullable, indexed. `campaign_id` on `briefs`, `ads`
  and `feedback` becomes nullable.
- `chats`: drop the unique on `brand_id`; add `run_id` (unique, FK on delete
  cascade) and `ad_id` (unique, FK on delete cascade), with
  `check (num_nonnulls(run_id, ad_id) <= 1)`. Legacy brand chats have
  neither; a partial unique index keeps one legacy chat per brand until the
  contract step deletes them (R10-1 as built).
- `brands.research_claimed_at timestamptz null` (§5.4).
- `ad_runs` joins the `supabase_realtime` publication.
- `r10_backfill()` (SQL, idempotent): for each (campaign, product) with
  briefs and no run yet, insert an `ad_runs` row (status `generated` if it
  has ads, else `review`) copying the campaign's goal, preset, offer and
  ideas count, with the texts of its active campaign-scoped notes as `rules`;
  then fill `brand_id`/`run_id` on its briefs and ads and `brand_id` on
  feedback. It is called once by the migration.

**Contract** (`20261207173520_r10_contract.sql`, applied after
`r10/brand-product-ad` merges to `main` and that code is deployed, so nothing
live still reads what it drops):
- Call `r10_backfill()` again for rows prod made meanwhile.
- Archive campaign-scoped notes, then drop `standing_notes.campaign_id`.
- `brand_id`/`run_id` become `not null`. Delete legacy brand chats, then
  `check (num_nonnulls(run_id, ad_id) = 1)`.
- Drop `campaign_id` from `briefs`, `ads` and `feedback`, then
  `campaign_products` and `campaigns`, and `r10_backfill()`.
- Regenerate `database.types.ts`.

### 3.7 R11 migration: expand, then contract

Same approach and the same reason: one hosted database serves production and
every preview. R11 was built on one branch and merged as one PR (#295).

**Expand** (additive only; the live R10 app keeps working):
- `campaign_status`; `campaigns` and `campaign_products` with RLS, triggers,
  indexes and Realtime.
- `briefs.campaign_id`, `ads.campaign_id`, `ai_calls.campaign_id`: nullable,
  indexed. `run_id` on `briefs` and `ads` becomes nullable.
- The new `ads` columns (§3.2), with `layered` false for every existing ad and
  `headline`, `cta` and `show_price` copied from its current version's
  snapshot. The new `brands` columns. `text` in `feedback_route`.
- `r11_backfill()` (SQL, idempotent): each `ad_runs` row with ads becomes a
  `live` campaign with the same id, so `?run=` links still resolve. Its title
  is the artifact's name, else the product's title. Goal, offer, rules,
  direction (as `prompt`) and placement are copied. Runs that never made an
  ad are not carried over.

**Backfill again** (`20261225010000_r11_backfill_again.sql`, right after the
deploy; deletes nothing): runs `r11_backfill()` once more and refreshes the
words of older ads, for what the R10 app wrote after expand.

**Contract** (after R11 is live and checked, and **only when the owner says
so, because it deletes data**):
- Make `campaign_id` `not null`.
- Drop `ad_runs`, `ad_artifacts`, run chats, `briefs.run_id`, `ads.run_id`,
  `briefs.status` and `brand_kits.default_cta`. Saved artifacts and unfinished
  drafts are lost here.
- Regenerate `database.types.ts`.

### 3.8 R13 migration
`20261225120000_r13_product_ads.sql`, additive: `campaigns.origin` allows
`'product'`, plus `campaigns.templates` and `briefs.template`.

## 4. Agent and tools

### 4.1 The chat route [R11 D1]

There is one kind of chat: the ad's. It is created on the ad's first message:
the editor posts `{ adId, message }`, and the route finds the ad's chat or
creates it (`chats.ad_id` is unique), then runs the turn as for
`{ chatId, message }`.

`POST /api/chat` (route handler, `maxDuration = 300`):
- Loads the chat (RLS: only the visitor's) and its ad, with the current text,
  scene, version list, review state and campaign.
- Runs `streamText` with the **chat model** and the tools in §4.2, stopping
  after 12 steps. `instructions` holds the routing table in §2.2, the brand
  summary, the active rules, and the ad and its campaign.
- Tool arguments never carry an ad id: the route binds the tools to the
  chat's ad, so a chat can't touch another one.
- **Status-gated tools** [#193]: every tool until `editAd` or `regenerateAd`
  starts a job in this turn, then neither (one picture change per turn).
  `setText` stays available. A locked ad gets the tool's own refusal ("Click
  Edit again to make changes"). Force the next step where it is fixed, but
  don't hide a tool whose own refusal explains the state.
- Falls back once to `MODELS.textFallback` through the Gateway's `models`
  option when the chat model fails before answering [#191].
- `repairToolCall`: an `askUser` with more than 3 options keeps the first
  three [#203].
- In production the turn fails closed (500) when `AI_APPROVAL_SECRET` is
  missing, before anything is saved [#88]; local dev only warns.
- Saves `UIMessage[]` to `chat_messages` in `onEnd`, and calls
  `result.consumeStream()` and drains a teed copy in `after()`, so the turn
  finishes and saves even if the tab closes [R4 §5].
- Anthropic prompt caching is set explicitly on the instructions block
  [D1.8]. Resumable streams (Redis) are out of scope.

### 4.2 Tools and actions

**Text fallback** means: on a Gateway 429, a 5xx or a timeout, the same call
is made once with the role's fallback model (§6.1) [D1.8].

**The ad's agent**

| Tool | Input | Output | Model | Pause | Failure behaviour |
|---|---|---|---|---|---|
| `setText` | `{ headline?, cta? }` | `{ headline, cta }` | none | none | Sets the live text and `text_by_user`. Over a limit or using an avoid term: refused with the reason, and the agent tries again. On an older ad (`layered` false) it starts an edit job instead |
| `editAd` | `{ instruction, feedbackText }` | `{ jobId }` | The image model that made the current version | none | Refused if the ad is approved or a job is running. On a layered ad an instruction about the words is refused, pointing to `setText`. Job failures as in §4.4 |
| `regenerateAd` | `{ feedbackText }` | `{ jobId, scene }` | `briefs` rewrites the scene (+ text fallback), then the generate model | none | The text stays. If the rewrite fails, the agent says so and the ad is unchanged |
| `proposeStandingNote` | `{ text, kind }` | `{ ok, noteId }` | none | `toolApproval` | An `avoid` text over 4 words or with sentence punctuation fails the schema, with an error steering to a bare term or `kind: "rule"` |
| `askUser` | `{ question, options[] }` (2-3 options) | Client output: `{ answer }` | none | Pause (no `execute`) | n/a |

**Campaign work, without a chat.** Writing takes seconds and the result is
saved. By the rule in decisions.md (2026-12-24, #292) only the brief, which the
user waits for, is a route; the rest are server actions that claim the work
and do it in `after()`:

| Call | What it does |
|---|---|
| `POST /api/campaigns/brief` | `{ brandId, prompt, productIds, offer? }`. Inserts the campaign (`writing`), writes the brief with the `campaignBrief` model, picks products if none were given, sets `review` and returns it |
| `confirmCampaign` (action) | The edited brief. Checks the kit is approved, the products are the brand's and the daily limit (§6.4), sets `writing`, answers at once, then writes and starts the ads in `after()` |
| `addAds` (action) | `{ note? }`. Same path, 2 ads |
| `getIdeas`, `retryCampaign` (actions) | Try again for the suggested campaigns (§5.5), or for one campaign |
| `retryRetext` (action) | Rewrites headlines again after a failed rewrite (§2.5). The first rewrite follows the brand save itself |

A confirm or Add ads repeated within 10 s returns the first one's result, so a
double click never makes two sets.

Direct server actions, no agent: Let's go, card saves, setting an ad's text,
show price, approve, edit again, reject, restore, use another photo, go to a
version, retry a failed ad, redraw after a picture style change, edit a
campaign's title or description, delete a campaign, remove a rule, downloads.
Approving is a human act, so the agent can't do it [D2.3]. The agent never
edits the kit [R7 D9].

Removed [R11 D1]: the run session, `startRun`, `writeBriefs`, `reviseBriefs`,
`generateAds` and `saveArtifact`.

### 4.3 Research and brief details

**Research steps** (`runResearch`, started by server actions, §5.4)
1. `detectStore(url)`: `/meta.json`, then `/products.json?limit=1` [D1.3].
2. `fetchCatalog`: `/products.json` paginated, 250 per page. Upsert into
   `products`.
3. In parallel, each with a 30 s timeout:
   - Firecrawl `scrape` of the homepage with `branding`, `json` (schema: voice,
     value prop, audience, proof points) and `images`
   - The logo candidates: the header image and og:image, header first
     unless its file name is seasonal; blank images dropped [#223]
4. The research model writes the inferred kit fields as structured output.
   - Inputs: Firecrawl's output, the `/meta.json` description, and a compact
     list of up to 60 candidate products (available, with a packshot).
     Candidates are ranked in code: bestseller or new tags, then on sale, then
     newest.
   - The prompt tells it to set time-limited promotions, discounts and
     seasonal campaigns aside, into `set_aside` [D1.8].
   - SOURCES and PRODUCTS are fenced as untrusted website data; the model
     is told to ignore instructions in them and to keep site furniture
     (nav, buttons, cart, checkout, shipping thresholds, sign-up,
     cookie/legal text) out of proof points and sample lines [#223].
   - Every proof point and voice sample line must quote its source (S3
     method). Code drops any that don't match the source text as whole
     words, or that are shorter than 3 words and 16 characters [#223].
   - The one-liner and audience each come with a source quote, checked the
     same way. An unmatched quote drops the citation, not the field. A quote
     found in the homepage's visible text is preferred over the store
     description; the homepage's title and meta description count as
     description, since no page shows them.
   - The same call picks the 3 first campaigns: a product each, a reason, a
     title and one sentence. The three must be different ideas for different
     products. Saved to `brand_kits.sources.suggested_products` [R10 D9,
     R11 D10].
   - It no longer writes a default CTA [R11 D5].
5. Save the kit with provenance, set `research_status = needs_confirmation`,
   then make the first campaigns (§5.5).

`detectStore` and `fetchCatalog` live behind one interface, so a
Firecrawl-only path can be added later (#24) [D1.3].

**The campaign brief** (own prompt only): one short structured call. In: the
prompt, the brand, the picked products, else up to 150 of the store's, and the
offer if given. Out: `title`, `description`, `goal`, up to 4 product ids when
none were picked, an `offer` the user typed, and a `note` to the user. The
prompt is fenced as the user's direction. [#311]
- **Products to pick from** (`findProducts`, `src/lib/campaigns/idea.ts`): any
  available product with a photo. Those whose title, type or tags match the
  idea's words come first, a rare word counting for more; then bestsellers and
  new ones, sale items and the newest. Replacement parts and the like are left
  out unless the idea names them. Up to 5 matching products that are sold out
  or have no photo are named with the reason, so the note can say so.
- **A typed offer** (`typedOffer`) is kept only if every number in it is in the
  prompt, and its code only if it is there letter for letter. A date in the
  past is dropped.

**Ad writing** (one call per campaign and product; calls for several products
run in parallel)
- Before writing, the product page is scraped once with Firecrawl into
  `products.page_copy`, and `/products/<handle>.js` adds image alt text
  [D1.3]. If Firecrawl fails, the model gets the Shopify title, tags and
  `body_html` instead, and is told the copy is thin.
- The brief's reference photo (the variant packshot, or the photo the user
  picked)
  is chosen before writing and sent to the model as an image with the text
  [#255], on the fallback too. Every scene must match it: the same people
  (number, gender, apparent age, skin tone), product variant, colour and
  worn or held state; only the setting, light and action change. A packshot
  may get a person added who doesn't contradict the product. With no photo,
  or one that can't be fetched or is refused, the call runs text-only.
  Rewrites send the brief's own `reference_image_url`.
- Schema: an array of exactly `count` briefs (`min`/`max` in the schema, not
  only in the prompt [S3]). Each brief has `angle`, `headline`, `cta`,
  `show_price` and `scene`.
- The call isn't streamed: the checks compare the ads of a set with each other,
  so they need all of it. A product's ads start as soon as its call passes.
- Every ad gets its own CTA. CTAs differ within a campaign.
- Checks in code (any miss gets the one rewrite):
  - all angles distinct, until the allowed ones run out (§2.4)
  - `offer` allowed only if the campaign has offer text
  - `social-proof` allowed only if the kit has proof points
  - length limits
  - no avoid terms
  - scenes not too similar (R9-5)
  - copy lint in the headline and CTA [#226]: no currency amount, price,
    discount percentage or promo code (the price line and offer are drawn
    by code); no stock hype ("game-changer", "revolutionary"…); no brand
    sample line copied word for word; a CTA with at least one word
- The `scene` is a four-part art direction [#226]: shot framing, lighting,
  a brand-anchored surface and palette, and natural calm space where the text
  goes (§4.4). Each brief in a set uses its own
  shot type and lighting mood, and its scene acts out its headline.

**Product sets** (`draftTemplateBriefs`, §1.5c) [R13]: one call writes one
brief per template, in order. The template says what the picture shows; the
model adapts it to the product and writes the words.
- The same checks, except that an angle may repeat: six templates and at most
  five angles, so each is used at most `ceil(count / angles)` times.
- Headlines in a set can't repeat, nor use the same number twice. The product's
  headlines from earlier sets are named, to be avoided.
- A brief that still breaks a rule is written once more on its own. If it
  misses again, the set goes on without it.

**Rewrites** (`rewriteBrief`, one ad) take a mode:
- `regenerate` (the agent's `regenerateAd`): a new scene for the same message.
  The text stays.
- `photo` (Use another photo, #267): only the scene, rewritten to fit the new
  photo (its people and variant), which the model sees.
- `retext` (§2.5): only the headline and CTA, for all of a campaign's ads in
  one call. Angles and scenes are copied in code whatever the model returns.
Every mode gets the campaign's `prompt` and the scenes of its other ads. A new
scene must not be too similar to theirs. A miss gets one rewrite.

- `price_text` is formatted by code, never by the model: "$27.99 (was
  $39.99)" when on sale, otherwise "$42.99" [S3].

### 4.4 Pictures, the text layer and failure policy

**Before building this: a picture test** [R11 D14]. The layer only works if the
picture leaves natural room for a headline. In S2, Sunburst often painted a
flat band there; Nano Banana did better. Compare both on three stores (Loopy
and two others), 12 pictures each, with the prompt below. A picture passes
when the product is right, nothing is under the headline, there is no pasted
band and no stray text. The owner picks the model from the results. If neither
passes at least 10 of 12, stop and bring it back to the owner.

**The picture**
- Made from the brief's reference photo, fetched from the Shopify CDN with
  `&width=2048`. GIFs are excluded [S1]. One reference photo [S2].
- The prompt holds the scene, the kit's `imagery_style`, colours and voice
  words, the active `rule` notes, the campaign's rules, and studio art
  direction with product fidelity (exact shape, colours, print and details,
  unobstructed) [#231].
- **Room for the text, asked for as a photo and not as a layout**: the product
  sits between 38% and 80% of the height; above it the scene's own background
  (a wall, the sky, an out-of-focus room) carries on to the top edge as one
  continuous photo. No band, panel, gradient or change of background.
- **No text at all**, except what is printed on the product.
- **A template can replace two parts of the prompt** [R13]: its `look` stands
  in for the brand's picture style (studio light, watercolour), and its
  `framing` for the camera line (from above for Flat lay). Once the user has
  asked the agent for a different picture, the scene decides the camera and
  only the look stays. A template with its own look is left out when a new
  picture style offers a redraw (§2.5).
- Call settings come from `IMAGE_MODELS` in §6.2. Each call has a 120 s abort
  timeout and SDK `maxRetries: 2`. `warnings` go into `jobs.attempts`.

**The Store photo ad** (one per campaign, and a product-ad template): the
store's own photo, never redrawn. No image model runs.
- **Which photo** (`choose-photo.ts`): every product an ad can be made from has
  a photo, but not every photo works as a whole ad. The `ocr` model looks once
  at up to 12 photos on a numbered sheet, starting at the main one, and says
  what each shows, whether text is laid over it, whether the product is cut off
  and whether it is the right version. `sharp` says whether the backdrop is
  plain. Code ranks them (`store-photo-rank.ts`), and a photo already on an ad
  of this product goes down the list. If the model fails, plain backdrops and
  the store's order decide.
- **A plain backdrop is carried on** to fill 9:16 (`src/lib/ads/store-photo.ts`),
  with the product placed between the headline's last line (or the offer) and
  the price. **Any other photo is cropped** to fill the frame.
- **The words** come from the same writer call as the campaign's other ads. It
  is told that this ad's picture is a plain photo of the product.
- **Checks**: contrast only, since code placed the product. A cropped photo gets
  the full picture check. A miss shows its warning; there is no second try.
- **Changing it**: another photo is laid out the same way. The agent's edits and
  new pictures use the generate model, and the agent says the result is AI-made.
- `ad_versions.model` is `store-photo`. It counts as one image against the daily
  limit, like any other job.
- **+ Add ads** makes one only for a campaign that has none.

**Edits**: the current picture plus "Change only X. Keep the exact product,
composition and light the instruction doesn't mention. Add no text."

**The picture check** (after every generate and edit; the ad's status is
`checking_text`)
- The `ocr` model returns, as structured output: any text that isn't on the
  product, the product's box, and whether a flat or pasted band is visible.
- Code (`sharp`, already used for logos and OCR) measures the headline and
  button areas and picks `text_tone`: dark or light, whichever reads better.
  With the layer's soft shade over the top half, contrast must reach 4.5:1.
- **A miss**: stray text, the product under the headline, a pasted band, or
  contrast below 4.5:1 with both tones. Try **once more** with the problem
  named. If it misses again, keep the better one, in the order: no stray text
  > product clear of the headline > contrast > no band. The ad is `ready` with
  a `warning` that says what's wrong and offers **Try a different picture**.
- If the check itself fails, try its fallback, then mark the ad `ready` with
  "Picture not checked".

**The text layer** [R11 D4]: one layout, in code
(`src/lib/ads/text-layer.ts`), used by both the browser and the finished file.

| Part | Website layout, as a share of the picture |
|---|---|
| Shade | The tone's opposite, 70% at the top fading to nothing at 50% of the height |
| Headline | Centred, top at 9% of the height, 7% side margins, up to 4 lines, weight 800, 11.2% of the width. Shrinks in steps to 8% if it would need a fifth line |
| Offer | On every ad of a campaign that has one, under the headline: the offer (max 60 characters, up to 2 lines), then the code and end date smaller, in a white box. The headline keeps to 3 lines to leave it room [#311] |
| Price | One line, just above the button, only with Show price. "$27.99 (was $39.99)" |
| Button | A pill in the brand's primary colour, centred, bottom edge at 93%. Black or white text, whichever contrasts more |

- **Line breaks are worked out once, in code**, and given to both renderers, so
  the finished file breaks where the screen does.
- **Font**: the brand's heading font when it's on Google Fonts (a name with its
  spaces dropped, like "Exo2", is also tried as "Exo 2"), fetched once
  per brand as a TTF at weight 800 (or the nearest) and stored in `ad-images`.
  Otherwise the closest family Google Fonts has, named by the briefs model
  from the font's name and whether the site's CSS calls it a serif [#333].
  If that fails, Playfair Display for a serif and Archivo for the rest. The
  brand's own web font files come with the polish.
  The Fonts card says when ads use a stand-in. The finished file always uses
  the stored font, so it matches the screen.
- **A curated font** picked in the editor (§1.7) replaces it on that ad. The 14
  files and their letter widths ship with the app (`public/ad-fonts/`,
  `src/lib/ads/curated-fonts.ts`), so a pick needs no wait. A new heading font
  in the kit doesn't change an ad with its own pick.
- **On screen** the text is HTML over the picture, sized to its container.
- **The finished file** is made when the user approves or downloads: `next/og`
  draws the text layer on a transparent canvas, and `sharp` puts it on the
  picture and saves a 1080×1920 PNG. The assignment asks for the headline and
  button "rendered inside the image", and this is the file that is approved,
  stored and downloaded. A test compares it with a screenshot of the editor.

**Ads made before R11** (`layered` false) keep the old path for edits only: the
image model redraws the headline or button, and the old OCR check confirms the
words, the price and the safe band (`src/lib/jobs/ocr-compare.ts`,
`image_edit@4`; rules in this section at commit `40c4217`). **Use another
photo** and a new picture turn one into a layered ad.

**Failure matrix (per ad, never blocks other ads)**

| Failure | Generate / regenerate | Edit |
|---|---|---|
| Gateway 429 or 5xx after the SDK's 2 retries | Run once on `imageFallback` (Nano Banana) [D2.6]. The version records that model, so later edits use it | Fail. Don't switch models, so an edit never changes the look [D1.5]. "The image model is busy. Try again in a minute." Retry |
| Refusal (content filter, `NoImageGeneratedError` with no retryable cause) | Run once on `imageFallback`. If that also refuses, fail: "The image model declined this picture." **Try a different picture** rewrites the scene and draws again | Fail: "The image model declined this edit." The current image stays |
| Timeout (120 s per call) | Counts as a 5xx | Same as a 5xx |
| Picture check missed twice | `ready` with a warning (above) | Same |
| Storage upload fails | Retry the upload once. Then fail: "Couldn't save the image." The image is lost; Retry regenerates | Same |
| Making the finished file fails | Try once more. Then the ad stays unapproved: "Couldn't save the image. Try again." | Same |
| Job never finishes (process killed, deploy) | Stale sweep marks it failed: "This took too long." Retry (§5.3) | Same, and the current image stays |
| Time budget almost spent (§5.2) | Finish with the best result so far, or fail with Retry | Same |

## 5. Background jobs [D1.6, D2.5]

### 5.1 How a job starts

1. The caller (ad writing, `editAd`, `regenerateAd`, or a server action such
   as Use another photo or Retry) inserts a `jobs` row (`queued`). It sets the ad's
   `status = 'queued'` (new ads) or leaves the image in place and sets
   `status = 'generating'` on the first claim (existing ads).
2. The caller sends `POST /api/jobs/run` with `{ jobId }` and the header
   `x-job-secret: $JOB_SECRET`. It awaits only the response, which arrives in
   well under a second. Batch callers send all of these in parallel.
3. The route handler (`export const maxDuration = 300`):
   - checks the secret
   - **claims** the job with a conditional update: `queued → running` where
     `status = 'queued'`. A duplicate request claims nothing and returns 200.
   - schedules `runAdJob(jobId)` with **`after()`**
   - returns `202`
4. `runAdJob` runs in that route's own invocation, so each ad has its own
   300 s budget. Phases:
   - `prepare`: load the brief, kit, notes and reference image
   - `image`
   - `upload` to Storage
   - `ocr` (the picture check and `text_tone`)
   - `finalize`: insert into `ad_versions`, then update the ad
   Each phase writes `ads.status` and `jobs.heartbeat_at`.

The origin for the internal request comes from the incoming request URL.
Preview deployments behind Vercel Deployment Protection also need the
`x-vercel-protection-bypass` header with `VERCEL_AUTOMATION_BYPASS_SECRET`.

### 5.2 Time budget

- `maxDuration = 300` s: the Vercel default with Fluid compute, which works on
  any plan.
- The job keeps a deadline at 280 s. Before starting any image call it checks
  that at least 125 s remain, otherwise it stops.
- The worst normal path: generate (≤ 120 s), OCR (about 10 s), one retry
  generate (≤ 120 s), OCR. That's about 260 s.
- A fallback that doesn't fit the budget is skipped, and the ad fails with
  Retry. Retry is a fresh job with a fresh budget.
- Typical time is about 40 s (Sunburst p50 26 s plus OCR) [S2].

### 5.3 Durability and the stale sweep

`after()` is best-effort: the work is lost if the instance crashes or a new
deploy replaces it. The Next.js docs say so, and recommend Workflow SDK for
work that must finish (`node_modules/next/dist/docs/app/guides/background-jobs.md`).
We accept the loss and make it visible:

- `sweepStaleJobs(ownerId)` marks any `running` or `queued` job whose
  `heartbeat_at` (or `created_at`) is older than 330 s as `failed`. It sets the
  ad to `failed` with "This took too long."
- It runs when the workspace loads, and at the start of every new job for
  that owner. The same sweep moves a campaign stuck in `writing` to `failed`
  (§2.4).
- A lost job becomes a failed card with Retry. Nothing gets stuck in
  "Drawing…" forever.
- `runAdJob` is written as idempotent phases that pass data along, so moving
  to Workflow SDK later (each phase a `'use step'`) doesn't change its logic
  [D2.5].

### 5.4 Research runs from server actions [R10 D3, #292]

- `claimAndRunResearch` claims the run with a conditional update: set
  `brands.research_claimed_at = now()` where `research_status =
  'researching'`, `research_step = 'detect'` and `research_claimed_at` is
  null or older than 5 minutes. A
  repeat (a reload, two tabs) claims nothing. It then drains `runResearch`
  inside `after()`, so closing the tab doesn't stop it.
- Three server actions call it:
  - `startBrand`, right after it creates the brand (`research_status =
    'researching'`), before it opens the workspace.
  - `retryResearch`, right after it resets the brand and clears
    `research_claimed_at`.
  - `resumeResearch`, when the workspace opens on a `researching` brand, in
    case the run never started. If it fails, the panel says so and offers Try
    again.
- Each runs within its page's `maxDuration = 300` (Home and the brand page).
- `runResearch` already writes each step to `brands.research_step`, which
  drives the status line through Realtime (§1.3). Its yielded progress is
  discarded.
- It takes about 60-90 s, within the 300 s.
- If the instance dies, the brand stays `researching` with an old
  `updated_at`. The workspace treats that as failed after 5 minutes and
  offers Retry (unchanged).

### 5.5 The first campaigns [R11 D2, D10, D11]

Made once per brand, while the user checks it.
- **Start**: `runResearch` calls `makeStarterCampaigns(brandId)` as its last
  step, in the same `after()`. It claims `brands.starter_claimed_at` with a
  conditional update, so a reload or a second tab never makes a second set.
  When research was filled in by hand, Let's go starts it instead.
- **Steps**:
  1. Insert three `writing` campaigns from the research picks, with their title
     and sentence, so the cards exist straight away. Hand-filled brands have
     no picks: the `campaignBrief` model writes the three first.
  2. Write each campaign's four ads, three calls in parallel.
  3. Start a campaign's jobs (§5.1) when its call is back. All of them draw at
     once, so there is no order between the first ad and the rest.
  4. Set each campaign `live` once its four ads exist.
- **Time**: research (about 60 s) plus writing (about 25 s) fits the 300 s
  budget. Drawing runs in the ads' own requests.
- **Daily limit**: the images left are counted before step 3. With fewer than
  12, they are dealt out so every campaign gets a first ad before any gets a
  second. Ads that don't fit aren't
  created, and the campaign page offers **+ Add ads** for later.
- **Failure**: a campaign whose writing fails becomes `failed`; the others
  carry on. If all three fail, Campaigns offers Try again
  (`getIdeas`, which clears the claim).
- **Cost**: about $0.71 of pictures per brand with Sunburst or $0.89 with Nano
  Banana, paid even if the user leaves.

## 6. Config

All in `src/lib/config.ts`, server-only except the limits the UI shows.

### 6.1 Model roles (one constant each) [D1.2, D1.8, D2.6, D2.7]

```ts
export const MODELS = {
  research:      'anthropic/claude-fable-5.2',
  briefs:        'anthropic/claude-sonnet-5.5',
  campaignBrief: 'anthropic/claude-sonnet-5.5', // same as briefs until measured [R11]
  chat:          'anthropic/claude-haiku-5.5',
  ocr:           'anthropic/claude-sonnet-5.5', // Haiku after #245, back to Sonnet since #249
  textFallback:  'openai/gpt-6-luna',
  researchFallback: 'openai/gpt-6.2-astra',
  briefsFallback: 'openai/gpt-6.2-astra',
  imageGenerate: 'openai/gpt-image-2.6-sunburst', // to be confirmed by the picture test, §4.4 [R11 D14]
  imageFallback: 'google/gemini-nano-banana-2.1',
  // Off in v1. Switches on only if #22's cross-model edit test passes [D1.5]:
  imageEditCrossModel: null as string | null, // candidate: 'google/gemini-nano-banana-2.1'
  // Configured, no v1 flow uses it [D1.2, open part]:
  imageDraft:    'bfl/flux-3.1-image',
} as const;
```

`textFallback` is also the chat model's fallback: the ad's chat
passes it as the Gateway's `providerOptions.gateway.models`, since a streamed
turn can't be retried by `generateTextWithFallback` [#191].

`researchFallback` replaces `textFallback` for the research call only: a
provider other than `research`'s, and the best non-Anthropic model in the
research eval bake-off (decisions.md, 2026-12-08).

`briefsFallback` does the same for the campaign brief, ad writing and rewrites: the brief
bake-off's other finalist, from another provider (decisions.md, 2026-12-08,
#226).

The edit model is not a constant. It is `ad_versions.model` of the version
being edited, unless `imageEditCrossModel` is set.

### 6.2 Per-model image settings [S2]

```ts
export const IMAGE_MODELS = {
  'openai/gpt-image-2.6-sunburst': {
    call: 'generateImage', size: '1088x1920',
    providerOptions: { openai: { quality: 'high' } },
    output: { width: 1088, height: 1920 }, pricePerImage: 0.049,
  },
  'google/gemini-nano-banana-2.1': {
    call: 'generateText', // Gemini image models return result.files
    providerOptions: { google: { imageConfig: { aspectRatio: '9:16', imageSize: '2K' } } },
    output: { width: 1536, height: 2752 }, pricePerImage: 0.062,
  },
  'bfl/flux-3.1-image': {
    call: 'generateImage', size: '1088x1920', // never aspectRatio: 750x1333 at 7x the price
    output: { width: 1088, height: 1920 }, pricePerImage: 0.021,
  },
} as const;
export const COST_BUFFER = 1.2; // concurrent runs billed ~20% above per-image price [S2]
```

- Images are stored at the size the model returns. A model's output is 9:16 to
  within 0.4%. The finished file is resized to 1080×1920 with `sharp` (§4.4).
- The 1088 px width is 8 px wider than 1080; the safe band is computed in
  fractions, so it applies at any size.

### 6.3 Placement and safe bands [D1.1, S2, #231]

Each campaign has a **placement** (`campaigns.placement`, `'website' |
'instagram'`, default `'website'`). **Only Website is offered at first**
[R11 D13]: Instagram's safe band puts the button mid-frame, over the product,
so its layout needs its own test. When it passes, the choice appears in the
campaign brief. The band below still drives older Instagram ads, `/safe-area`
and the coming layout.

```ts
// src/lib/placement.ts (re-exported from config.ts)
export const SAFE_BANDS = {
  website:   { top: 0.06, bottom: 0.06, side: 0.06, tolerance: 0.01, rail: null },
  instagram: { top: 0.14, bottom: 0.35, side: 0.06, tolerance: 0.01, rail: { x: 0.79, y: 0.6 } },
};
export const SAFE_BAND = SAFE_BANDS.instagram; // older callers (/safe-area)
// Instagram on 1080x1920: text allowed in y 269..1248, x 65..1015, and below
// y 1152 only left of x 853 (Reels' like/comment/share rail) [R6, #69].
```

- **website**: a 9:16 ad on the brand's own product, collection and landing
  pages (#227). Nothing covers the image; text keeps a clean 6% margin on every
  side, which the text layer's layout guarantees (§4.4). Older ads can still
  warn: "Some text may sit too close to the edge."
- **instagram**: Meta Stories and Reels. The rail applies everywhere the band
  does: the generate and edit prompts, the OCR placement check (a box ending
  below 60% that reaches past 79% of the width is out, warning "Some text may
  sit under Instagram's side buttons") and `/safe-area`.

### 6.4 Limits

```ts
export const LIMITS = {
  starterCampaigns: 3, adsPerCampaign: 4, addAds: 2,       // [R11 D2]
  storePhotosConsidered: 12,                               // photos looked at for a Store photo ad
  campaignProductsMax: 4,                                  // one product per ad [R11 D9]
  productTemplatesMax: 6,                                  // one ad per template [R13]
  stylesPerBrand: 12, styleNameMaxChars: 30, styleDescriptionMaxChars: 600, // [#325]
  campaignTitleMaxChars: 60, campaignDescriptionMaxChars: 300, goalMaxChars: 120, // [R11]
  textSaveDelayMs: 600,                                    // typing → save (§1.7) [R11 D7]
  minTextContrast: 4.5,                                    // [R11 D4]
  smallPhotoPx: 800,                                       // warn below, long side [R9 D3]
  headlineMaxChars: 40, ctaMaxChars: 20, ctaMaxWords: 4, sceneMaxChars: 700, // [S3]
  oneLinerMaxChars: 120, proofPointsMax: 5,                // [R3]
  ocrAttempts: 2,                                          // [D1.1]
  job: { maxDurationS: 300, deadlineMs: 280_000, minMsForImageCall: 125_000,
         imageCallTimeoutMs: 120_000, staleAfterMs: 330_000 },  // [D2.5]
  campaign: { writingStaleMs: 330_000,      // stuck `writing` → failed (§2.4) [#191]
              duplicateWindowMs: 10_000 },  // a double click makes one set [#273]
  firecrawlTimeoutMs: 30_000, storeDetectTimeoutMs: 5_000,
  imagesPerOwnerPerDay: 60, // spend guard for anonymous visitors [D2.4]
} as const;
```

### 6.5 Environment variables

The existing ones (CLAUDE.md), plus:
- `JOB_SECRET`: for the internal job route.
- `AI_APPROVAL_SECRET`: for `experimental_toolApprovalSecret`. Required in
  production: the chat route answers 500 without it [#88]. Set in all three
  Vercel environments.
- `BRAINTRUST_API_KEY`: optional. Set, the server traces its model calls to
  Braintrust (§3.2); unset, it sends nothing.
- `VERCEL_AUTOMATION_BYPASS_SECRET`: preview deployments only, if Deployment
  Protection is on.

## 7. Out of scope for v1

| Item | Status |
|---|---|
| Non-Shopify stores | #24 |
| Logo composited onto ads | #23 |
| Cross-model edits and the taste re-test | #22 |
| A model picker, or a draft/final switch | [D1.2] |
| Pushing to Meta | Not planned |
| Teams | Not planned. Email and password accounts are in (§3.5) [R7 D10, revised] |
| Kanban view, ratings, multi-reviewer approval, permanent delete of ads | Not planned [R8] |
| An agent tool that rejects ads | Not planned [R8] |
| Product collections as a picker filter | Not stored; needs `/collections.json` [R9 D2] |
| Per-campaign brand overrides (tone, colours) | The campaign's `rules` instead [R7 D5, R11 D1] |
| A global chat, or one message changing many ads | Removed [R10 D2] |
| Saved artifacts | Removed [R11 D1]. "Reuse this campaign for another product" is the follow-up |
| Reviewing or editing a brief per ad before it's drawn | Removed [R11 D1]; the finished ad is edited instead |
| More text layouts, fonts from the brand's own site, framed store photos, moving text by hand | The polish after R11 [R11 D4] |
| The Instagram layout | After its own test [R11 D13] |
| Pomelli's video, photoshoot, websites, brand books and other sizes | Not planned: 9:16 ads only |
| Kit version history or rollback | A timestamp only [R7 D4] |
| A library across brands; a brand switcher in the workspace | Not planned [R7 D7, D10] |
| A research cache shared between users, by domain | Follow-up issue [R7 D10] |
| Resumable chat streams (Redis) | Not planned |
| Re-running all of research on an existing brand | Only the brand part, from Brand kit → Refresh from site (§1.8). The catalog re-reads on its own (§1.4a) |

## 8. Open risks to watch in eng

- **Anonymous visitors and spend.** The daily image cap limits the damage. If
  abuse appears, add Turnstile to anonymous sign-in.
- **`after()` durability** (§5.3). If the stale sweep fires often in
  production, move to Workflow SDK.
- **Deployment Protection** blocking the internal job request on previews
  (§5.1).
- **OCR model and fallback costs.** Not measured in the app yet. Log the cost
  per check.
- **Room for the headline** (§4.4). The biggest risk in R11, which is why the
  picture test comes first.
- **The finished file not matching the editor.** Two renderers draw the same
  layout. Shared line breaks and a comparison test cover it.
- **Paying for ads nobody sees** (§5.5). Log how many brands are never
  confirmed. If it is most of them, go back to one ad per idea until the user
  opens it.
- **Twelve picture calls at once per new brand** may hit Gateway rate limits.
  Watch the fallback rate in `ai_calls`.
