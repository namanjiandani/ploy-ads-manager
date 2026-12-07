# Spec: source of truth for what we build

Issue #4 (D2). Written 2026-12-05 from the D1 decisions (#10), R1-R4 and S1-S3.
- Explainer: [Ads Manager Wireframes](https://claude.ai/artifact/YZgghX2e62uHREuSX2pVA4) (Claude artifact, 2026-12-05; needs claude.ai sign-in). Low-fidelity wireframes of every screen and state below, plus the system, job-state, routing and data-model diagrams. This file stays the source of truth; if the two disagree, fix this file and republish the wireframes.
Code follows this file. If code has to diverge, update this file and log a
decision in `docs/decisions.md` in the same PR.

Where a number or choice comes from, the source is given in brackets:
`[D1.3]` is decision 3 of #10 in `docs/decisions.md`, `[D2.x]` is a decision
logged with this spec, `[S2]` is `docs/research/image-gen.md`, and so on.

## 0. The product in one paragraph

A marketer pastes their Shopify store URL. The agent researches the store and
shows one prefilled screen: the brand kit, three suggested products and an
optional offer. The user fixes what's wrong and confirms (pause 1). The agent
writes three briefs per product, each with a different selling angle. The user
edits them and clicks Generate (pause 2). Each ad then renders in the
background on its own card: a 9:16 image with the headline and CTA drawn in,
checked by OCR. The user reviews the ads. They can change the headline
directly, or tell the agent what to change. The agent decides whether that
needs an edit of the same image or a new brief, and it offers to save general
feedback as a rule for every later ad. Every version is kept. Approved ads are
locked and can be downloaded.

## 1. Screens and UX

### 1.1 Layout

- **`/`**: home. Shows the URL input and the user's brands.
- **`/brands/[brandId]`**: brand workspace, in two panes.
  - Chat on the left, about 400 px wide.
  - The work panel on the right. It shows whatever the current step needs:
    research progress, the setup screen, the brief editor or the ads library.
  - Once the kit is approved, the work panel has three brand-level tabs
    [R7 D1]. The tab is in the URL as `?view=approved|kit` (none means
    Campaigns), next to `?campaign=`. There are no new routes.
    - **Campaigns**: the campaign switcher and the open campaign, as before.
    - **Approved** (§1.9): approved ads from every campaign.
    - **Brand kit** (§1.8): view and edit the kit.
  - The header carries a **kit chip**: logo, name and 3 swatches, or just the
    logo on phones. It opens the Brand kit tab [R7 D3].
- **Phones**: the two panes become tabs (Chat, Ads). A pause switches to the
  tab that holds it.
- **Ad detail**: a drawer over the work panel. On a phone it is a full-screen
  sheet.

Why chat plus a work panel: R1 (Ploy's chat + artifacts model) and R2 (users
lose track of outputs that sit in a separate workspace). The agent does the
work in chat. The panel holds anything that needs precise, direct controls.

There is no login screen. On the first visit the app signs the visitor in
anonymously, so every visitor gets their own workspace [D2.4].

### 1.2 Home (`/`)

**Empty state (no brands yet)**
- Headline: "Turn your store into ads you'd actually run."
- One input: "Your Shopify store URL", with a "Try loopycases.com" chip that
  fills it in.
- Three short steps below it: "We read your store → you check the brand →
  you approve ads."
- One honest line: "Shopify stores only for now."

**With brands**: the same input, and below it one card per brand (logo, name,
domain, count of ads ready and approved, last activity). Clicking a card
opens the workspace on its newest campaign [R7 D1].
- Kit `approved`: the card has **New campaign**, which opens the workspace
  with the new-campaign screen (§1.4a). It also links the brand's 3 latest
  active campaigns.
- Kit `draft` (research done, never confirmed): the card says "Brand kit not
  approved yet" and has **Finish setup**, which opens the setup screen (§1.4).
- **Save your work** (§3.5): a quiet link under the brand list (and on the
  empty state) while the user is anonymous, next to "Already saved your work?
  Sign in". Once an email is saved, it shows "Signed in as <email>" and
  "Sign out" [R7 D10, revised 2026-12-06: email and password].
  - **Hidden while the shared demo workspace is on** (§3.5, #133): every
    visitor is the same user, so there is nothing to save.

**Submitting a URL** runs the server action `startBrand(url)`. It runs store
detection before any brand or chat exists, which takes about 1 s [S1]:

| Case | What the user sees |
|---|---|
| Not a URL | Inline: "That doesn't look like a web address." |
| Site unreachable or times out (5 s) | Inline: "We couldn't reach that site. Check the address and try again." Retry button |
| Not a Shopify store (no `/meta.json` or `/products.json`) | Inline: "Shopify stores only for now. We read the product catalog straight from Shopify, which keeps prices exact." No brand is created [D1.3] |
| Shopify, but the catalog is empty | Inline: "This store has no public products to make ads from." |
| Domain already in this workspace | Opens the existing brand |
| Shopify | Creates the brand and its chat, opens the workspace, and the agent starts research automatically |

### 1.3 Research progress (work panel)

A checklist that updates live (the `brands.research_step` column through
Realtime):

1. **Store found**: "Shopify · 238 products" (instant).
2. **Catalog**: product titles, prices, sale prices and images (about 1 s).
3. **Brand look**: colours and fonts from Firecrawl `branding` (about 6-19 s).
4. **Brand voice**: the research model writes the kit (about 50 s).
5. **Picking products**: 3 suggestions with reasons.

Each step shows done, running or skipped, plus its time. The chat shows one
line per step from the tool's progress messages (§4.2). Total time is about
60-90 s, so the panel says so at the top: "This takes about a minute."

| Failure | Behaviour |
|---|---|
| Firecrawl down, rate-limited or times out (30 s) | Step 3 shows "Skipped: we couldn't read the site's styling. You'll pick colours on the next screen." Research continues from Shopify data only (meta description, product titles, tags). Colours and fonts are stored empty with provenance `missing` |
| Research model returns 429 or errors | Switch to the text fallback model for that call, with no UI change [D1.8] |
| Fallback fails too | Step 4 shows "We couldn't write your brand profile." with **Retry** and **Fill it in myself**. The second opens the setup screen with the inferred fields empty |
| Tab closed mid-research | The server finishes anyway (`consumeStream`, §5.4). On return the panel shows the saved state |

### 1.4 Setup screen: brand kit and first campaign (pause 1, blocking)

One prefilled screen in two sections. Nothing is generated until the user
clicks **Confirm** [D1.4]. It is shown **only while the kit is `draft`**.
Confirm sets the kit to `approved` and creates the first campaign. After that,
new campaigns use §1.4a and kit edits use §1.8 [R7 D2].

**Brand** (stored in `brand_kits`, shared by every campaign of this brand)

| Field | Control | Source badge |
|---|---|---|
| Logo | Two candidates side by side (og:image first, header logo second) plus **Upload**. The user picks one | Scraped |
| Name | Text | Scraped |
| Colours | Up to 4 swatches (primary, accent, background, text), each with a hex input | Scraped |
| Fonts | Read-only names (heading, body) | Scraped |
| One-liner | Text, max 120 characters | Inferred: check this |
| Audience | Summary plus segment chips | Inferred: check this |
| Voice | 3 adjective chips, sample lines quoted from the site | Inferred: check this |
| Imagery style | Text | Inferred: check this |
| Default CTA | Text, max 20 characters | Inferred: check this |
| Proof points | List, max 5, each with a source link | Scraped |
| Words and claims to avoid | Chips, empty by default | Asked |

Each field shows a badge from its provenance: **Scraped**, **Inferred: check
this** (highlighted), **You** (after an edit) or **Missing** (empty, highlighted).
Editing a field sets its provenance to `user`.

**Left out of your brand** (only shown if research flagged anything): a list of
what the research model set aside as time-limited, for example "Toys for Tots
holiday donation campaign (Dec 1-16)". Each item has "Use as this campaign's
offer". This makes the Loopy holiday-leak fix [S1, S3] visible.

**This campaign** (stored in `campaigns` and `campaign_products`) [D2.1, D2.2]

| Field | Control |
|---|---|
| Campaign name | Text, prefilled, e.g. "Loopy · December" |
| Goal | Optional. Preset chips **Launch · Sale · Seasonal · Evergreen** fill an editable goal line; Sale opens the offer fields. Stored as `goal_preset` plus `goal` [R9 D6] |
| Offer | Optional and **empty by default**: text, code, end date [D1.4] |
| Products | **Intent first** [R9 D1]. Products named in chat are preselected, with no others. Otherwise the field starts **empty**, with **"What are you promoting?"** (search, focused, adds a row per pick) and **Suggest products for me** (fills 3 picks, each with a one-line reason). A row shows packshot, title, price with sale price and the reason if suggested, with **Swap** and **Remove**. **Browse all** opens the picker sheet (§1.4b). 1 to 10 products [R9 D4] |
| Ideas per product | 1–6, default 3: how many briefs each product gets [R9 D5] |

The **Confirm** button reads "Looks right: write briefs".

| Case | Behaviour |
|---|---|
| No logo found, or narrower than 200 px | Non-blocking notice: "We didn't find a sharp logo. Upload one (not used in v1 ads, kept for later)" [D1.4] |
| A required field is empty (name, one-liner, at least 1 product) | Confirm is disabled and the field is marked |
| A colour is missing (Firecrawl skipped) | Highlighted, with a "Pick colours" prompt. Not required |
| A suggested product sold out since research | Its card shows "Sold out" and a swap suggestion |
| Chat named a product that doesn't match the catalog | The field starts empty with the search prefilled with that name [R9 D10] |
| Saving fails | Inline error with Retry. The form keeps the user's edits |

### 1.4a New-campaign screen (approved kit, pause 1) [R7 D2, D3, D6]

Opened by **New campaign** (Home card or workspace header) or by the agent's
`confirmSetup` once the kit is `approved`. It has no Brand section.
- Eyebrow "New campaign". No "Step n of 3".
- One kit line: "Using **<name>** kit · approved <date> · Edit". Edit opens
  the Brand kit tab (§1.8). Coming back keeps the campaign edits.
- **This campaign**: the same fields as §1.4 (name, goal, offer, products,
  ideas per product). Products follow intent first (§1.4, R9 D1);
  **Suggest products for me** avoids the last campaign's products and
  varies product types.
- Products show "Catalog checked <relative time>".
  - If `brands.catalog_synced_at` is over 24 h old, the catalog is re-read in
    the background when the screen opens (Shopify `products.json`; no
    Firecrawl, no model).
  - New products join the picker.
  - A picked product that changed price or sold out is flagged on its card,
    never swapped by itself.
- Buttons: **Cancel** (only when opened by the button, not by an agent call)
  and **Write briefs →**.
- Clicking New campaign while the kit is `draft` opens §1.4 instead, with the
  line "Approve your brand kit first. You'll only do this once."

### 1.4b Product picker sheet [R9 D2, D3]

Opened by **Browse all** on the setup and new-campaign screens, and by
**Add products** on the campaign page (§1.6). A sheet over the work panel.
- **Grid of product cards**, one per product, never per variant: packshot,
  title, price with compare-at struck, and one badge (Bestseller, New, On
  sale, or "In <campaign>" if used before). Click toggles; selected cards show
  a check.
- **Search** over title, type and tags. **Filter chips**: Recommended · On
  sale · New · Bestsellers, plus a **Type** menu from `product_type`. A chip
  hides when it would match everything or nothing, so a 6-product store
  shows only the grid.
- Large catalogs page at 60, with **Show more**. Every product read uses
  `.range()` paging.
- **Footer:** "3 selected · 9 ad ideas" and **Add 3 products**. At 10, the
  rest disable with "Up to 10 products".
- **Unsuitable products** [R9 D3]:
  - Gift cards (`product_type` or a tag matching "gift card") and products
    the store dropped are hidden.
  - Sold out and no photo: shown, disabled, with that reason.
  - Largest image under 800 px on its long side: pickable, with "Small photo:
    the ad may look soft".
  - Products already in the campaign: disabled, "In this campaign".
    Removed ones show **Put back**.

### 1.5 Brief editor (pause 2, blocking)

Shown in the work panel when `generateAds` is waiting for approval (§3.2). The
chat shows a short card: "9 briefs ready for 3 products. Review them on the
right", with **Generate** and **Cancel**.

- Briefs are grouped by product. Each brief card has:
  - an angle chip (offer, problem-solution, social-proof, lifestyle, gift,
    feature) [D1.7]
  - the headline, with a counter (max 40 characters)
  - the CTA, with a counter (max 20 characters and max 4 words)
  - a price line, read-only and formatted in code from Shopify, with a
    "Show price" toggle
  - the scene, max 700 characters
  - **Photo**: a thumbnail with **Change**, listing the product's images;
    writes `briefs.reference_image_url` [R9 D2]
  - **Rewrite**: one brief rewritten by the model, the same path as the chat
    regenerate [R9 D5]
  - **Remove**
- Per product: **Add angle**, a menu of the angles allowed and not yet used,
  up to 6 [D1.7], and **Write my own**: an empty brief with an angle picker,
  checked by the same rules [R9 D5]. Remove works down to 1.
- Opened after **Add products** (§1.6), it shows only the new products'
  briefs [R9 D8].
- Totals bar: "9 ads · about 30 s · about $0.53". The cost is per-image price
  × 1.2 [D1.2, S2].
- Above **12 ads**, or when the batch would pass what's left of today's
  limit, Generate asks first: "This makes 30 ads, about $1.80, and uses 30
  of 41 left today." Over the limit it offers to generate what fits
  [R9 D4].
- **Generate** approves the tool call. **Cancel** denies it, and the agent asks
  what to change.
- Edits save as the user types (debounced server action on `briefs`). Approval
  reads the saved rows, not the tool's original input.

| Case | Behaviour |
|---|---|
| Headline or CTA over its limit, or contains a word from the avoid list | Field turns red with the reason. Generate is disabled |
| Brief writing failed for one product | That group shows "Couldn't write briefs for Leopard" with Retry. The other products can still go ahead |
| Over the daily image limit (§6.4) | Generate is disabled: "You've hit today's demo limit of 60 images." |

### 1.6 Ads library (work panel)

A grid of 9:16 cards for the current campaign, grouped by product. Filters:
**To review · Approved · Rejected · All**, with To review the default
[R8 D2]. To review holds ready ads with no decision, plus running and failed
ads. Cards update live through Realtime on `ads` (§3.4).

**Progress** [R8 D2]: the campaign bar says "4 of 9 reviewed · 3 approved"
(rejected ads count as reviewed), plus "N drawing" while a batch runs
[R9 D4]. Each product header says "1 approved · 2 to review".

**Jump bar** [R9 D7]: from 4 products up, a row under the filters with one
chip per product (thumbnail, "approved/total"); clicking scrolls to it.

**Add products** [R9 D8]: on the campaign bar. Opens the picker sheet
(§1.4b); the agent writes briefs only for the new products (pause 2 with just
those). Existing ads are untouched.

**Deciding** [R8 D1, D3]:
- Each ready card has ✓ **Approve** and ✕ **Reject**: always visible on
  touch, on hover and focus on desktop.
- Reject sets `ads.rejected_at`. The card leaves the grid with an Undo toast
  that also offers **Make another** [R8 D8]: it asks the agent for one more
  ad for that product with an untried angle, through pause 2.
- Rejected ads appear only under Rejected, each with **Restore**. They're left
  out of counts, "done" and every zip.
- Reject is allowed on a ready or failed ad that isn't approved and has no
  job running.

**Reject the rest** [R8 D4]: on the campaign bar and in each product's menu,
once something there is approved. It rejects every ad still to review in
that scope (nothing running is touched), with Undo.

**Remove from campaign** [R8 D5]: in each product's menu. A confirm dialog
says what happens: "2 approved ads stay approved. 4 others will be
rejected."
- It sets `campaign_products.removed_at`, discards the product's proposed
  briefs and rejects its unapproved ads. Jobs already running finish and
  land rejected.
- Approved ads stay. The section stays while it has some, marked "Removed
  from this campaign", with **Undo**. Undo restores what the removal
  rejected.
- The last product can't be removed. A removed product gets no More, and the
  agent leaves it out.

**Done** [R8 D6]: a campaign is done when nothing is running, nothing is to
review and at least one ad is approved. A summary card then sits above the
grid: approved ads per product, **Download (n)**, **Open in Approved**, and
**New campaign**. More or Make another makes it not done again.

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

Under the grid, per product: **More for Leopard** asks the agent for another
set of briefs using angles not tried yet [D1.7]. That set goes through pause 2
again.

**Empty states**
- No campaign yet: "Confirm your brand to start your first campaign" (links
  to the setup screen).
- To review empty and the campaign not done: "Nothing left to review." With
  the campaign done, the summary card shows instead.
- Campaign with briefs but no ads: shows the brief editor.
- Filter with no matches, e.g. Approved: "Nothing approved yet. Open an ad and
  click Approve when it's ready to run."

**Header actions**: **New campaign** (§2.4) and **Download approved (.zip)**,
which is disabled when nothing is approved.

**The approved zip** [R8 D7], here and in the Approved tab: one folder per
product, files named `angle-v<n>.png`, plus `ads.csv` with one row per ad:
file, product, product URL (`<store>/products/<handle>`), angle, headline,
CTA, offer text, offer code, approved at. The Approved tab's zip adds a
campaign folder above the product folders.

Ready cards whose current version was made before the kit's last edit
(`ad_versions.created_at < brand_kits.kit_updated_at`) show a small "Older
kit" label [R7 D4].

### 1.7 Ad detail (drawer)

- The image, large, with three quiet options under it: **Off · Safe area ·
  Story preview** (R6 §3.5). Safe area outlines Meta's band (§6.3) and is on
  by itself when the ad has a placement warning. Story preview draws a
  schematic of a Stories ad's chrome over the image (progress bars, the
  brand's logo and name with "Sponsored", the side buttons, a CTA pill with
  the brand's default CTA) in plain shapes, with no platform marks. Next to
  them, a "What's the safe area?" link to `/safe-area`, a page for marketers that
  explains the band with examples and sources. A text-placement warning holds
  its own Fix text placement button, Show safe area link and that link.
- **Headline** and **CTA** fields. Changing one and clicking **Apply** runs
  the edit path with no chat involved [D1.5]. Limits as in §1.5.
- **Feedback** box: "Tell the agent what to change". It sends a chat message
  with this ad attached (§2.2).
- **Versions** strip: thumbnails v1…vN, each labelled with its kind and
  feedback ("Edit: warmer light", "Regenerated: lifestyle scene"), plus
  **Restore**. Restore makes that version current and generates nothing.
- **Approve**: sets `approved_version_id` to the current version and locks
  the edit controls. **Unapprove** unlocks them [D2.3].
- **Reject** sits beside Approve on an unapproved ad [R8 D1].
- **Keys** [R8 D3]: **A** approves, **X** rejects, **U** undoes the last
  decision, **← / →** move through the ads in the current filter. After a
  decision the drawer moves to the next ad to review. The keys are printed
  beside the buttons and ignored while typing in a field.
- A rejected ad opened from the Rejected filter shows **Restore** instead,
  and its edit controls are locked.
- **Download PNG**: the current version, at full resolution. It sits beside
  Approve / Unapprove, approved or not; the safe-area toggle under the image
  is a quiet text control.
- Model and cost are not shown. The marketer judges ads, not models [D1.2].

| Case | Behaviour |
|---|---|
| A job is running on this ad | Edit, Restore and Approve are disabled, with "Updating…" |
| OCR warning | Banner explaining it, e.g. "The headline may sit under Instagram's top bar", with **Fix text placement**. That runs an edit asking to move the text into the band |
| Edit failed | The current image stays. Error strip with Retry |

### 1.8 Brand kit tab [R7 D1, D3, D4, D6]

The kit outside campaign creation, with the same fields, controls and
provenance badges as the Brand section of §1.4.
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
- The brand's Notes list sits below the kit.

### 1.9 Approved tab [R7 D7]

Approved ads from every campaign of the brand, newest approval first.
- Filters: Campaign (All, or one; archived campaigns included), Product,
  Angle.
- Each card shows the approved version's image, ✓, the campaign name and
  `v<n>`.
- **Select** for several; **Download** downloads one ad, the selection, or
  all shown as a .zip.
- Clicking a card opens the ad drawer (§1.7).
- The drawer adds **Iterate in chat**. It opens the ad's campaign (Campaigns
  tab, `?campaign=`) with the ad attached to the chat box. The ad stays
  locked: the user asks for a variation (a new ad from the same brief) or
  unapproves first.
- Empty: "Nothing approved yet. Open an ad and click Approve when it's ready
  to run."
- The per-campaign Approved filter and per-campaign zip (§1.6) stay.

## 2. Pause points and the feedback loop

### 2.1 The two pauses

| # | Where | Mechanism (AI SDK v7) [R4 §5] | Resumes when |
|---|---|---|---|
| 1 | After research | `confirmSetup` is a tool with **no `execute`**. The client renders the setup screen and calls `addToolOutput` after the server action saves the kit and campaign | The user clicks Confirm |
| 2 | After brief writing | `generateAds` has `toolApproval: 'user-approval'`. The client renders the brief editor and calls `addToolApprovalResponse` | The user clicks Generate (approve) or Cancel (deny) |

`useChat` resumes with `sendAutomaticallyWhen` covering both completed tool
calls and approval responses. Approvals are signed with
`experimental_toolApprovalSecret`, so a client can't forge one [R4 §5].

A third, smaller pause: `proposeStandingNote` also uses `toolApproval` (§2.3).
`askUser` (no `execute`) is how the agent asks a clarifying question with
quick-reply options.

### 2.2 Feedback routing (agent decides) [D1.5]

Selecting an ad (a click on a card, or the feedback box in its drawer) attaches
it to the next chat message. It shows as a chip in the input ("Leopard ·
problem-solution"), and the message carries `metadata.adId`. The server adds
that ad's current brief and version to the agent's instructions for that turn.

The chat model routes each piece of feedback by these rules, which are in its
instructions with examples:

| Feedback | Route | Tool | Image model |
|---|---|---|---|
| Local change: headline or CTA text, colour, light, "warmer", "less busy background", remove an object | **Edit** the current image | `editAd` | The model that made the current version [D1.5] |
| Concept change: a different scene, angle, pose or lead message ("show it in use", "lead with the sale") | **Rewrite the brief and regenerate** | `regenerateAd` | Generate model (Sunburst) |
| A rule: "never…", "always…", "for all ads…" | **Propose a standing note** (and also fix this ad if the user asked) | `proposeStandingNote` | n/a |
| Unclear ("make it pop") | **Ask** with 2-3 concrete options | `askUser` | n/a |
| About several ads ("make all of them warmer") | One `editAd` per ad, after an `askUser` confirming the count | `editAd` × n | Per ad |

Every piece of feedback on an ad is stored in `feedback` with the route taken.
The version it produced points back to it (§3.2).

Direct field edits (headline or CTA in the drawer) skip the agent and always
take the edit route [D1.5].

### 2.3 Standing notes [D1.5]

When feedback is general, the agent calls `proposeStandingNote` with the note
text, a kind and a scope:

- **Kind**:
  - `avoid`: a word or claim. Confirming it adds it to the kit's `voice.avoid`.
  - `rule`: a style or content rule, for example "no dark backgrounds".
- **Scope**: `brand` (every campaign) or `campaign` (this one only). The agent
  proposes one; the user can deny and say the other.

The approval card reads: "Save this for all future ads? 'Never say grip' ·
Brand-wide" (campaign scope: "Save this for future ads in this campaign? …
· This campaign only"), with Save and Don't save. Approving saves it as an
active note. The user's message it came from is stored in `feedback` with
route `standing_note`, and the note's `feedback_id` points to it (E9).

**How notes reach later generations**
- The brief-writing prompt lists every active brand and campaign note and the
  kit's `voice.avoid` as hard rules.
- Code rejects any brief whose headline or CTA contains an avoid term
  (case-insensitive, whole word). It asks the brief model to rewrite that
  brief once, and if it still fails, the card is flagged in the brief editor.
- The image prompt includes every active `rule` note under "Rules".
- Notes never change existing ads. The confirmation says: "Applies to new
  briefs and images. Existing ads stay as they are; regenerate one to apply
  it."
- Notes are listed under **Brand → Notes** in the setup screen (reachable
  later from the workspace header). Each can be archived there.

### 2.4 Later campaigns and "More"

- **New campaign** (workspace header or Home card): opens the new-campaign
  screen (§1.4a) at once, without a chat turn.
  - Confirm opens the new campaign and sends 'I set up a new campaign,
    "<name>". Please write its briefs.'.
  - The agent writes briefs for the open campaign, then pause 2 as usual.
  - Asking in chat still works: the agent calls `confirmSetup`, and the
    screen shown depends on the kit's state, not on the agent (§4.2) [R7 D9].
- **Archive** (campaign switcher, per campaign): sets `archived_at`. Archived
  campaigns leave the switcher's main list and the Home links. They stay
  under "Archived" in the switcher, and their ads stay in the Approved tab.
  **Unarchive** clears it [R7 D8].
- **Campaign-specific tone or rules** use a campaign-scoped standing note
  (§2.3). There are no per-campaign kit overrides [R7 D5].
- **Reject, Reject the rest, Remove from campaign, Done** (§1.6) [R8 D1–D6].
- **Add products** (§1.6) [R9 D8]. Products can be reused across campaigns;
  the picker badges "In <campaign>".
- **More for a product**: `writeBriefs` with `excludeAngles` set to the angles
  that product already has in this campaign, then pause 2. If every allowed
  angle has been used, the agent says so and offers to repeat angles with new
  scenes.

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
  ├─< standing_notes (scope brand or campaign)
  ├─1:1─ chats ─< chat_messages
  └─< campaigns ─< campaign_products >─ products
          │
          ├─< briefs ─< ads ─< ad_versions (parent_version_id → ad_versions)
          │              ├─< jobs
          │              └─< feedback
          └─< standing_notes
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
| `catalog_synced_at` | timestamptz null | Last full read of `products.json`: research, or the 24 h re-read on the new-campaign screen (§1.4a) [R7 D6] |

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
| `provenance` | jsonb | `{ <field>: { source: 'scraped'\|'inferred'\|'user'\|'missing', url?, at } }` |
| `sources` | jsonb | Raw research inputs (meta description, Firecrawl `branding` and `json`), kept for debugging and re-inference |
| `research_model` | text | The model id that actually wrote the kit (primary or fallback) |
| `confirmed_at` | timestamptz null | Set by pause 1: the time of first approval |
| `kit_status` | `kit_status` | `draft` until the first Confirm, then `approved` for good. Decides which setup screen opens (§1.4, §1.4a) [R7 D8] |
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
| `page_copy` | jsonb null | `{ description, benefits: text[], image_alts: text[], source: 'firecrawl'\|'shopify', fetched_at }` from a Firecrawl scrape of the product page plus alt text from `/products/<handle>.js`, fetched once when the product is first used in a campaign. `source: 'shopify'` (Firecrawl failed, description from `body_html`) is retried on the next brief run |
| `published_at` | timestamptz | From Shopify, used for "new" |

**`campaigns`**: a named run with an optional goal and offer [D2.2].

| Column | Type | Notes |
|---|---|---|
| `brand_id` | uuid | |
| `name` | text | |
| `goal` | text null | |
| `goal_preset` | text null | launch, sale, seasonal or evergreen [R9 D6] |
| `ideas_per_product` | smallint | Default 3, 1–6 [R9 D5] |
| `offer` | jsonb null | `{ text, code?, ends_at? }`. The `offer` angle is allowed only when this is set [D1.7] |
| `archived_at` | timestamptz null | Null = active. Set by Archive (§2.4) [R7 D8] |

**`campaign_products`**: primary key (`campaign_id`, `product_id`); also
`position` int, `reason` text (the agent's one-line reason; null if the
user picked the product), `removed_at` timestamptz null: set by Remove
from campaign, cleared by Undo [R8 D5], and `added_at` timestamptz (when it
joined or was put back) [R9 D9].

**`briefs`**: one per ad concept. Mutable; ad versions keep a snapshot.

| Column | Type | Notes |
|---|---|---|
| `campaign_id`, `product_id` | uuid | |
| `angle` | `ad_angle` | |
| `headline` | text | ≤ 40 chars |
| `cta` | text | ≤ 20 chars, ≤ 4 words |
| `show_price` | boolean | The price text itself is formatted in code |
| `scene` | text | ≤ 700 chars |
| `reference_image_url` | text | The packshot chosen in code (§4.4) |
| `status` | `brief_status` | |
| `set_no` | int | 1 for the first set, +1 for each "More" |
| `model` | text | The model id that wrote it |

**`ads`**: one card in the library. Holds the live state that the UI subscribes
to.

| Column | Type | Notes |
|---|---|---|
| `campaign_id`, `brief_id`, `product_id` | uuid | |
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
| `ad_id` | uuid null | Null for campaign-level feedback |
| `campaign_id` | uuid | |
| `text` | text | |
| `route` | `feedback_route` | |
| `source` | text | `'chat'` \| `'field'` (direct headline or CTA edit) |

**`standing_notes`**

| Column | Type | Notes |
|---|---|---|
| `brand_id` | uuid | |
| `campaign_id` | uuid null | Null means brand-wide |
| `kind` | `note_kind` | `avoid` \| `rule` |
| `text` | text | |
| `status` | `note_status` | `active` \| `archived` |
| `feedback_id` | uuid null | Where it came from |

`avoid` notes are also copied into `brand_kits.voice.avoid` (or applied as a
campaign-level avoid if the scope is campaign). The note row is the record of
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

**`chats`** (one per brand) and **`chat_messages`**: `chat_messages` has
`chat_id`, `message_id` (text, from `createIdGenerator`), `role`, `parts`
(**`json`, not `jsonb`**, to keep key order for prompt caching [R4 §5]) and
`metadata` (json).

### 3.3 Enums

| Enum | Values |
|---|---|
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

**Kit and campaign transitions** [R7 D8]
- Kit: `draft → approved` on the first Confirm. A save in the Brand kit tab
  keeps `approved` and bumps `kit_updated_at`. It never returns to `draft`.
- Campaign: active (`archived_at` null) ↔ archived.

### 3.4 Realtime

These tables are in the `supabase_realtime` publication. The browser
subscribes to `postgres_changes` with a row filter. Realtime respects RLS, so
each visitor only receives their own rows.

| Table | Filter | Events | Columns the UI reacts to |
|---|---|---|---|
| `ads` | `campaign_id=eq.{id}` | INSERT, UPDATE | `status`, `status_changed_at`, `current_version_id`, `approved_version_id`, `rejected_at`, `warning`, `error` |
| `ad_versions` | `ad_id=in.(…)` for the open campaign | INSERT | `image_url`, `kind`, `version_no` (version strip, new image) |
| `brands` | `id=eq.{id}` | UPDATE | `research_status`, `research_step`, `research_warnings` |

Everything else (briefs, kit, notes) is read on navigation and after the
user's own server actions. It doesn't change behind the user's back.

### 3.5 Auth and RLS [D2.4]

- **Shared demo workspace, for now** [2026-12-06, #133]. When
  `DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` are set (server-only env vars),
  `proxy.ts` signs every visitor in as that one user with
  `signInWithPassword`, unless their session already has that email.
  `/api/jobs` is skipped.
  - Everyone sees and changes the same brands, campaigns and ads. RLS below is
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

## 4. Agent and tools

### 4.1 The chat route

`POST /api/chat` (route handler, `maxDuration = 300`):
- Runs `streamText` with the **chat model** and the tools below, stopping
  after 12 steps.
- `instructions` is built per request:
  - the role and routing rules (§2.2)
  - the brand kit summary and active notes, including "Brand kit: <status>
    <date>, last edited <date>" [R7 D9]. The full kit isn't in the prompt:
    `writeBriefs` and the jobs read it from the database
  - the open campaign's ads (id, product, angle, headline, status)
  - the attached ad (if any)
- Saves `UIMessage[]` to `chat_messages` in `onEnd`, and calls
  `result.consumeStream()` so the save happens even if the tab closes
  [R4 §5].
- Anthropic prompt caching is set explicitly on the instructions block
  [D1.8].
- Resumable streams (Redis) are out of scope. Anything long-running is
  persisted to the database instead.

### 4.2 Tools

Model roles are named as in §6.1. **Text fallback** means: on a Gateway 429,
a 5xx or a timeout, the same call is made once with `textFallback` [D1.8].

| Tool | Input | Output | Model | Pause | Failure behaviour |
|---|---|---|---|---|---|
| `researchStore` | `{ brandId }` | `{ ok, productsCount, kitFieldsMissing[], suggestedProductIds[], warnings[] }`, streamed as preliminary results, one per step (`async *` execute) | `research` (+ text fallback) | none | See §1.3. Shopify failure after detection: `ok: false` with a reason, and the agent offers Retry. Firecrawl failure: skip and warn. Model failure: fallback, then `ok: false` with a "fill it in myself" option. Never throws to the chat |
| `confirmSetup` | `{ brandId, products?: string[] }` (R9 D10: names the user said in chat; the server matches them to the catalog and the screen preselects them. R7 D9: `mode` dropped. The screen comes from `brand_kits.kit_status`: §1.4 while `draft`, §1.4a once `approved`; the server action saves kit fields only while `draft`) | Client output: `{ campaignId }` | none | **Pause 1** (no `execute`) | If the user leaves, the call stays open. Reopening the workspace shows the setup screen again from the saved state |
| `addProducts` | `{ campaignId, products: string[] }` [R9 D10] | Client output: `{ added: productId[] }` | none | Pause (no `execute`): opens the picker sheet (§1.4b) with the matched products selected | Unmatched names leave the search prefilled. The agent never adds products without the sheet |
| `writeBriefs` | `{ campaignId, productIds?, perProduct = 3, excludeAngles? }` | `{ briefIds[], perProduct: [{ productId, angles[], error? }] }` | `briefs` (+ text fallback) | none | Runs per product in parallel. A product whose call fails twice (primary, then fallback) returns an `error` and the others continue. Code checks (§4.3) reject a bad brief, and the model rewrites it once |
| `generateAds` | `{ campaignId }` (E5: `briefIds` dropped, see decisions.md) | `{ adIds[], perProduct: [{ title, ads }], summary }`, returned straight away | none (starts jobs) | **Pause 2** (`toolApproval: 'user-approval'`) | Reads the campaign's `proposed` briefs from the database after approval. Checks the daily limit (§6.4) before creating anything. If starting a job fails, that ad is marked `failed` with Retry and the rest go ahead |
| `editAd` | `{ adId, instruction, feedbackText, headline?, cta? }` (E8: `feedbackText` required; `headline`/`cta` carry the new text when the edit changes it, so the text check expects it; see decisions.md) | `{ jobId }` | The image model that made the current version | none | Refused if the ad is approved ("Unapprove it first") or a job is running. Job failures as in §4.4 |
| `regenerateAd` | `{ adId, feedbackText }` | `{ jobId, brief }` | `briefs` rewrites the brief with the feedback (+ text fallback), then the generate model | none | If the brief rewrite fails, the agent says so and the ad is unchanged. Image failures as in §4.4 |
| `proposeStandingNote` | `{ text, kind, scope, campaignId? }` (E9: `feedbackId` dropped, `campaignId` added; see decisions.md) | `{ ok, noteId, scopeLabel, appliesTo }`, or `{ ok: false, error }` | none | `toolApproval: 'user-approval'` | Denied: the agent asks how to change it |
| `askUser` | `{ question, options[] }` | Client output: `{ answer }` | none | Pause (no `execute`) | n/a |

Not agent tools, only direct server actions: approve, unapprove, restore a
version, edit the headline or CTA field (starts the same edit job as
`editAd`), retry a failed ad, the brief editor edits, the setup screen saves,
and downloads, the Brand kit tab's save, Regenerate and Refresh from site, and
Archive. Approving is a human act, so the agent can't approve [D2.3]. The agent
never edits the kit either: a kit change asked in chat points to the Brand kit
tab [R7 D9].

### 4.3 Research and brief details

**`researchStore` steps**
1. `detectStore(url)`: `/meta.json`, then `/products.json?limit=1` [D1.3].
2. `fetchCatalog`: `/products.json` paginated, 250 per page. Upsert into
   `products`.
3. In parallel, each with a 30 s timeout:
   - Firecrawl `scrape` of the homepage with `branding`, `json` (schema: voice,
     value prop, audience, proof points) and `images`
   - The logo candidates: og:image and the header image
4. The research model writes the inferred kit fields as structured output.
   - Inputs: Firecrawl's output, the `/meta.json` description, and a compact
     list of up to 60 candidate products (available, with a packshot).
     Candidates are ranked in code: bestseller or new tags, then on sale, then
     newest.
   - The prompt tells it to set time-limited promotions, discounts and
     seasonal campaigns aside, into `set_aside` [D1.8].
   - Every proof point and voice sample line must quote its source (S3
     method). Code drops any that don't match the source text.
   - The same call picks 3 products with a one-line reason each.
5. Save the kit with provenance, set `research_status = needs_confirmation`,
   and return.

`detectStore` and `fetchCatalog` live behind one interface, so a
Firecrawl-only path can be added later (#24) [D1.3].

**Brief writing**
- Before writing, the product page is scraped once with Firecrawl into
  `products.page_copy`, and `/products/<handle>.js` adds image alt text
  [D1.3]. If Firecrawl fails, the model gets the Shopify title, tags and
  `body_html` instead, and is told the copy is thin.
- Schema: an array of exactly `perProduct` briefs (`min`/`max` in the schema,
  not only in the prompt [S3]). Each brief has `angle`, `headline`, `cta`,
  `show_price` and `scene`.
- Checks in code:
  - all angles distinct
  - `offer` allowed only if the campaign has an offer
  - `social-proof` allowed only if the kit has proof points
  - length limits
  - no avoid terms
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
  - placement in pixel terms: "all text between y=270 and y=1245 of 1920,
    and at least 65 px from each side". S2 found placement misses partly came
    from vague wording.
- Call settings come from `IMAGE_MODELS` in §6.2. Each image call has a 120 s
  abort timeout and SDK `maxRetries: 2`. Any `warnings` are logged into
  `jobs.attempts`.

**Edit**
- The current version's image plus the instruction: "Change only X. Keep the
  product, layout, text and everything else the same."
- A headline or CTA change is the instruction "Change only the headline to
  '<new>'" [D1.1].

**OCR check** (after every generate, edit and regenerate) [D1.1]
- The `ocr` model returns the text it reads with bounding boxes, as
  structured output.
- Code compares the result:
  - Headline and CTA must match exactly (case and punctuation; curly and
    straight apostrophes count as equal).
  - All text boxes must sit inside the safe band (§6.3).
- On a miss, generate or edit **once more**. The prompt names the problem
  ("the headline was above the top margin" or "the CTA read 'Shop Nw'").
- If the second try also misses, keep the better result: exact text first,
  then in the band. Mark the ad `ready` with a `warning`. The drawer then
  offers **Fix text placement**.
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
- It runs when a campaign page loads, and at the start of every new job for
  that owner.
- A lost job becomes a failed card with Retry. Nothing gets stuck in
  "Drawing…" forever.
- `runAdJob` is written as idempotent phases that pass data along, so moving
  to Workflow SDK later (each phase a `'use step'`) doesn't change its logic
  [D2.5].

### 5.4 Research is not a background job

- Research runs inside the `researchStore` tool call in the chat route, so its
  progress streams into the chat. It takes about 60-90 s, within the route's
  300 s.
- It also writes each step to `brands.research_step`, so a reload shows
  progress.
- `consumeStream()` lets it finish if the tab closes.
- If the instance dies, the brand stays `researching` with an old
  `updated_at`. The workspace treats that as failed after 5 minutes and
  offers Retry.

## 6. Config

All in `src/lib/config.ts`, server-only except the limits the UI shows.

### 6.1 Model roles (one constant each) [D1.2, D1.8, D2.6, D2.7]

```ts
export const MODELS = {
  research:      'anthropic/claude-fable-5.2',
  briefs:        'openai/gpt-6.2-astra',
  chat:          'anthropic/claude-haiku-5.5',
  ocr:           'anthropic/claude-sonnet-5.5',
  textFallback:  'openai/gpt-6-luna',
  imageGenerate: 'openai/gpt-image-2.6-sunburst',
  imageFallback: 'google/gemini-nano-banana-2.1',
  // Off in v1. Switches on only if #22's cross-model edit test passes [D1.5]:
  imageEditCrossModel: null as string | null, // candidate: 'google/gemini-nano-banana-2.1'
  // Configured, no v1 flow uses it [D1.2, open part]:
  imageDraft:    'bfl/flux-3.1-image',
} as const;
```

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

### 6.3 Safe band (Meta Stories and Reels) [D1.1, S2]

```ts
export const SAFE_BAND = { top: 0.14, bottom: 0.35, side: 0.06, tolerance: 0.01, rail: { x: 0.79, y: 0.6 } };
// On 1080x1920: text allowed in y 269..1248, x 65..1015, and below y 1152
// only left of x 853 (Reels' like/comment/share rail) [R6, #69].
```

The rail applies everywhere the band does: the generate and edit prompts, the
OCR placement check (a box ending below 60% that reaches past 79% of the width
is out, warning "Some text may sit under Instagram's side buttons"), the
drawer's overlay and `/safe-area`.

### 6.4 Limits

```ts
export const LIMITS = {
  briefsPerProduct: { default: 3, min: 1, max: 6 },        // [D1.7]
  productsPerCampaign: { suggested: 3, min: 1, max: 10 },  // [D2.1, R9 D4]
  confirmAdsAbove: 12,                                     // Generate asks first [R9 D4]
  smallPhotoPx: 800,                                       // warn below, long side [R9 D3]
  headlineMaxChars: 40, ctaMaxChars: 20, ctaMaxWords: 4, sceneMaxChars: 700, // [S3]
  oneLinerMaxChars: 120, proofPointsMax: 5,                // [R3]
  ocrAttempts: 2,                                          // [D1.1]
  job: { maxDurationS: 300, deadlineMs: 280_000, minMsForImageCall: 125_000,
         imageCallTimeoutMs: 120_000, staleAfterMs: 330_000 },  // [D2.5]
  firecrawlTimeoutMs: 30_000, storeDetectTimeoutMs: 5_000,
  imagesPerOwnerPerDay: 60, // spend guard for anonymous visitors [D2.4]
} as const;
```

### 6.5 Environment variables

The existing ones (CLAUDE.md), plus:
- `JOB_SECRET`: for the internal job route.
- `AI_APPROVAL_SECRET`: for `experimental_toolApprovalSecret`.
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
| Per-campaign kit overrides (tone, colours) | Campaign-scoped notes instead [R7 D5] |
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
