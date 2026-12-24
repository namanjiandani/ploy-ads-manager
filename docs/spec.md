# Spec: source of truth for what we build

Issue #4 (D2). Written 2026-12-05 from the D1 decisions (#10), R1-R4 and S1-S3.
- Explainer (superseded by R10): [Ads Manager Wireframes](https://claude.ai/artifact/YZgghX2e62uHREuSX2pVA4) (Claude artifact, 2026-12-05; needs claude.ai sign-in). Low-fidelity wireframes of the pre-R10 campaign screens. They no longer match this file: for the R10 screens see the mocks linked from `docs/research/brand-product-ad.md`. This file stays the source of truth.
Code follows this file. If code has to diverge, update this file and log a
decision in `docs/decisions.md` in the same PR.

R10 (2026-12-07) replaced campaigns with Brand → Product → Ad and the global
chat with per-run and per-ad agent sessions: §0–§2, §3.2–§3.6, §4, §5.4,
§6.4 and §7 changed. Design input and mocks:
`docs/research/brand-product-ad.md`; decisions R10 D1–D12.

Where a number or choice comes from, the source is given in brackets:
`[D1.3]` is decision 3 of #10 in `docs/decisions.md`, `[D2.x]` is a decision
logged with this spec, `[S2]` is `docs/research/image-gen.md`, and so on.

## 0. The product in one paragraph

A marketer pastes their Shopify store URL. The agent researches the store and
shows one prefilled screen: the brand kit. The user fixes what's wrong and
confirms (pause 1). They land on their products, with three suggested to
start. On a product they click **Create ad**, optionally apply a saved
artifact (a reusable offer and direction) and tell the agent what they want.
The agent writes briefs, each with a different selling angle, in a session
next to the brief editor. The user edits them, directly or by asking, and
clicks Generate (pause 2). Each ad then renders in the background on its own
card: a 9:16 image with the headline and CTA drawn in, checked by OCR. The
user reviews the ads. They can change the headline directly, or tell the ad's
own agent session what to change. The agent decides whether that needs an
edit of the same image or a new brief, and it offers to save general feedback
as a rule for every later ad. Every version is kept. Approved ads are locked
and can be downloaded. [R10 D1, D2]

## 1. Screens and UX

### 1.1 Layout [R10 D1, D2]

- **`/`**: home. Shows the URL input and the user's brands.
- **`/brands/[brandId]`**: brand workspace. One full-width work panel; there
  is no chat pane.
  - While the kit is `draft`: research progress (§1.3) or the kit screen
    (§1.4). No tabs.
  - Once the kit is `approved`: three tabs, **Products** (default, §1.4a),
    **Ads** (§1.9) and **Brand kit** (§1.8).
- **Header** (every screen of an approved brand): the **kit chip** (logo,
  name and 3 swatches; just the logo on phones) opening the Brand kit tab
  [R7 D3], the tabs, and "Ads · N to review" on the Ads tab when N > 0 (N leaves out ads still
  drawing; those show as a pulsing "N generating" chip beside it). Runs in
  `review` show as a separate "N drafts" chip; they're never counted in
  "to review", which means ads waiting for a decision [#211].
- **URL state** (search params, no new routes, no remount):
  - `?view=products|ads|kit` (none means `products`)
  - `?product=<id>` opens the product page (§1.5) inside the Products tab
  - `?create=1` with `?product=` opens the run view's composer (§1.5a)
  - `?run=<id>` opens that run's view (§1.5a) inside the current tab
  - `?back=products` on a run view opened from the Products grid, so its
    back link is "← Products"; without it, a run view with `?product` goes
    back to that product page [#213]
  - `?filter=to_review|approved|rejected|all` on the product page and Ads tab
  - `?ad=<id>` opens the ad drawer (§1.7) over whatever is shown
- **Agent sessions** [R10 D2]: the agent lives in two places only.
  - The **run session**, beside the brief editor in the run view (§1.5a).
  - The **ad session**, in the ad drawer (§1.7).
- **Phones**: one column. The run session stacks under the brief editor; the
  drawer is a full-screen sheet with its session at the bottom.

There is no login screen. On the first visit the app signs the visitor in
anonymously, so every visitor gets their own workspace [D2.4].

### 1.2 Home (`/`)

**Home is the landing page, for every visitor** [2026-12-08, revised
2026-12-09: one Home whether or not the visitor has brands]. Home reads
like a Ploy feature page (modelled on ploy.ai/features/ai-website-builder),
full width, top to bottom:
1. Nav: the Ploy wordmark (ploy.ai's SVG, linking to ploy.ai) then "Ads
   Manager", How it works, FAQ, **Your brands** (only with brands; scrolls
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
domain, "N approved ads · M products with ads", last activity). Clicking a
card opens the workspace on Products [R10 D1].
- Kit `draft` (research done, never confirmed): the card says "Brand kit not
  approved yet" and has **Finish setup**, which opens the kit screen (§1.4).
- **Save your work** (§3.5): a quiet link under the brand list (and at the
  end of the landing page with no brands) while the user is anonymous, next to "Already saved your work?
  Sign in". Once an email is saved, it shows "Signed in as <email>" and
  "Sign out" [R7 D10, revised 2026-12-06: email and password].
  - **Hidden while the shared demo workspace is on** (§3.5, #133): every
    visitor is the same user, so there is nothing to save.

**Submitting a URL** runs the server action `startBrand(url)`. It runs store
detection before any brand exists, which takes about 1 s [S1]:

| Case | What the user sees |
|---|---|
| Not a URL | Inline: "That doesn't look like a web address." |
| Site unreachable or times out (5 s) | Inline: "We couldn't reach that site. Check the address and try again." Retry button |
| Not a Shopify store (no `/meta.json` or `/products.json`) | Inline: "Shopify stores only for now. We read the product catalog straight from Shopify, which keeps prices exact." No brand is created [D1.3] |
| Shopify, but the catalog is empty | Inline: "This store has no public products to make ads from." |
| Domain already in this workspace | Opens the existing brand |
| Shopify | Creates the brand, starts research (§5.4) and opens the workspace on the research checklist [R10 D3] |

### 1.3 Research progress (work panel)

**Unchanged by R10** [R10 D3]: same steps, states, times, copy and failure
rows. Only what starts it moved (§5.4), and the chat's line per step is gone.

A checklist that updates live (the `brands.research_step` column through
Realtime):

1. **Store found**: "Shopify · 238 products" (instant).
2. **Catalog**: product titles, prices, sale prices and images (about 1 s).
3. **Brand look**: colours and fonts from Firecrawl `branding` (about 6-19 s).
4. **Brand voice**: the research model writes the kit (about 50 s).
5. **Picking products**: 3 suggestions with reasons.

Each step shows done, running or skipped, plus its time. Total time is about
60-90 s, so the panel says so at the top: "This takes about a minute." The
checklist keeps its current width now that the panel is full width.

| Failure | Behaviour |
|---|---|
| Firecrawl down, rate-limited or times out (30 s) | Step 3 shows "Skipped: we couldn't read the site's styling. You'll pick colours on the next screen." Research continues from Shopify data only (meta description, product titles, tags). Colours and fonts are stored empty with provenance `missing` |
| Research model returns 429 or errors | Switch to the text fallback model for that call, with no UI change [D1.8] |
| Fallback fails too | Step 4 shows "We couldn't write your brand profile." with **Retry** and **Fill it in myself**. The second opens the kit screen with the inferred fields empty |
| Tab closed mid-research | The server finishes anyway (`after()`, §5.4). On return the panel shows the saved state |

### 1.4 Kit screen (pause 1, blocking) [R10 D7]

One prefilled screen with the **Brand** section only. Nothing is generated
until the user clicks **Confirm brand kit** [D1.4]. It is shown **only while
the kit is `draft`**. Confirm (server action `confirmKit`) sets the kit to
`approved`, `confirmed_at` and `kit_updated_at` to now, and lands on Products
with "Suggested to start". Later kit edits use §1.8 [R7 D2].

**Brand** (stored in `brand_kits`)

| Field | Control | Source badge |
|---|---|---|
| Logo | Two candidates side by side (header logo first, og:image second; og:image first when the header file's name is seasonal, e.g. `xmas`) plus **Upload**. Blank images (fully transparent or one flat colour) are not offered. The user picks one | Scraped |
| Name | Text | Scraped |
| Colours | Up to 4 swatches (primary, accent, background, text), each with a hex input. Shopify's default link blues (`#1990C6`, `#136F99`) are never taken as primary or accent [#223] | Scraped |
| Fonts | Read-only names (heading, body) | Scraped |
| One-liner | Text, max 120 characters, with its source quote | Inferred: check this |
| Audience | Summary plus segment chips, with its source quote | Inferred: check this |
| Voice | 3 adjective chips, sample lines quoted from the site | Inferred: check this |
| Imagery style | Text | Inferred: check this |
| Default CTA | Text, max 20 characters | Inferred: check this |
| Proof points | List, max 5, each with a source link that opens the page at the quote | Scraped |
| Words and claims to avoid | Chips, empty by default | Asked |

Each field shows a badge from its provenance: **Scraped**, **Inferred: check
this** (highlighted), **You** (after an edit) or **Missing** (empty, highlighted).
Editing a field sets its provenance to `user`.

**Source quotes.** The one-liner and audience are written by the research
model, so each carries the site text it was mostly based on: a quote icon by
the label shows it on hover. Proof points are the claims ads may state as
fact; each has a link icon that shows its quote on hover. A quote from the
homepage opens it scrolled to and highlighting the quote (a URL text
fragment, `#:~:text=`); one from description text no page shows (the
Shopify store description, or the homepage's title and meta description)
cites the store description (`/meta.json`) and shows on hover only. An edited field loses its quote.

**Left out of your brand** (only shown if research flagged anything): a list of
what the research model set aside as time-limited, for example "Toys for Tots
holiday donation campaign (Dec 1-16)". Each item has **Save as artifact**,
which opens an inline name field prefilled with a short title (at most 35
characters, editable) and creates a saved artifact (§1.8) with that name and
the item as its offer text, ready to apply on any product [R10 D5, D7]. An
info icon by the heading explains what Save as artifact does: keeps the
promotion as a reusable offer outside the kit, picked under Saved artifacts
when making ads, and edited in Brand kit → Saved artifacts.

| Case | Behaviour |
|---|---|
| No logo found, or narrower than 200 px | Non-blocking notice: "We didn't find a sharp logo. Upload one (not used in v1 ads, kept for later)" [D1.4] |
| A required field is empty (name, one-liner) | Confirm is disabled and the field is marked |
| A colour is missing (Firecrawl skipped) | Highlighted, with a "Pick colours" prompt. Not required |
| Saving fails | Inline error with Retry. The form keeps the user's edits |

### 1.4a Products tab [R10 D1, D4, D9, #235]

All of the brand's products, one card per product, never per variant.
- **Header**: "Products", "238 products · Checked 2h ago", search (title,
  type, tags). If `brands.catalog_synced_at` is over 24 h old, the catalog is
  re-read in the background when the tab opens (Shopify `products.json`; no
  Firecrawl, no model) [R7 D6].
- **Suggested to start**: the 3 research picks (`brand_kits.sources
  .suggested_products`), each with packshot, title, one-line reason and
  **Create ad**. Open while the brand has no ads, folded to one line after
  that; the user's own open or fold wins.
- **Filter row**: chips All · Needs review · N · Has ads · N · On sale ·
  New · Bestsellers, plus a **Type** menu from `product_type`. A chip hides
  when it would match everything or nothing [R9 D2]. On the right, **Show
  unavailable (N)** (when N > 0) and a **Sort** menu: Recent activity
  (default), Needs review first, Price low to high, Price high to low, A–Z.
- **Grid**: by default products with ads first (newest activity first), then
  the rest in catalog order. Pages of 60 with **Show more**. Every product
  read uses `.range()` paging. Each card shows:
  - the packshot on a grey well (`object-contain`, multiply blend), so
    white-background photos don't melt into the white card
  - one badge top right (Bestseller, New, On sale) and **Suggested** top
    left for research's picks
  - **status pills** bottom left of the packshot, from runs and ads: green
    "✓ 2" (approved), yellow "👁 1" (to review; opens the product page on
    `?filter=to_review`), and what's in progress ("Writing briefs", "Briefs
    waiting", "3 drawing"). A product with none says "No ads yet" after its
    price
  - title, price with compare-at struck
  - a **Create ad →** footer on every usable card, opening that product's
    composer (`?product=<id>&create=1`, §1.5a). Hover darkens it and moves
    the arrow 3 px (150 ms, none under reduced motion). Clicking the card
    body opens the product page (§1.5)
- **One product per Create ad** [#235]: there is no multi-select. Every
  Create ad goes through the composer, so goal, offer, variations and
  placement are always set before briefs are written.
- **Unsuitable products** [R9 D3, #235]: gift cards and dropped products are
  hidden. Sold out and no photo: hidden unless **Show unavailable** is on
  (then shown, muted, with the reason and no Create ad); one that already has
  ads or a run always shows. Under 800 px on the long side: pickable, with
  "Small photo: the ad may look soft" on the product page.

### 1.4b Pick a product sheet

Opened by **Create ad** on the Ads tab (§1.9). A dialog over the work panel:
search, the 3 suggestions, then products with ads, then the rest. Single
select; picking one opens the composer in the run view,
`?view=ads&product=<id>&create=1` (back link "← Ads"). Same
unsuitable-product rules as §1.4a.

### 1.5 Product page (`?view=products&product=<id>`) [R10 D1, D2, D4, #211]

Where a product's ads live and where Create ad starts. Making ads (the
composer and the brief review) happens in the run view (§1.5a), so this page
never stacks a draft on top of its ads.

**Header**: ← Products (keeps search and filters), packshot, title, price,
"View in store ↗", "2 approved ads · 1 to review", **Download approved (n)**
(disabled at 0) and **Create ad** (always shown; opens the composer in the
run view, §1.5a).

**In progress** (only while this product has open runs): one row per run of
this product that is `briefing`, `review`, or `generated` with any ad still
queued, drawing or checking text, newest first. Same rows as the Ads tab's
In progress (§1.9), without the product name:
- "Writing briefs…" with **Open** (run `briefing`)
- "N drafts waiting for you · Open": one row per run in `review`, "Check
  briefs · 3 ads" with **Open**
- "Generating 2/3" while its ads draw
A `briefing` or `review` row opens its run view from **Open** or a click
anywhere on the row [#273]. A generating row has no button: its ads are
already in the grid below.

**Ads** (when the product has any): filter pills **To review · Approved ·
Rejected · All** (default To review while anything is to review, running or
failed; else Approved). Ads are grouped by run, newest first, each group
under a quiet "Run · <artifact name or 'Custom'> · <date>" label. Card states,
deciding, keys and Undo are §1.6. Product actions: **Reject the rest** (once
something is approved) and **More angles** (a new run on this product with
the same settings and `excludeAngles` = its angles so far; if every allowed
angle is used, the agent offers to repeat angles with new scenes). More angles
and Make another (§1.6) open the new run's view.

**Empty** (no ads and no open runs): the product page opens the composer
(§1.5a) directly, with "← Products" as its back link.

### 1.5a Run view (`?product=<id>&create=1`, `?run=<id>`) [R10 D2, D4, #211]

One run on the whole work panel: set it up, check its briefs, generate. The
tab bar stays and keeps the tab it was opened from (`?view=`); nothing else
of the product page or the Ads tab shows.

**Header**: a back link to where it was opened from ("← <product title>" from
the product page, "← Ads" from the Ads tab, "← Products" from the Products
grid), the packshot and title, and the run label once the run exists.

**Composer** (`?product=<id>&create=1`). One product, one run. From `md` the
fields sit two by two (Variations | Goal, then Offer | Reference photo) with
"Tell the agent" full width under them, so at 1280×900 the whole composer,
Save as artifact and Write briefs included, fits without scrolling.
- **Saved artifacts** chips (when the brand has any active), plus
  **Manage** (Brand kit tab). Clicking one fills the fields below; clicking
  it again clears them. Changes apply to this run only.
- **Where it runs**: a Website / Instagram segmented toggle, default
  Website, with a one-line hint. Stored as `ad_runs.placement` (§6.3) [#231].
- **Variations**: 1–6, default 3, with "3 angle variations · about 30 s ·
  about $0.18".
- **Goal**: chips Launch · Sale · Seasonal · Evergreen fill an editable goal
  line [R9 D6].
- **Offer**: text, code, end date. Shown when Sale is picked or an artifact
  sets one; otherwise a quiet "+ Add an offer" link, so an evergreen product
  is still one click. The `offer` angle needs offer text [D1.7].
- **Reference photo**: the first available packshot, shown about 160 px
  tall and uncropped [R9 D2, #269]. With two or more photos, clicking it
  opens the shared photo picker: a large preview of the hovered, focused or
  selected photo beside large uncropped tiles (2-3 columns; a full-height
  sheet on a phone, preview on top), arrow-key navigation, and **Use this
  photo** to confirm. With one photo it is shown and nothing opens. Only a
  changed photo is stored on the run; no scene refit here (no briefs yet).
  The brief card and the ad drawer's Change photo (§1.5, §1.7) use the same
  picker.
- **Tell the agent what you want** (optional): becomes the run session's
  first message.
- **Save as artifact** (enabled when any setting differs from the defaults)
  asks for a name inline and saves to `ad_artifacts`.
- **Write briefs →** runs `startRun` (§4.1): creates the `ad_runs` row
  (settings snapshot, `artifact_id`) and its chat, then sends the first
  message to the run session. The URL becomes `?run=<id>` (replace, so Back
  doesn't reopen an empty composer).

**Brief review (pause 2)** (`?run=<id>`, run `briefing` or `review`): the
brief editor (left) and the run's **run session** (right, "Agent"). The run header carries **Add angle**, **Write my own** and **Save as
artifact**. Brief cards sit in two columns at most. Other waiting runs are
not listed here; they're under In progress (§1.5, §1.9).
- **While the first briefs are written** (run `briefing`, or no brief write
  yet and the agent busy): the left side alone shows progress, "Writing N
  briefs…" (with the user's words when they gave a direction) over N
  placeholder cards shaped like brief cards. The run session stays hidden;
  its column stays reserved, and it slides in once there are briefs. The
  chat hides the default first message "Write the briefs." (the app sent
  it, not the user); a typed first message still shows.
- **A `briefing` run with no chat message** [#273]: the tab that started it
  sends its queued first message. Opened anywhere else (nothing queued), the
  first message never went out, so the run moves to `review` and the editor
  shows the product with Retry, as after a failed write.
- **Brief cards** (all fields edited in place, saved as the user types,
  debounced server action on `briefs`; approval reads the saved rows):
  - the photo the ad is drawn from (`briefs.reference_image_url`), large at
    the top of the card, shown even when the product has one photo [R9 D2,
    #267]. With two or more photos, clicking it opens the shared photo
    picker (§1.5a) with all of the product's photos (only those are accepted). Picking one saves it and
    rewrites only the scene to fit it (`rewriteBrief` in `photo` mode, §4.3),
    with a spinner on the card meanwhile; angle, headline, CTA and show price
    stay. If the refit fails the new photo stays with the old scene, and the
    card notes "Couldn't update the scene for the new photo; edit it or click
    Rewrite."
  - angle chip [D1.7]
  - headline with counter (max 40 characters)
  - CTA with counter (max 20 characters, max 4 words): a plain field edited in
    place like the headline (border and pencil on hover and focus), with a
    small non-interactive pill beside it (under it on a narrow card) previewing
    the ad's button as you type [#256]
  - **Show price** checkbox and the price, formatted in code from Shopify
  - scene (max 700 characters)
  - **Rewrite** (one brief, by the model) and **Remove** (down to 1) [R9 D5]
- **Add angle** (allowed angles not yet used, up to 6) and **Write my own**
  [R9 D5], in the run header.
- **Save as artifact** in the run header: saves the run's settings with the
  angles now in the briefs as `preferred_angles` and their count.
- **Totals bar**, sticky at the bottom of the view: "3 ads · about 30 s ·
  about $0.18" (per-image price × 1.2 [D1.2, S2]), **Discard run** and
  **Generate N ads**. Discard run is the one way to drop a run (there is no
  separate Cancel); it returns to the back link's page. Above 12 ads or past
  today's remaining limit, Generate asks first and offers what fits [R9 D4].
- **The run session** shows the conversation: the user's first message, the
  agent's summary of what it wrote, and any later "make the gift one
  punchier" turns, which rewrite briefs in place (the changed card is
  highlighted: #176, not built yet). Generate answers the session's waiting
  approval. Generate still works when the user has chatted since and the
  approval is no longer the newest message. Quick prompts sit directly over
  its input ("Punchier headlines", "Lead with the offer", "More playful",
  "Shorter copy") and put that text in the box, ready to edit or send.
- **After Generate** the view goes to the Ads tab with To review selected,
  wherever the run was opened from (Products grid, product page or Ads),
  replacing the run in history so Back doesn't reopen it. The run's ads draw
  at the top, newest first, and its In progress row reads "Generating 0/3".
  Both ways to Generate (answering the waiting approval, or "only the ones
  that fit" from the over-limit confirm) land there. Discard run still
  returns to the back link's page.

| Case | Behaviour |
|---|---|
| Headline or CTA over its limit, or contains an avoid term | Field turns red with the reason. Generate is disabled |
| Brief writing failed | The editor shows "Couldn't write briefs for <product>" with Retry |
| Over the daily image limit (§6.4) | Generate is disabled: "You've hit today's demo limit of 60 images." |
| The user leaves mid-run | The run keeps its state. It's listed under In progress on its product page and the Ads tab, and the product card says "Briefs waiting for you" |
| `?run=` names a run that is `generated` or `cancelled` (Generate or Discard elsewhere, or an old link) | Goes to its product page |
| `?run=` names a run that isn't this visitor's or doesn't exist | Goes to the Products tab |

### 1.6 Ad cards and deciding (product page and Ads tab)

Cards update live through Realtime on `ads` by brand (§3.4).

**Deciding** [R8 D1, D3]:
- Each ready card has ✓ **Approve** and ✕ **Reject**: always visible on
  touch, on hover and focus on desktop.
- Reject sets `ads.rejected_at`. The card leaves the grid with an Undo toast
  that also offers **Make another** [R8 D8]: a new run on that product with
  1 variation, the rejected ad's run settings and an untried angle, through
  pause 2.
- Rejected ads appear only under Rejected, each with **Restore**. They're left
  out of counts and every zip.
- Reject is allowed on a ready or failed ad that isn't approved and has no
  job running.
- **Reject the rest** (product page) rejects every ad of that product still
  to review (nothing running is touched), with Undo [R8 D4].

| Card state (`ads.status`) | What it shows |
|---|---|
| `queued` | Skeleton, "Waiting…" |
| `generating` | Shimmer, "Drawing the ad · 0:14" (elapsed time from `status_changed_at`) |
| `checking_text` | "Checking the text" with the elapsed time: over the shimmer on a first draw (the image becomes visible only when its version is saved, after the check), over the dimmed current image otherwise [E6, decisions.md] |
| `ready` | The image, angle chip, headline. A warning badge if `warning` is set (§4.4) |
| `failed`, no version yet | The reason in plain words, plus **Retry** and **Rewrite brief** |
| `failed`, with a previous version (an edit failed) | The previous image, an "Edit didn't work: …" strip, **Retry** and **Dismiss** |
| Approved | A check badge. Edit controls locked |
| Rejected | Not in the grid; listed under Rejected with **Restore** [R8 D1] |
| Edit or regenerate running on a ready ad | The current image with an "Updating…" overlay |

**Opening an ad to edit**: a click anywhere on a card opens the drawer
(§1.7). So that reads as clickable, a ready card shows an **Edit** pill top
right (**View** once approved, since edits are locked): always on touch, on
hover and focus on desktop, like ✓ / ✕. Over each grid, while any ready ad in
it isn't approved, one muted line says "Open any ad to refine it: edit the
headline or CTA, or tell the agent what to change." Hidden while selecting
for the zip.

Ready cards whose current version was made before the kit's last edit
(`ad_versions.created_at < brand_kits.kit_updated_at`) show a small "Older
kit" label [R7 D4].

**The approved zip** [R8 D7, R10 D1] (product page: that product; Ads tab:
the selection or everything shown): one folder per product
(`<product-handle>/<angle>-v<n>.png`), plus `ads.csv` with one row per ad:
file, product, product URL (`<store>/products/<handle>`), angle, headline,
CTA, artifact name, offer text, offer code, approved at. Offer and artifact
come from the ad's run snapshot.

**Empty states**
- Product with no ads: the composer is open.
- To review empty: "Nothing left to review."
- Filter with no matches, e.g. Approved: "Nothing approved yet. Open an ad and
  click Approve when it's ready to run."

### 1.7 Ad detail (drawer) [R10 D2, D12]

A studio about 920 px wide from `lg`: the preview pinned on the left (the
9:16 image at the column's full height, the overlay options and the
Versions strip under it), and on the right an opaque top bar ("Product ·
Angle", "1 of N", ← → ✕), compact Headline and CTA rows, **Agent** filling the rest (only the chat scrolls) and the decision footer.
Narrower it is one scrolling column: about 500 px at `md`, a full-screen
sheet on phones. Opens from any card (`?ad=<id>`).
- **Hold to compare** on the image, when an earlier version exists: while
  pressed (pointer, or Space/Enter on the focused button) the image shows the
  version just before the one in view, labelled "vN · before".
- The image, large, with quiet options under it that follow the ad's
  placement (§6.3, #231). A website ad: **Off · Margins**, Margins shading the
  clean 6% frame. An Instagram ad: **Off · Safe area · Story preview** (R6
  §3.5). Margins / Safe area is on by itself when the ad has a placement
  warning. Story preview (Instagram only) draws a
  schematic of a Stories ad's chrome over the image (progress bars, the
  brand's logo and name with "Sponsored", the side buttons, a CTA pill with
  the brand's default CTA) in plain shapes, with no platform marks. Next to
  them, for Instagram ads, a "What's the safe area?" link to `/safe-area`. A text-placement
  warning holds its own Fix text placement button, Show safe area link and
  that link.
- **Headline** and **CTA** fields. Changing one and clicking **Apply** runs
  the edit path with no agent involved [D1.5]. Limits as in §1.5.
- **Photo · Change photo** [#267]: the photo the ad is drawn from, and a
  picker of the product's photos (only those are accepted; off when the
  product has one). Picking one refits the scene to it (`photo` mode, §4.3)
  and starts a `regenerate` job from the same brief with the new photo: a
  NEW version, 1 image against the daily limit. Same guards as any edit:
  one job at a time, never on an approved or rejected ad. The brief takes
  the new photo and scene only when the image is saved, like a regenerate
  (E8). A missed refit still draws, with the old scene, and says so. The
  version is labelled **New photo**; Restore of an older version puts back
  its photo and scene with its text.
- **Versions** strip: thumbnails v1…vN, each labelled with its kind and
  feedback ("Edit: warmer light", "Regenerated: lifestyle scene", "New photo"), plus
  **Restore**. Restore makes that version current and generates nothing.
- **Approve**: sets `approved_version_id` to the current version and locks
  the edit controls. **Edit again** unapproves and puts the cursor in the
  chat's input [D2.3]; the footer note reads "Ready to run." **Reject** sits beside
  Approve on an unapproved ad [R8 D1]. **Download PNG** (current version, full
  resolution) beside them, approved or not.
- **Open product** when opened from the Ads tab.
- **Keys** [R8 D3]: **A** approves, **X** rejects, **U** undoes the last
  decision, **← / →** move through the ads of the grid it was opened from
  (the product page's or the Ads tab's filtered list, in its order when the
  drawer opened; from a pasted link, every ad of the brand, newest first).
  After a decision the drawer moves to the next ready ad still to review in
  that order, wrapping around past the end; when none is left it closes.
  **E** (or **/**) puts the cursor in the chat's input. Keys are ignored while typing.
- **Agent** (the ad session, §2.2): its conversation so far and an
  input, "Tell the agent what to change", with quick prompts over it
  ("Warmer light", "Cleaner background", "Make the product larger", one for
  the ad's angle such as "Show it in use" for lifestyle, and "Fix text
  placement" first when the ad has a text warning). A click sends the
  prompt; Shift-click puts it in the box to edit first. A prompt already
  sent in this chat is not offered again. Each edit or new-brief line links
  to the version it made ("→ v3"), which opens it in the big image. While a
  job runs, a line at the end says which version is coming and about how
  long this ad's images usually take. It replaces the feedback box and
  "Iterate in chat". On an approved or rejected ad the chat has no input and
  folds to its header with **Show chat · N** (nothing at all when empty).
- **Viewing an older version** when a new one lands: the pill under the
  image says "vN is ready · View".
- Model and cost are not shown. The marketer judges ads, not models [D1.2].

| Case | Behaviour |
|---|---|
| A job is running on this ad | Edit, Restore and Approve are disabled, with "Updating…". The session's input and quick prompts are disabled ("Wait for the ad to finish drawing") until the job ends; the agent's edit tools also refuse |
| OCR warning | Banner explaining it, e.g. "The headline may sit under Instagram's top bar", with **Fix text placement**. That runs an edit asking to move the text into the band |
| Edit failed | The current image stays. Error strip with Retry |

### 1.8 Brand kit tab [R7 D1, D3, D4, D6, R10 D5, D6]

The kit outside setup, with the same fields, controls and provenance badges
as §1.4.
- Read-only by default, with **Edit**. **Save** updates the kit and bumps
  `kit_updated_at`, and `kit_status` stays `approved`.
- After a save, if the brand has ready, unapproved ads made before the edit,
  one line offers: "N ready ads were made with the old kit. Regenerate them?"
  - **Regenerate** starts one regenerate job per ad and skips any that are
    approved or updating.
  - It is never automatic. Approved ads never change.
- **Refresh from site**:
  - It re-runs the branding and inferring steps of research (Firecrawl plus
    the `research` model). It doesn't touch the catalog.
  - It shows a per-field diff (old → new) to accept one by one.
  - Fields with provenance `user` are listed as "kept (you edited this)" and
    never overwritten.
  - Nothing is saved until **Apply**.
- **Brand notes**: the brand's standing notes (all brand-wide), each with
  Archive.
- **Saved artifacts**: one row per active artifact: name, summary pills (goal
  preset, offer text and code with end date, "N variations", preferred
  angles, "N rules"), "Used on N products" (distinct products of its runs),
  **Edit** (same fields as the composer, plus rules as a list) and
  **Archive**. **+ New artifact** opens the same form empty.
- **Delete brand** (#184): last on the tab, a line saying what goes with it
  and a destructive **Delete brand** button. The confirm dialog names the
  brand and says "This deletes N ads (M approved) with their images, and the
  brand's products, runs, notes and artifacts. This can't be undone."
  Confirming deletes the `brands` row (every table below it cascades) and the
  brand's files in `ad-images` (every ad version's image and the uploaded
  logo), then goes to Home. Refused with "An ad is still being drawn. Try
  again when it's done." while any of its ads has a queued or running job.

### 1.9 Ads tab (`?view=ads`) [R10 D1]

Every ad of the brand, newest first. It replaces the R7 Approved tab.
- **Header**: **Select** (multi-select for download), **Download (.zip)**
  (the selection, else every approved ad shown), and **Create ad** (opens the
  pick-a-product sheet, §1.4b).
- **In progress** [#211] (only while the brand has open runs), above the
  filters: one row per run that is `briefing`, `review`, or `generated` with
  any ad still queued, drawing or checking text, newest first. Each row has
  the product's packshot and title, the run label, and its state:
  - "Writing briefs…" with **Open** (run `briefing`) [#273]
  - "Check briefs · 3 ads" with **Open** (run `review`)
  Both go to the run view (§1.5a) from **Open** or a click on the row,
  back link "← Ads"
  - "Generating 2/3" (ads drawing): no button; the ads are in the grid
  At most 5 rows show; **Show all (N)** expands the rest. Rows leave as runs
  finish, are discarded, or their ads are all drawn or failed. Drafts are
  not ads, so they never count in the status pills.
- **Filters**: status pills **Approved** (default when anything is
  approved) · **To review (N)** (default otherwise) · **Rejected** · **All**,
  and menus for **Product**, **Angle** and **Artifact**.
- **Cards** (§1.6) add the product name and "<angle> · v<n>", plus
  " · <artifact name>" when the run used one.
- Clicking a card opens the drawer (§1.7) with **Open product**.
- **Empty**: "No ads yet. Pick a product to generate your first set of
  on-brand ads." with **Create ad**.

## 2. Pause points and the feedback loop

### 2.1 The two pauses

| # | Where | Mechanism | Resumes when |
|---|---|---|---|
| 1 | After research | The kit screen (§1.4) is shown by the workspace while `kit_status = 'draft'`. **Confirm brand kit** is a server action; nothing else can start until it's done [R10 D7] | The user clicks Confirm brand kit |
| 2 | After brief writing, per run | `generateAds` in the run session has `toolApproval: 'user-approval'` [R4 §5]. The run view (§1.5a) renders the brief editor and answers with `addToolApprovalResponse` | The user clicks Generate (approve) or Cancel (deny) |

Each run has its own chat, so pause 2 is per run: any number of runs can wait
at once [R10 D4]. `useChat` resumes with `sendAutomaticallyWhen` covering
approval responses. Approvals are signed with
`experimental_toolApprovalSecret`, so a client can't forge one [R4 §5].

Two smaller pauses: `proposeStandingNote` and `saveArtifact` use
`toolApproval` (§2.3, §4.2). `askUser` (no `execute`) is how the agent asks a
clarifying question with quick-reply options, in either session.

### 2.2 Feedback routing (agent decides) [D1.5, R10 D2]

Feedback on an ad is typed into that ad's session (drawer). The session is
bound to the ad, so there is no attaching: every turn gets the ad's current
brief, version and run settings in its instructions.

The chat model routes each piece of feedback by these rules, which are in its
instructions with examples:

| Feedback | Route | Tool | Image model |
|---|---|---|---|
| Local change: headline or CTA text, colour, light, "warmer", "less busy background", remove an object | **Edit** the current image | `editAd` | The model that made the current version [D1.5] |
| Concept change: a different scene, angle, pose or lead message ("show it in use", "lead with the sale") | **Rewrite the brief and regenerate** | `regenerateAd` | Generate model (Sunburst) |
| A rule: "never…", "always…", "for all ads…" | **Propose a standing note** (and also fix this ad if the user asked) | `proposeStandingNote` | n/a |
| Unclear ("make it pop") | **Ask** with 2-3 concrete options | `askUser` | n/a |
| About other ads ("make all of them warmer") | Says it can only change this ad here, and offers a standing note if it's a rule | n/a | n/a |

Every piece of feedback on an ad is stored in `feedback` with the route taken.
The version it produced points back to it (§3.2).

Direct field edits (headline or CTA in the drawer) skip the agent and always
take the edit route [D1.5].

In the **run session**, feedback is about the briefs, not images: the agent
changes briefs with `reviseBriefs` (§4.2). A rule there ("never say wild")
is also proposed as a standing note.

### 2.3 Standing notes [D1.5, R10 D6]

When feedback is general, the agent calls `proposeStandingNote` with the note
text and a kind. Notes are always brand-wide.

- **Kind**:
  - `avoid`: a word or claim. Confirming it adds it to the kit's `voice.avoid`.
  - `rule`: a style or content rule, for example "no dark backgrounds".

The approval card reads: "Save this for all future ads? 'Never say grip' ·
Brand-wide", with Save and Don't save. Approving saves it as an active note.
The user's message it came from is stored in `feedback` with route
`standing_note`, and the note's `feedback_id` points to it (E9).

Direction for one run or one artifact ("for the holiday ads, more playful")
is the run's or the artifact's `rules`, not a note.

**How notes and rules reach later generations**
- The brief-writing prompt lists every active brand note, the kit's
  `voice.avoid` and the run's `rules` as hard rules.
- Code rejects any brief whose headline or CTA contains an avoid term
  (case-insensitive, whole word). It asks the brief model to rewrite that
  brief once, and if it still fails, the card is flagged in the brief editor.
- The image prompt includes every active `rule` note and the run's `rules`
  under "Rules".
- Notes never change existing ads. The confirmation says: "Applies to new
  briefs and images. Existing ads stay as they are; regenerate one to apply
  it."
- Notes are listed in the Brand kit tab (§1.8), each with Archive.

### 2.4 Runs, More angles and Make another [R10 D1, D4]

- A **run** (`ad_runs`) is one Create ad on one product: its settings
  snapshot, its optional artifact, its chat, its briefs and its ads.
- **Run status** (`run_status`): `briefing` (agent writing) → `review`
  (pause 2 waiting) → `generated` (Generate approved), or `cancelled`
  (**Discard run**, or a phantom, below). A failed brief write leaves `review` with the
  editor's Retry. Set by the tools in §4.2; Realtime drives the product
  cards' status pills and the In progress rows (§1.5, §1.9).
- **A run never stays `briefing`** [#191]. Two ways out, both to `review`
  with no briefs, which the editor shows as the product with Retry (the
  failed-write path):
  - when a run session's turn ends (saved or errored) and the run is still
    `briefing`, so the turn didn't call `writeBriefs` (a text-only reply,
    or the chat model and its fallback both failed);
  - the **stale rule**: a `briefing` run whose row and newest chat message
    are both older than `LIMITS.run.briefingStaleMs` (330 s; a turn can't
    outlive the route's 300 s) has no live turn. `sweepStaleBriefing(brandId)`
    runs when the brand's live data loads (with the job sweep, §5.3), which
    feeds every In progress list, and on each poll of the run's session panel.
- **A phantom run is cancelled** [#273]. A `briefing` run whose chat has no
  message at all, older than `LIMITS.run.phantomMs` (60 s), never had its
  first message sent (a double submit, a tab closed right after Write
  briefs). The same sweep sets it `cancelled`, silently: the user never
  asked it anything. The sweep is one read of the brand's `briefing` runs
  older than 60 s with their chats' message times; updates only if any.
- **No double submit** [#273]. Write briefs locks from the first click until
  the run view opens. `startRun` also returns the product's run made in the
  last `LIMITS.run.duplicateWindowMs` (10 s) from the same parent that is
  still `briefing` with no chat message, instead of making a second one.
- In pause 2 the run stays `review` while the user keeps talking, and
  becomes `cancelled` with **Discard run** (beside Generate). There is no
  separate Cancel: chatting doesn't need the approval denied first.
- **More angles** and **Make another** each start a new run (`startRun` with
  `parentRunId`, the same settings, and `excludeAngles`). `briefs.set_no` is
  per product: one more than the product's highest.
- Applying a saved artifact copies its fields into the run; the run keeps
  `artifact_id` for the Ads tab filter and the zip.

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
  ├─< ad_artifacts
  └─< ad_runs >─ products            (optional artifact_id → ad_artifacts)
        ├─1:1─ chats (run session) ─< chat_messages
        └─< briefs ─< ads ─< ad_versions (parent_version_id → ad_versions)
                       ├─1:1─ chats (ad session)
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
| `research_step` | `research_step` | Drives the checklist in §1.3 |
| `research_error` | text null | Plain-language reason |
| `research_warnings` | text[] | E.g. "firecrawl_skipped" |
| `catalog_synced_at` | timestamptz null | Last full read of `products.json`: research, or the 24 h re-read on the Products tab (§1.4a) [R7 D6] |
| `research_claimed_at` | timestamptz null | Set when the research route claims a run (§5.4) [R10 D3] |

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
| `default_cta` | text | ≤ 20 chars |
| `set_aside` | jsonb | `[{ text, reason }]`: time-limited promotions the research model left out |
| `provenance` | jsonb | `{ <field>: { source: 'scraped'\|'inferred'\|'user'\|'missing', url?, quote?, at } }`. `quote` (one-liner, audience): the site text research based the field on, checked to be in the merchant's text |
| `sources` | jsonb | Raw research inputs (meta description, Firecrawl `branding` and `json`), kept for debugging and re-inference. `suggested_products` (`[{ product_id, reason }]`) feeds Suggested to start [R10 D9] |
| `research_model` | text | The model id that actually wrote the kit (primary or fallback) |
| `confirmed_at` | timestamptz null | Set by pause 1: the time of first approval |
| `kit_status` | `kit_status` | `draft` until the first Confirm, then `approved` for good. Decides whether the workspace shows the kit screen (§1.4) or the tabs [R7 D8, R10 D7] |
| `kit_updated_at` | timestamptz null | Set to `confirmed_at` on first approval and bumped by every save in the Brand kit tab (§1.8). Versions created before it are "older kit" [R7 D4] |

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
| `page_copy` | jsonb null | `{ description, benefits: text[], image_alts: text[], source: 'firecrawl'\|'shopify', fetched_at }` from a Firecrawl scrape of the product page plus alt text from `/products/<handle>.js`, fetched once when the product is first used in a run. `source: 'shopify'` (Firecrawl failed, description from `body_html`) is retried on the next brief run |
| `published_at` | timestamptz | From Shopify, used for "new" |

**`ad_artifacts`** [R10 D5]: saved artifacts, reusable Create ad settings.

| Column | Type | Notes |
|---|---|---|
| `brand_id` | uuid | |
| `name` | text | Unique among the brand's active artifacts |
| `goal_preset` | text null | launch, sale, seasonal or evergreen [R9 D6] |
| `goal` | text null | |
| `offer` | jsonb null | `{ text, code?, ends_at? }` |
| `ideas_count` | smallint | Default 3, 1–6 |
| `preferred_angles` | `ad_angle[]` | Default `{}`. Used first, in order, when writing briefs |
| `rules` | text[] | Default `{}`. Extra direction for brief and image prompts |
| `archived_at` | timestamptz null | Soft delete. Archived ones leave the composer; exports still show the name |

**`ad_runs`** [R10 D1, D4]: one Create ad on one product. Internal; shown
only as the "Run · …" label.

| Column | Type | Notes |
|---|---|---|
| `brand_id`, `product_id` | uuid | |
| `artifact_id` | uuid null | FK → `ad_artifacts`, on delete set null |
| `parent_run_id` | uuid null | The run a More angles or Make another came from |
| `status` | `run_status` | §2.4 |
| `goal_preset`, `goal` | text null | Snapshot |
| `offer` | jsonb null | Snapshot `{ text, code?, ends_at? }`. The `offer` angle is allowed only when it has text [D1.7] |
| `ideas_count` | smallint | 1–6 |
| `preferred_angles` | `ad_angle[]` | Snapshot |
| `rules` | text[] | Snapshot |
| `reference_image_url` | text null | The composer's photo; briefs copy it |
| `exclude_angles` | `ad_angle[]` | More angles / Make another |
| `direction` | text null | The user's own words for the run's briefs, saved by `writeBriefs` when it gets them (#226). Later brief sets, every rewrite of the run's briefs and the ad chat see it |
| `placement` | text, default `'website'` | `'website'` or `'instagram'` (§6.3, #231): the image layout, the OCR band and the warning wording. Copied into each version's `brief_snapshot.placement` |

**`briefs`**: one per ad concept. Mutable; ad versions keep a snapshot.

| Column | Type | Notes |
|---|---|---|
| `brand_id`, `run_id`, `product_id` | uuid | |
| `angle` | `ad_angle` | |
| `headline` | text | ≤ 40 chars |
| `cta` | text | ≤ 20 chars, ≤ 4 words |
| `show_price` | boolean | The price text itself is formatted in code |
| `scene` | text | ≤ 700 chars |
| `reference_image_url` | text | The packshot chosen in code (§4.4) |
| `status` | `brief_status` | |
| `set_no` | int | Per product: one more than the product's highest [R10 D1] |
| `model` | text | The model id that wrote it |

**`ads`**: one card in the library. Holds the live state that the UI subscribes
to.

| Column | Type | Notes |
|---|---|---|
| `brand_id`, `run_id`, `brief_id`, `product_id` | uuid | |
| `status` | `ad_status` | The state of the latest job |
| `status_changed_at` | timestamptz | For the elapsed-time label |
| `current_version_id` | uuid null | FK → `ad_versions` |
| `approved_version_id` | uuid null | Set means approved and locked [D2.3] |
| `approved_at` | timestamptz null | |
| `rejected_at` | timestamptz null | Set by Reject, cleared by Restore. Never set together with `approved_version_id` [R8 D1] |
| `warning` | text null | OCR miss after two tries (§4.4) |
| `error` | text null | Plain-language reason of the last failure |

**`ad_versions`**: one row per image that ever became visible. Append-only
[D1.5].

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
| `instruction` | text null | The edit instruction (also covers direct field edits) |
| `image_path` | text | `{owner_id}/{ad_id}/{version_id}.png` in `ad-images` |
| `image_url` | text | Public URL |
| `width`, `height` | int | As returned by the model |
| `ocr` | jsonb | `{ headline: {text, exact, box}, cta: {…}, in_safe_band, attempts }` |
| `cost_usd` | numeric(10,4) | From Gateway generation info |
| `latency_ms` | int | |

**`feedback`**: everything the user said about an ad, and how it was routed.

| Column | Type | Notes |
|---|---|---|
| `brand_id` | uuid | |
| `ad_id` | uuid null | Null for feedback given in a run session |
| `text` | text | |
| `route` | `feedback_route` | |
| `source` | text | `'chat'` \| `'field'` (direct headline or CTA edit) |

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

**`chats`** [R10 D2]: `brand_id`, and exactly one of `run_id` (the run
session, unique) or `ad_id` (the ad session, unique). **`chat_messages`**: `chat_messages` has
`chat_id`, `message_id` (text, from `createIdGenerator`), `role`, `parts`
(**`json`, not `jsonb`**, to keep key order for prompt caching [R4 §5]) and
`metadata` (json).

**`ai_calls`** [#194]: one row per model call, for cost, cache and
prompt-version reports (#82) and evals. Written by the server with the
secret key, after the call, never on the user's path: a failed write is
logged and dropped. Every call site writes: research (both attempts), brief
writing and its one rewrite, brief rewrites (agent revise, regenerate,
editor Rewrite), OCR, every image generate and edit attempt, and every step
of a run or ad session turn. Firecrawl's own extraction model is not ours
and isn't recorded.

| Column | Type | Notes |
|---|---|---|
| `skill` | text | `research` \| `briefs` \| `brief_rewrite` \| `ocr` \| `image_generate` \| `image_edit` \| `run_agent` \| `ad_agent` |
| `prompt_version` | text | `PROMPT_VERSIONS[skill]` (`src/lib/ai/prompt-versions.ts`), e.g. `briefs@1`. Bumped in the PR that changes what that model is told |
| `model_requested` | text | The role's model (§6.1) |
| `model` | text | The model that answered or failed. Differs from `model_requested` on a fallback attempt |
| `provider`, `generation_id` | text null | From `providerMetadata.gateway` when reported |
| `step` | int null | Session turns: step number within the turn |
| `brand_id`, `run_id`, `ad_id`, `job_id`, `chat_id` | uuid null | Trace ids; `on delete set null` so deleting a run keeps what it cost |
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
| `run_status` | `briefing`, `review`, `generated`, `cancelled` [R10 D1, §2.4] |
| `brand_status` | `researching`, `needs_confirmation`, `ready`, `research_failed` (where research is; kit approval is `kit_status`) |
| `kit_status` | `draft`, `approved` [R7 D8] |
| `research_step` | `detect`, `catalog`, `branding`, `inferring`, `suggesting`, `done` |
| `brief_status` | `proposed`, `approved`, `discarded` |
| `ad_angle` | `offer`, `problem-solution`, `social-proof`, `lifestyle`, `gift`, `feature` |
| `ad_status` | `queued`, `generating`, `checking_text`, `ready`, `failed` |
| `version_kind` | `generate`, `edit`, `regenerate` |
| `job_kind` | `generate`, `edit`, `regenerate` |
| `job_status` | `queued`, `running`, `succeeded`, `failed` |
| `feedback_route` | `edit`, `regenerate`, `standing_note`, `clarify` |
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

**Kit and run transitions** [R7 D8, R10 D1]
- Kit: `draft → approved` on the first Confirm. A save in the Brand kit tab
  keeps `approved` and bumps `kit_updated_at`. It never returns to `draft`.
- Run: `briefing → review → generated`, or `review → cancelled` (§2.4).
- Artifact: active (`archived_at` null) → archived.

### 3.4 Realtime

These tables are in the `supabase_realtime` publication. The browser
subscribes to `postgres_changes` with a row filter. Realtime respects RLS, so
each visitor only receives their own rows.

| Table | Filter | Events | Columns the UI reacts to |
|---|---|---|---|
| `ads` | `brand_id=eq.{id}` [R10 D10] | INSERT, UPDATE | `status`, `status_changed_at`, `current_version_id`, `approved_version_id`, `rejected_at`, `warning`, `error` |
| `ad_runs` | `brand_id=eq.{id}` | INSERT, UPDATE | `status` (product cards' status pills, §1.4a; In progress rows, §1.5, §1.9) |
| `brands` | `id=eq.{id}` | UPDATE | `research_status`, `research_step`, `research_warnings` |

`ad_versions` is not subscribed: when an ad's `current_version_id` changes,
the client refetches that ad [R10 D10].

Everything else (briefs, kit, notes) is read on navigation and after the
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

## 4. Agent and tools

### 4.1 The chat route and sessions [R10 D2]

There are two kinds of chat, each a row in `chats` (§3.2):
- **Run session**: `chats.run_id` set. Created by `startRun` with the run.
- **Ad session**: `chats.ad_id` set. Created on the ad's first message: the
  drawer posts `{ adId, message }`, and the route finds the ad's chat or
  creates it (`chats.ad_id` is unique), then runs the turn as for
  `{ chatId, message }`.

**`startRun(input)`** (server action): `{ brandId, productId, artifactId?,
parentRunId?, settings?, referenceImageUrl?, excludeAngles?, ideasCount? }`,
where `settings` is the shared run settings (`goalPreset, goal, offer,
ideasCount, preferredAngles, rules`). Without `settings` the run copies the
parent run's, else the artifact's, else the defaults; `ideasCount` alone
overrides the variations of what it copies (Make another: 1). It checks the kit is confirmed, the
product is the brand's and the reference photo is one of the product's, inserts
`ad_runs` (`status = 'briefing'`) and its chat, and returns `{ runId, chatId }`.
A product's run made in the last 10 s from the same parent, still `briefing`
with no chat message, is returned instead of a new one (§2.4, #273).
The browser then sends the first message to the session: the user's text,
else "Write the briefs." If the chat insert fails the run is deleted.

`POST /api/chat` (route handler, `maxDuration = 300`), body `{ chatId,
message }`:
- Loads the chat (RLS: only the visitor's), its kind and its subject: the
  run with its product and briefs, or the ad with its current brief, version
  and run settings.
- Runs `streamText` with the **chat model** and the tool set for that kind
  (§4.2), stopping after 12 steps.
- `instructions` is built per request and per kind:
  - the role and rules (run: brief writing and revising; ad: the routing
    table in §2.2)
  - the brand kit summary, `kit_updated_at`, active brand notes, and the
    run's settings and rules
  - run session: the product (title, price, page copy summary) and the run's
    briefs; ad session: the ad's angle, headline, CTA, scene, version list
    and review state
- Tool arguments never carry a run or ad id: the route binds the tools to the
  chat's subject, so a session can't touch another run or ad.
- Falls back once to `MODELS.textFallback` via the Gateway's `models`
  option when the chat model fails before answering; the server logs the
  model that answered when it isn't the chat model [#191].
- After the turn, a run still `briefing` moves to `review` (§2.4).
- **Status-gated tools** [#193]: `prepareStep` sets each step's
  `activeTools`, and a forced `toolChoice` where the next step is fixed,
  from the run's status (re-read before every step except the first of a new
  user message, since an approved call runs before step 0 and can move it)
  and the calls made earlier in the turn. Rule: force the next step, but
  don't hide a tool whose own refusal explains the state. Haiku calls hidden
  tools anyway and then can't say why they failed (agent eval, #192). The
  tools keep their own status checks. One exception, for order: brief
  changes run before any approval-gated tool in a turn [#220], because an
  approval pauses the turn and a note proposed before the write left the
  cards with no Generate.
  - Run `briefing`: the first step offers only `writeBriefs`
    (`toolChoice: required`). A hidden tool the model calls anyway is
    refused by the SDK: nothing runs and the panel shows nothing. If the
    status hasn't moved after the write, only `askUser`.
  - Run `review`, after a successful `writeBriefs` or a `reviseBriefs` that
    rewrote a brief, with briefs waiting: the next step must call
    `generateAds`, with `proposeStandingNote` allowed in the same step. If
    the model tried a note in the hidden write step, that step forces
    `proposeStandingNote` instead (with `generateAds` alongside) and adds a
    system line saying the note didn't run.
  - In the request that answers Pause 2 with Cancel: no brief tools.
  - Otherwise every tool, in every status; only a second `generateAds` in
    one turn is hidden.
  - Ad session: every tool until `editAd` or `regenerateAd` starts a job in
    this turn, then neither (one change per turn). A locked ad gets the
    tool's own refusal ("Unapprove it to make changes").
- `repairToolCall`: an `askUser` with more than 3 options keeps the first
  three instead of failing the schema [#203].
- In production the turn fails closed (500) when `AI_APPROVAL_SECRET` is
  missing, before anything is saved [#88]; local dev only warns.
- Saves `UIMessage[]` to `chat_messages` in `onEnd`, and calls
  `result.consumeStream()` and drains a teed copy in `after()`, so the turn
  finishes and saves even if the tab closes [R4 §5].
- Anthropic prompt caching is set explicitly on the instructions block
  [D1.8]. Each step's cache reads are stored in
  `ai_calls.cached_input_tokens` (§3.2), so whether it takes effect is measurable.
- Resumable streams (Redis) are out of scope. Anything long-running is
  persisted to the database instead.

### 4.2 Tools

Model roles are named as in §6.1. **Text fallback** means: on a Gateway 429,
a 5xx or a timeout, the same call is made once with `textFallback` [D1.8]
(`researchFallback` for research, `briefsFallback` for briefs, §6.1).

**Run session**

| Tool | Input | Output | Model | Pause | Failure behaviour |
|---|---|---|---|---|---|
| `writeBriefs` | `{ count?, excludeAngles?, direction? }` (count defaults to the run's; `direction` is the user's own words, e.g. the composer's "Tell the agent what you want") | `{ briefIds[], angles[], error? }` | `briefs` (+ text fallback) | none | Writes the run's briefs for its one product from the run settings (offer, goal, rules, preferred angles, reference photo). A `direction` is saved on the run (`ad_runs.direction`); without one, the run's saved direction is used [#226]. Code checks (§4.3) reject a bad brief, and the model rewrites it once. On failure: `error`, run stays `review` with Retry. Sets the run `briefing` → `review` |
| `reviseBriefs` | `{ changes: [{ briefId, instruction }] }` | `{ revised: [{ briefId, angle, headline, cta, scene }], refused: [{ briefId, error }] }` | `briefs` (+ text fallback) | none | Rewrites the named briefs of this run with the instruction (the R9 `rewriteBrief` path, mode `revise`: untouched fields stay word for word; the angle stays unless the instruction asks for another message, and never takes a sibling's angle), same checks. Briefs not in this run, or no longer `proposed`, are refused |
| `generateAds` | `{}` | `{ adIds[], summary }`, returned straight away | none (starts jobs) | **Pause 2** (`toolApproval: 'user-approval'`) | Reads the run's `proposed` briefs after approval (the editor may have changed them). Checks the daily limit (§6.4) before creating anything. Sets the run `generated`. If starting a job fails, that ad is `failed` with Retry and the rest go ahead |
| `saveArtifact` | `{ name, goalPreset?, goal?, offer?, ideasCount?, preferredAngles?, rules? }` | `{ ok, artifactId }` | none | `toolApproval` ("Save artifact '<name>' for future products?") | Omitted fields take the run's settings. A run with no artifact gets this one as its `artifact_id`. Duplicate active name: `ok: false`, the agent asks for another name |
| `proposeStandingNote` | `{ text, kind }` | `{ ok, noteId, appliesTo }` | none | `toolApproval` | An `avoid` text over 4 words or with sentence punctuation fails the schema, before any card, with an error steering to a bare term or `kind: "rule"`. Denied: the agent asks how to change it. A standalone note doesn't revise the current briefs unless the user asks; when they ask for both, `reviseBriefs` and the note go in one step |
| `askUser` | `{ question, options[] }` (2-3 options) | Client output: `{ answer }` | none | Pause (no `execute`) | n/a |

**Ad session**

| Tool | Input | Output | Model | Pause | Failure behaviour |
|---|---|---|---|---|---|
| `editAd` | `{ instruction, feedbackText, headline?, cta? }` (E8) | `{ jobId }` | The image model that made the current version | none | Refused if the ad is approved ("Unapprove it first") or a job is running. Refused if `instruction` quotes a new headline or button text that `headline` / `cta` doesn't carry, with an error telling the agent to pass it [#89]; otherwise the edit's text check expects the old words and the retry undoes the edit. Job failures as in §4.4 |
| `regenerateAd` | `{ feedbackText }` | `{ jobId, brief }` | `briefs` rewrites the brief with the feedback and the run's settings (+ text fallback), then the generate model | none | If the brief rewrite fails, the agent says so and the ad is unchanged. Image failures as in §4.4 |
| `proposeStandingNote` | `{ text, kind }` | as above | none | `toolApproval` | as above |
| `askUser` | `{ question, options[] }` (2-3 options) | Client output: `{ answer }` | none | Pause (no `execute`) | n/a |

Removed [R10 D3, D7, D8]: `researchStore` (research runs from its own route,
§5.4), `confirmSetup` and `addProducts`.

Not agent tools, only direct server actions: `startRun`, Confirm brand kit,
approve, unapprove, reject, restore, restore a version, edit the headline or
CTA field (starts the same edit job as `editAd`), retry a failed ad, the brief
editor edits, Generate when the approval can't be answered in the
chat (below), artifact create/edit/archive, downloads, the Brand kit tab's
save, Regenerate and Refresh from site. Approving is a human act, so the agent
can't approve [D2.3]. The agent never edits the kit either [R7 D9].

Generate or Cancel while the run session has newer messages after the waiting
approval: the SDK can't resume an older approval, so a server action does the
same work and adds a short message to the session saying what happened (the
R9 `generateFromEditor` path, scoped to the run).

### 4.3 Research and brief details

**Research steps** (`runResearch`, started by the research route, §5.4)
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
   - The same call picks 3 products with a one-line reason each, saved to
     `brand_kits.sources.suggested_products` [R10 D9].
5. Save the kit with provenance, set `research_status = needs_confirmation`,
   and return.

`detectStore` and `fetchCatalog` live behind one interface, so a
Firecrawl-only path can be added later (#24) [D1.3].

**Brief writing** (one product per call)
- Before writing, the product page is scraped once with Firecrawl into
  `products.page_copy`, and `/products/<handle>.js` adds image alt text
  [D1.3]. If Firecrawl fails, the model gets the Shopify title, tags and
  `body_html` instead, and is told the copy is thin.
- The brief's reference photo (the run's photo, else the variant packshot)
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
- `preferred_angles` from the run are used first, in order; the model picks
  the rest.
- Checks in code (any miss gets the one rewrite):
  - all angles distinct
  - `offer` allowed only if the run has offer text
  - `social-proof` allowed only if the kit has proof points
  - length limits
  - no avoid terms
  - scenes not too similar (R9-5)
  - copy lint in the headline and CTA [#226]: no currency amount, price,
    discount percentage or promo code (the price line and offer are drawn
    by code); no stock hype ("game-changer", "revolutionary"…); no brand
    sample line copied word for word; a CTA with at least one word
- The `scene` is a four-part art direction [#226]: shot framing, lighting,
  a brand-anchored surface and palette, and clean negative space for the
  headline (top) and CTA (lower middle). Each brief in a set uses its own
  shot type and lighting mood, and its scene acts out its headline.

**Brief rewrites** (`rewriteBrief`, one brief) take a mode per caller [#226]:
- `revise` (run chat's `reviseBriefs`): change only what the instruction
  asks; other fields stay word for word. The angle stays unless the
  instruction asks for a different message.
- `regenerate` (ad chat's `regenerateAd`): a new visual concept for the same
  message; headline and CTA stay unless the feedback is about them.
- `fresh` (the editor's Rewrite): a new execution of the same angle, with a
  new headline, CTA and scene.
- `photo` (the brief card's photo picker and the drawer's Change photo,
  #267): only the scene, rewritten to fit the new photo (its people and
  variant), which the model sees. Angle, headline, CTA and show price are
  copied from the current brief in code whatever the model returns, so only
  the scene is checked (limits, avoid, sibling similarity). A run where the
  model couldn't see the photo counts as a miss.
Every mode gets the run's `direction` and the scenes of the product's other
briefs in the run. In code, inside the one rewrite: the new scene must not be
too similar to any of theirs, and in `revise` a changed angle must not be one
another proposed brief of the run already has.
- `price_text` is formatted by code, never by the model: "$27.99 (was
  $39.99)" when on sale, otherwise "$42.99" [S3].

### 4.4 Image generation, check and failure policy

**Generation**
- The reference image is the product's first available-variant packshot
  (`kind = 'packshot'`), fetched from the Shopify CDN with `&width=2048`. GIFs
  are excluded [S1]. Lifestyle photos aren't sent in v1 (S2: one reference
  was as good as three).
- The prompt holds:
  - the brief scene
  - the exact headline and CTA in quotes
  - the price text if shown
  - the kit's colours, `imagery_style` and voice adjectives
  - the active `rule` notes
  - studio art direction (one focal point, soft directional light, natural
    contact shadows) and product fidelity (exact shape, colours, print and
    details from the packshot, unobstructed) [#231]
  - the run's **placement** layout (§6.3), in pixel terms of the model's own
    output size. S2 found placement misses partly came from vague wording.
    - `website`: a three-band editorial layout inside a clean 6% margin:
      headline at 8-28% of the height, the hero product at 26-70%, then the
      optional price line and a high-contrast rounded-pill CTA at 70-84%,
      with the button's bottom edge above 86%. Sunburst lands 2-3 points
      below the stated limit, so buttons end at about 87-92%, clear of the
      94% band limit by more than OCR box jitter (`image_generate@3`, #232).
    - `instagram`: S2's zones (headline 15-35%, button 45-63%, the price just
      above the button) inside the Stories/Reels band and left of the rail.
- Call settings come from `IMAGE_MODELS` in §6.2. Each image call has a 120 s
  abort timeout and SDK `maxRetries: 2`. Any `warnings` are logged into
  `jobs.attempts`.

**Edit**
- The current version's image plus the instruction: "Change only X. Keep the
  exact product, layout, lighting and every text the instruction doesn't
  change", plus the placement's band; on a website ad the button's bottom
  edge stays above 86% (`image_edit@3`, #231, #232).
- A headline or CTA change is the instruction "Change only the headline to
  '<new>'" [D1.1].

**OCR check** (after every generate, edit and regenerate) [D1.1]
- The `ocr` model returns the text it reads with bounding boxes, as
  structured output.
- Code compares the result (`src/lib/jobs/ocr-compare.ts`):
  - Headline and CTA must match exactly (case and punctuation; curly and
    straight apostrophes count as equal).
  - When the brief shows the price, the price line (formatted in code,
    §4.3) must match exactly too, under the same rules [#83].
  - All text boxes must sit inside the placement's safe band (§6.3). The
    rail check and the Instagram wording apply to Instagram ads only. A box
    the model can't have meant (an edge outside 0-100%, or edges in the
    wrong order) is skipped by the band check, not counted as a miss [#245].
  - No other text: a block that isn't the headline, CTA or price (text on
    the product itself is read apart and ignored) is "extra text". A piece
    of an expected line (a headline split over two blocks, the "(was …)"
    part of a sale price) is not extra; its own field's check reports it
    [#83].
- On a miss, generate or edit **once more**. The prompt names the problem
  ("the headline was above the top margin", "the CTA read 'Shop Nw'", "the
  price line read '$27.99' instead of exactly '$27.99 (was $39.99)'", "extra
  text 'Free shipping' appeared").
- If the second try also misses, keep the better result by a strict order:
  exact headline > exact price > exact CTA > in the band > no extra text,
  each worth more than everything below it [#83]. Mark the ad `ready` with a
  `warning` naming the first miss in that order ("The price may not read
  exactly as written.", "The image may show text that isn't in the
  brief."). The drawer then offers **Fix text placement**, whose edit also
  fixes the price line and removes extra text (`image_edit@4`).
- `ad_versions.ocr` stores `price` (null when hidden) and `extra_text`.
  Rows from before #83 have neither, and those checks count as passed.
- If the OCR model itself fails: try the text fallback. If that fails too,
  mark the ad `ready` with the warning "Text not checked".

**Failure matrix (per ad, never blocks other ads)**

| Failure | Generate / regenerate | Edit |
|---|---|---|
| Gateway 429 or 5xx after the SDK's 2 retries | Run once on `imageFallback` (Nano Banana) [D2.6]. The version records that model, so later edits use it | Fail. Don't switch models, so an edit never changes the look [D1.5]. "The image model is busy. Try again in a minute." Retry |
| Refusal (content filter, `NoImageGeneratedError` with no retryable cause) | Run once on `imageFallback`. If that also refuses, fail: "The image model declined this brief." **Rewrite brief** opens the drawer feedback with a suggestion | Fail: "The image model declined this edit." The current image stays |
| Timeout (120 s per call) | Counts as a 5xx | Same as a 5xx |
| OCR miss twice | `ready` with a warning (above) | Same |
| Storage upload fails | Retry the upload once. Then fail: "Couldn't save the image." The image is lost; Retry regenerates | Same |
| Job never finishes (process killed, deploy) | Stale sweep marks it failed: "This took too long." Retry (§5.3) | Same, and the current image stays |
| Time budget almost spent (§5.2) | Finish with the best result so far, or fail with Retry | Same |

## 5. Background jobs [D1.6, D2.5]

### 5.1 How a job starts

1. The caller (`generateAds`, `editAd`, `regenerateAd`, or a server action such
   as a field edit or Retry) inserts a `jobs` row (`queued`). It sets the ad's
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
   - `ocr`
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
- It runs when a product page or the Ads tab loads, and at the start of every new job for
  that owner.
- A lost job becomes a failed card with Retry. Nothing gets stuck in
  "Drawing…" forever.
- `runAdJob` is written as idempotent phases that pass data along, so moving
  to Workflow SDK later (each phase a `'use step'`) doesn't change its logic
  [D2.5].

### 5.4 Research runs from its own route [R10 D3]

- `startBrand` creates the brand (`research_status = 'researching'`), claims
  and starts research itself (the same `claimAndRunResearch` the route uses,
  so closing the tab right after submitting doesn't stop it), and opens the
  workspace. The workspace, whenever it shows a `researching` brand, sends
  `POST /api/brands/[brandId]/research` (the visitor's session; RLS
  applies). Retry resets the brand with `retryResearch` and sends the same
  request. The claim below makes repeats (a reload, two tabs) harmless.
- The route (`maxDuration = 300`) claims the run with a conditional update:
  set `brands.research_claimed_at = now()` where `research_status =
  'researching'` and `research_claimed_at` is null or older than 5 minutes. A
  duplicate request claims nothing and returns 200. `retryResearch` clears
  `research_claimed_at`. The route then drains `runResearch` inside `after()`
  and returns `202`.
- `runResearch` already writes each step to `brands.research_step`, which
  drives the checklist through Realtime (§1.3). Its yielded progress is
  discarded.
- It takes about 60-90 s, within the route's 300 s.
- If the instance dies, the brand stays `researching` with an old
  `updated_at`. The workspace treats that as failed after 5 minutes and
  offers Retry (unchanged).

## 6. Config

All in `src/lib/config.ts`, server-only except the limits the UI shows.

### 6.1 Model roles (one constant each) [D1.2, D1.8, D2.6, D2.7]

```ts
export const MODELS = {
  research:      'anthropic/claude-fable-5.2',
  briefs:        'anthropic/claude-sonnet-5.5',
  chat:          'anthropic/claude-haiku-5.5',
  ocr:           'anthropic/claude-sonnet-5.5', // Haiku after #245, back to Sonnet since #249
  textFallback:  'openai/gpt-6-luna',
  researchFallback: 'openai/gpt-6.2-astra',
  briefsFallback: 'openai/gpt-6.2-astra',
  imageGenerate: 'openai/gpt-image-2.6-sunburst',
  imageFallback: 'google/gemini-nano-banana-2.1',
  // Off in v1. Switches on only if #22's cross-model edit test passes [D1.5]:
  imageEditCrossModel: null as string | null, // candidate: 'google/gemini-nano-banana-2.1'
  // Configured, no v1 flow uses it [D1.2, open part]:
  imageDraft:    'bfl/flux-3.1-image',
} as const;
```

`textFallback` is also the chat model's fallback: the run and ad sessions
pass it as the Gateway's `providerOptions.gateway.models`, since a streamed
turn can't be retried by `generateTextWithFallback` [#191].

`researchFallback` replaces `textFallback` for the research call only: a
provider other than `research`'s, and the best non-Anthropic model in the
research eval bake-off (decisions.md, 2026-12-08).

`briefsFallback` does the same for brief writing and rewrites: the brief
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
  within 0.4%, so v1 has no crop step and no image library.
- The 1088 px width is 8 px wider than 1080; the safe band is computed in
  fractions, so it applies at any size.

### 6.3 Placement and safe bands [D1.1, S2, #231]

Each run has a **placement** (`ad_runs.placement`, `'website' | 'instagram'`,
default `'website'`), picked with the Website / Instagram toggle in the Create
ad composer. Make another inherits the parent run's. Jobs copy it into the version's `brief_snapshot`, so edits,
regenerates, the OCR check and the drawer follow the ad's placement. Rows from
before #231 read as website.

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
  side. The drawer's overlay ("Margins") shades the 6% frame; there is no
  Story preview. Warning: "Some text may sit too close to the edge."
- **instagram**: Meta Stories and Reels. The rail applies everywhere the band
  does: the generate and edit prompts, the OCR placement check (a box ending
  below 60% that reaches past 79% of the width is out, warning "Some text may
  sit under Instagram's side buttons"), the drawer's overlay, the Story preview
  and `/safe-area`.

### 6.4 Limits

```ts
export const LIMITS = {
  briefsPerProduct: { default: 3, min: 1, max: 6 },        // [D1.7]
  suggestedProducts: 3,                                    // [D2.1]
  confirmAdsAbove: 12,                                     // Generate asks first [R9 D4]
  smallPhotoPx: 800,                                       // warn below, long side [R9 D3]
  headlineMaxChars: 40, ctaMaxChars: 20, ctaMaxWords: 4, sceneMaxChars: 700, // [S3]
  oneLinerMaxChars: 120, proofPointsMax: 5,                // [R3]
  ocrAttempts: 2,                                          // [D1.1]
  job: { maxDurationS: 300, deadlineMs: 280_000, minMsForImageCall: 125_000,
         imageCallTimeoutMs: 120_000, staleAfterMs: 330_000 },  // [D2.5]
  run: { briefingStaleMs: 330_000,     // stuck `briefing` → review (§2.4) [#191]
         phantomMs: 60_000,            // no chat message → cancelled [#273]
         duplicateWindowMs: 10_000 },  // startRun returns the run just made [#273]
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
| "Apply this note to the other briefs" | Cut from v1 [R9 D10] |
| Goal presets steering angle choice | Cut from v1; presets only fill the goal text [R9 D6] |
| Per-run kit overrides (tone, colours) | Run or artifact `rules` instead [R7 D5, R10 D6] |
| Campaigns, a global chat, one message changing many ads | Removed [R10 D1, D2]; a bulk instruction from an Ads-tab selection is a possible follow-up |
| Kit version history or rollback | A timestamp only [R7 D4] |
| A library across brands; a brand switcher in the workspace | Not planned [R7 D7, D10] |
| A research cache shared between users, by domain | Follow-up issue [R7 D10] |
| Resumable chat streams (Redis) | Not planned |
| Re-running all of research on an existing brand | Only the branding part, from Brand kit → Refresh from site (§1.8). The catalog re-reads on its own (§1.4a) |

## 8. Open risks to watch in eng

- **Anonymous visitors and spend.** The daily image cap limits the damage. If
  abuse appears, add Turnstile to anonymous sign-in.
- **`after()` durability** (§5.3). If the stale sweep fires often in
  production, move to Workflow SDK.
- **Deployment Protection** blocking the internal job request on previews
  (§5.1).
- **OCR model and fallback costs.** Not measured in the app yet. Log the cost
  per check.
