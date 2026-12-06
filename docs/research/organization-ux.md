# R7: How brands, campaigns and approved ads are organized

Desk research and code audit done 2026-12-06. No app code was changed. Step 1
cites this repo at commit 3d6c4e5. Step 2 cites vendor help centers. A claim
marked "Unverified" came from a search excerpt or a third-party write-up,
not from an official page we read.

**The problem:** every new campaign seems to show the brand kit step again,
even when that brand's kit was already filled out and approved.

---

## Step 1: Audit of today

### 1.1 Data model

The schema already makes the brand the top-level entity, with one kit per
brand and many campaigns per brand.

```
brands (unique owner_id + domain)
 ├─ brand_kits      1:1, primary key = brand_id, has confirmed_at
 ├─ products        1:n, the Shopify catalog read during research
 ├─ chats           1:1 (brand_id unique): one chat per brand, not per campaign
 ├─ standing_notes  1:n, campaign_id null = brand-wide
 └─ campaigns       1:n
     ├─ campaign_products  n:m to products
     ├─ briefs             status proposed | approved | discarded
     └─ ads                one per brief; status queued … ready | failed
         └─ ad_versions    append-only; current_version_id, approved_version_id
```

- `brands`, `brand_kits`, `campaigns`: `supabase/migrations/20261205221831_data_model.sql:54-126`.
  - The kit is tied to the brand (`brand_kits.brand_id` is the primary key,
    line 71). It is not tied to a campaign.
  - Campaigns are `n` per brand (`campaigns.brand_id`, line 119).
- Ads and versions: lines 154-201.
  - What the brief calls "variants" are two different things here. Several
    ads per product, one per angle and brief, are sibling variants.
    `ad_versions` are the iterations of one ad.
- `brand_kits` has no "approved" status. There is only
  `confirmed_at timestamptz` (line 90).
  - `confirmSetup` writes it (`src/app/brands/[brandId]/setup-actions.ts:311`).
  - Nothing reads it (`grep confirmed_at src` finds only that write).
- The brand's "approved" state is really `brands.research_status = 'ready'`
  (enum at migration line 13).
  - `confirmSetup` sets it (`setup-actions.ts:317-323`).
  - It is a research-pipeline status doing double duty as "kit approved".
- Ad approval is `ads.approved_version_id` plus `approved_at` (migration
  lines 163-165). It is set and cleared in `ad-detail-actions.ts:156,167`.
  - Approved ads are locked: edit and regenerate refuse them
    (`src/lib/jobs/edit.ts:47`, `regenerate.ts:38`).
  - The library shows them with an Approved filter and a check badge
    (`ads-library.tsx:22`, `ad-card.tsx:157`).
- Campaigns have no status. Kits have no version. Ads read the kit live:
  - The image job reads `brand_kits` when it runs (`src/lib/jobs/run.ts:363`).
  - Brief writing does too (`src/lib/briefs/write.ts:49`).
  - Each `ad_versions` row stores the full `prompt` and a `brief_snapshot`,
    so an approved image can still be explained after the kit changes.
    There is no kit snapshot.

### 1.2 The new-campaign flow today, screen by screen

1. **Home** (`src/app/page.tsx:17-39`): the URL input and one card per brand.
   Submitting a domain that is already in this workspace opens that brand
   (`src/app/actions.ts:31-43`). It does not start a new campaign.
2. **Brand workspace** (`/brands/[id]`): chat on the left and the work panel on
   the right, showing the newest campaign (`workspace.tsx:69`). There is one
   chat per brand, so the first campaign's brand setup stays in its history.
3. **New campaign** is a header button that appears once
   `research_status === 'ready'` (`workspace.tsx:237-253`). It opens the setup
   screen in `campaign_only` mode at once (`workspace.tsx:100-101`, added in
   PR #58).
4. **The setup screen in campaign_only mode**
   (`src/components/workspace/setup/setup-panel.tsx:178-226`) shows:
   - the eyebrow "Step 1 of 3 · Your input" (line 181), the same as the
     first-run brand check
   - the title "New campaign"
   - **a "Brand" section first**: a summary card with logo, name, one-liner,
     swatches, voice and CTA (lines 191-206 and 256-278), the brand's Notes,
     and an "Edit brand" link
   - then "This campaign": products, offer and goal
   - the button "Looks right: write briefs"
5. **Asking in chat** ("new campaign"): the agent calls `confirmSetup`, with
   the mode chosen by the model (`src/lib/chat/tools.ts:40-48`).
   - Only the prompt tells it not to pick `brand_and_campaign` once the brand
     is ready (`src/lib/chat/instructions.ts:28`).
   - The work panel then uses whatever mode the model passed
     (`workspace.tsx:98-99`).
   - The server accepts a kit save in either mode (`setup-actions.ts:251`).

### 1.3 Why the brand step reappears

It is **not** research re-running on the same brand. `runResearch` refuses to
run unless the brand is pending: "Research already finished for this brand.
Re-running it isn't supported yet." (`src/lib/research/run.ts:86-95`). It is
also **not** a missing brand entity, because the schema has one.

Four causes, most likely first. 1 and 2 are certain from the code; which one
you hit depends on how you started the campaign:

| # | Cause | Where | Kind |
|---|---|---|---|
| 1 | **The campaign-only screen looks like the brand step.** It uses the same panel, the same "Step 1 of 3" eyebrow, and puts the Brand section (summary, notes, Edit brand) above the campaign. The chat card also reads "Step 1 of 3 · Your input" (`setup-tool-card.tsx:29`). | `setup-panel.tsx:181-206` | UX: the brand is shown where it should be summarised |
| 2 | **A new anonymous workspace.** Brands are scoped to `owner_id` with anonymous auth [D2.4]. A new browser, device, incognito window or cleared cookies gives you a new user. The same URL then creates a new brand, **re-runs research (Firecrawl plus model calls) and shows the full brand check**. | `anonymous-sign-in.tsx:16-26`, `actions.ts:31-33` (lookup is per owner) | Identity: "set up once" lasts only one browser session |
| 3 | **The agent picks the wrong mode in chat.** If the model calls `confirmSetup` with `brand_and_campaign` on a ready brand, the full kit editor opens. The rule is in the prompt only, and the client trusts the mode. | `workspace.tsx:99`, `tools.ts:45` | No server-side guard |
| 4 | **No explicit "kit approved" state.** Every screen infers it from `research_status`, and `confirmed_at` is never read. Nothing can say "approved Dec 5" or skip by kit state. | `setup-actions.ts:311`, `workspace.tsx:93-108` | Missing state |

### 1.4 Navigation today

- A returning user lands on **Home**, which shows brand cards with counts of
  ready and approved ads (`page.tsx:74-112`).
- A brand card opens the workspace on the **newest campaign**. Past campaigns
  are in the **campaign switcher** dropdown (`campaign-switcher.tsx`).
- **Approved ads are per campaign only**:
  - the Approved filter in one campaign's library
  - "Download approved (.zip)" per campaign
    (`src/app/api/campaigns/[campaignId]/approved/route.ts`)
  - There is no view across campaigns. To find an approved ad you have to
    know which campaign it was in.
- The brand kit cannot be viewed or edited outside the setup screen. Its only
  door is "Edit brand" inside a new campaign.

### 1.5 Does research re-spend on each new campaign?

- **Same brand in the same workspace: no.** Research is guarded
  (`run.ts:86-95`).
  - A new campaign does a cheap stock check of the 3 picked products via
    Shopify's `/products/<handle>.js` (`setup-actions.ts:141-176`). It uses
    no Firecrawl and no model.
  - Prices and the catalog are never refreshed after research.
- **Same URL in a new anonymous workspace: yes.** It runs the full research
  again (cause 2).
- Related bug: #59. A reload resent "Research my store". The agent answered
  "already researched", so nothing was spent, but it cluttered the chat.

---

## Step 2: How comparable tools do it

Sources: Pencil's help center was read in full. AdCreative.ai, Canva and
Jasper/Adobe pages returned 403 or 404 to our fetcher, so those claims rest on
excerpts of the official pages linked.

| | Hierarchy | Where the kit lives | When starting new work | Editing later | Finished and approved assets |
|---|---|---|---|---|---|
| **AdCreative.ai** | Account → Brand → Project → creatives | One kit per brand, set up by "Scan My Website" (name, logo, description, 3 colours from the logo). Generate stays disabled until a brand exists ([add a brand](https://help.adcreative.ai/en/articles/5713533-how-to-add-a-brand), [greyed out](https://help.adcreative.ai/en/articles/5723176-why-is-my-generate-button-greyed-out)) | Brand chosen when creating a project (picker UI unverified) | Edit/delete exists ([help](https://help.adcreative.ai/en/articles/5723731-how-can-i-edit-delete-a-brand)). Effect on old creatives unverified | Favourites, a Projects tab with filters, paid download (unverified, [Semrush KB](https://www.semrush.com/kb/1424-adcreative-ai)). Push to ad accounts ([help](https://help.adcreative.ai/en/articles/8794326-how-to-push-creatives-to-your-ad-account)) |
| **Pencil** | Workspace (= one brand) → projects and folders, plus a Brand Library and a Files Library ([workspace](https://help.trypencil.com/en/articles/9897662-what-is-a-workspace)) | Brand Library per workspace: knowledge, tone, logos, fonts, colours, "skins" ([contents](https://help.trypencil.com/en/articles/9447763-what-can-i-include-in-my-brand-library)) | Knowledge and tone go into every prompt automatically, behind a "Reference brand library" toggle that is on by default and read when the prompt is sent. Visuals are picked by hand ([models](https://help.trypencil.com/en/articles/12010889-how-do-pencil-s-ai-models-use-my-brand-library.md)) | "Defined once", applied to every later output ([setup](https://help.trypencil.com/en/articles/9423415-how-do-i-set-up-my-brand-library.md)). Past outputs: not stated | Files Library tabs (Works, Generations, Assets) with search and saved views. Approval status lives on the item, with history ([files](https://help.trypencil.com/en/articles/15229899-what-is-the-files-library-and-how-do-i-use-it.md), [approvals](https://help.trypencil.com/en/articles/16983847-how-do-approvals-work-in-pencil.md)) |
| **Canva** | Team → Brand Kits (several on paid plans). Designs live separately in Projects and folders ([organize](https://www.canva.com/help/organize-your-designs/)) | Brand Kit, filled by hand or by the Brand Kit Builder from a URL or PDF, with a review step. The Builder only runs on empty or incomplete kits ([builder](https://www.canva.com/help/brand-kit-builder/)) | Picked in the editor's Brand panel | Edits **don't** update existing designs. You re-apply colours by hand ([apply](https://www.canva.com/help/apply-brand-kit-colors/)). No versioning | Stars and folders ([starring](https://www.canva.com/help/personal-starring/)) |
| **Jasper / Adobe Express** | Jasper IQ (Brand Voice, Knowledge, Audiences) → Campaigns from one brief ([IQ](https://help.jasper.ai/hc/en-us/articles/18618654325787-Jasper-IQ)) | Brand Voice built by crawling a URL or from pasted text. Editable ([voice](https://help.jasper.ai/hc/en-us/articles/18618693085339-Brand-Voice)) | Unverified for Jasper. Adobe Express offers auto-apply or manual apply, which "may not change all elements" ([apply](https://helpx.adobe.com/express/using/apply-brand.html)) | Unverified | Unverified |

None of the four documents a scheduled "refresh from the website" re-scan or
kit versioning.

**Patterns to copy**
1. **Brand as the container.** Kit, catalog and outputs live inside it, and
   new work starts inside a brand (Pencil, AdCreative).
2. **Scan, then review once.** The draft is editable, never final truth
   (AdCreative, Canva, Jasper). We already do this.
3. **Apply the kit automatically and say so.** Read it when the prompt is
   sent, with a visible sign that it is on (Pencil's toggle). Don't make
   people re-pick it.
4. **Approval lives on the asset, with one library and filters.** Don't copy
   files into folders (Pencil, Canva stars).
5. **Old work stays as made.** Kit edits change future output (Canva,
   Pencil).

**Patterns to avoid**
1. **Silent overwrite on re-scan.** Canva's Builder may replace elements. A
   refresh should show a diff to accept.
2. **Making people re-apply the kit by hand** (Canva, Adobe "may not change
   all elements").
3. **Copies of a brand that drift** (Pencil child workspaces).
4. **Visual and verbal brand split into pieces picked separately** (Pencil),
   unless the UI says clearly which parts apply automatically.

---

## Step 3: Proposed design

> **Outcome (2026-12-06):**
> - D1 to D9 were accepted as recommended.
> - D10 changed: instead of the research cache, "Save your work" email
>   linking keeps the workspace across browsers, and the cache became a
>   follow-up.
> - The answers are logged in `docs/decisions.md` (R7 D1 to D10) and
>   `docs/spec.md`.

The starting position mostly holds, and most of the schema for it already
exists. Where the audit and research push back:

- **The data model needs a state, not an entity.** The brand is already
  top-level, the kit is already 1:1 and campaigns are already 1:n. The bug is
  presentation (cause 1), identity (cause 2) and a missing guard (cause 3).
- **"Set up once" needs a cross-session answer** (cause 2), or it holds only
  until the cookie goes. See D10.
- **One chat per brand stays.** A chat per campaign would make the kit feel
  more "fresh" each time, but it would lose the brand-wide feedback history
  and standing notes the agent reads.

### Decisions (recommendation first)

**D1. Information architecture.**
- **Home**: brands, each card with **New campaign** and its 3 latest
  campaigns as links.
- **Brand workspace**: the chat stays left. The work panel gets three
  brand-level tabs: **Campaigns** (the switcher, as today), **Approved** (the
  library across campaigns) and **Brand kit** (view and edit).
- A returning user with one brand lands on Home. One click on the card opens
  the newest campaign, as today.
- No new routes. The tabs live in the URL (`?view=approved|kit`), like
  `?campaign=`.

**D2. New-campaign flow.** See the three flows below.
- An approved kit means the campaign screen shows **no Brand section**. It
  shows one kit row (D3), with eyebrow "New campaign", products, offer and
  goal.

**D3. Kit inside campaign creation and chat.**
- **A. Collapsed summary card** (today's BrandSummary):
  - for: already built
  - against: it sits first and reads as a step, which is cause 1
- **B. Header chip plus a kit tab** *(recommended)*:
  - Logo, name and 3 swatches in the workspace header, always visible.
    Clicking it opens the Brand kit tab.
  - On the new-campaign screen, one line: "Using **Loopy** kit · approved
    5 Dec · Edit".
  - In chat, the agent says nothing about the kit unless asked.
  - Against: one more header element on phones (the chip shrinks to the logo).
- **C. Persistent side panel**:
  - for: always in view
  - against: a third column next to chat and work panel won't fit at 1280 px
    or on phones

**D4. Editing the kit later.**
- Edits apply to **future** briefs, renders, edits and regenerations.
- Approved ads never change (they're locked).
- After saving, one line offers: "N ready ads were made with the old kit.
  Regenerate them?" as an explicit button, never automatic.
- A **timestamp is enough**: an ad version is "older kit" when its
  `created_at < brand_kits.kit_updated_at`.
- The exact prompt already lives on each `ad_versions` row, so no kit
  versioning table is needed.

**D5. Campaign overrides.**
- **Not now.** Campaign-scoped standing notes already cover tone ("for this
  campaign, more playful").
- An accent colour override is cut: the kit's palette goes to the image model
  as guidance, not as exact paint.

**D6. Staleness.**
- **Catalog** (free: Shopify `products.json`, no Firecrawl, no model):
  re-read in the background when the new-campaign screen opens if the last
  sync is over 24 h old. The screen shows "Catalog checked 2 min ago".
- **Brand details** (Firecrawl plus a flagship model): only from **Brand kit →
  "Refresh from site"**, which shows a diff of changed fields to accept one by
  one. It is never automatic, and a field the user edited is never
  overwritten (provenance `user`).

**D7. Approved ads.**
- **Both.** The per-campaign filter and zip stay, plus a brand-level
  **Approved** tab that:
  - filters by campaign, product and angle
  - downloads one ad, the selection, or all as a zip
  - opens the ad's drawer
  - has "Iterate in chat", which opens the ad's campaign with the ad attached
    to the chat box
- An approved ad stays locked. Iterating means "Make a variation", a new ad
  from its brief, or unapproving first.

**D8. Status model.** See the diagram below.
- Kit: `draft → approved`. Saving an edit keeps it `approved` and bumps
  `kit_updated_at`.
- Campaign: `active ↔ archived`. Archiving only hides it from the switcher
  and the Home links.
- Ad: unchanged.

**D9. Agent behaviour.**
- The brand state block gets "Brand kit: approved 5 Dec (last edited …)".
- `confirmSetup`'s mode is **decided on the server** from kit state: the
  model's mode is ignored, and the tool schema drops the field.
- The agent loads no extra kit text: `writeBriefs` and the jobs read the kit
  from the database.
- Pauses stay at campaign setup (products, offer) and briefs. The agent never
  edits the kit itself. A kit change in chat points to the Brand kit tab.

**D10. Multiple brands and "once" across sessions.**
- Multiple brands per user are already supported (unique owner plus domain),
  so keep it. Cut brand switching beyond Home.
- For cause 2, recommend a **shared research cache keyed by domain**: a
  second visitor's brand copies the products and kit draft from the newest
  successful research under 7 days old, then confirms its own copy.
  - That saves Firecrawl and model spend.
  - It is public store data, but it is still a cross-user read.
  - Alternative: "Save your work" email linking (out of scope today, §7).

### Entity relationships

```mermaid
erDiagram
  BRAND ||--|| BRAND_KIT : "has one (kit_status, kit_updated_at)"
  BRAND ||--o{ PRODUCT : catalog
  BRAND ||--|| CHAT : "one chat"
  BRAND ||--o{ STANDING_NOTE : "brand-wide or per campaign"
  BRAND ||--o{ CAMPAIGN : "many (archived_at)"
  CAMPAIGN }o--o{ PRODUCT : campaign_products
  CAMPAIGN ||--o{ BRIEF : ""
  BRIEF ||--|| AD : "one ad per brief"
  AD ||--o{ AD_VERSION : "iterations (append-only)"
  AD |o--o| AD_VERSION : "approved_version_id"
```

### Status transitions

```mermaid
stateDiagram-v2
  state "Brand kit" as K {
    [*] --> draft: research done / Fill it in myself
    draft --> approved: Confirm (first campaign)
    approved --> approved: Save edit (kit_updated_at bumps)
  }
  state "Campaign" as C {
    [*] --> active: Confirm setup
    active --> archived: Archive
    archived --> active: Unarchive
  }
  state "Ad (unchanged)" as A {
    [*] --> queued
    queued --> generating
    generating --> checking_text
    checking_text --> ready
    generating --> failed
    checking_text --> failed
    failed --> queued: Retry
    ready --> queued: edit / regenerate
    ready --> approved: Approve (locks)
    approved --> ready: Unapprove
  }
```

### New-campaign flows

**Case 1: first-ever brand**
```mermaid
flowchart LR
  U[Paste URL on Home] --> C{Research cache under 7 days for domain?}
  C -- yes --> Copy[Copy products + kit draft]
  C -- no --> R[Research ~70 s]
  Copy --> S[Brand check + first campaign\nkit_status = draft]
  R --> S
  S -- Confirm --> A[kit approved\ncampaign active] --> B[Briefs: pause 2] --> G[Ads render]
```

**Case 2: existing brand, approved kit**
```mermaid
flowchart LR
  H[Home card: New campaign\nor workspace header] --> N[New campaign screen\nkit row only, no Brand section]
  N -. catalog older than 24 h .-> Sync[Re-read products.json\nin the background]
  N -- Confirm --> B[Briefs: pause 2] --> G[Ads render]
  N -. Edit kit .-> T[Brand kit tab] -.-> N
```

**Case 3: existing brand, kit never approved** (research finished, setup never confirmed)
```mermaid
flowchart LR
  H[Home card: Finish setup] --> S[Brand check + first campaign\nsame as case 1, no research]
  S -- Confirm --> A[kit approved] --> B[Briefs: pause 2]
```
In case 3, a "New campaign" click goes to this same screen with the copy
"Approve your brand kit first. You'll only do this once."

### Wireframes

**Home (returning user)**
```
┌──────────────────────────────────────────────────────────┐
│ Make ads for a store   [ Your Shopify store URL   ][Make]│
│                                                          │
│ YOUR BRANDS                                              │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ [logo] Loopy  loopycases.com        [+ New campaign] │ │
│ │ ●●● swatches · 12 approved · 3 ready · 2 h ago       │ │
│ │ Recent: Loopy · December 2 · Loopy · December · All →│ │
│ └──────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ [logo] Acme   acme.com               [Finish setup]  │ │
│ │ Brand kit not approved yet                           │ │
│ └──────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

**New campaign (approved kit)**
```
┌ ← Brands  [logo Loopy ●●●]  loopycases.com   Notes  [+] ┐
├───────── chat ─────────┬─ Campaigns | Approved | Brand kit ┤
│ …                      │ NEW CAMPAIGN                    │
│                        │ Using Loopy kit · approved 5 Dec│
│                        │                           Edit →│
│                        │ Name   [Loopy · December 3    ] │
│                        │ Goal   [                      ] │
│                        │ Offer  [        ] code [    ]   │
│                        │ Products (3)   catalog 2 min ago│
│                        │ [img Leopard][img Daisy][+ Add] │
│                        │                                 │
│                        │        [Cancel] [Write briefs →]│
└────────────────────────┴─────────────────────────────────┘
```

**Approved library (brand-wide)**
```
┌─ Campaigns | Approved (12) | Brand kit ───────────────────┐
│ Campaign [All ▾]  Product [All ▾]  Angle [All ▾]          │
│                       [Select] [Download all (.zip)]      │
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐                               │
│ │9:16│ │9:16│ │9:16│ │9:16│   each: ✓ · campaign · v3     │
│ │    │ │    │ │    │ │    │   click → drawer:             │
│ └────┘ └────┘ └────┘ └────┘   Download · Iterate in chat  │
│                               · Unapprove                 │
└───────────────────────────────────────────────────────────┘
```

### Schema changes (migration outline)

```sql
-- 1. Explicit kit state
create type public.kit_status as enum ('draft', 'approved');
alter table public.brand_kits
  add column kit_status public.kit_status not null default 'draft',
  add column kit_updated_at timestamptz;          -- last approved edit
-- confirmed_at stays: first approval time

-- 2. Catalog freshness
alter table public.brands add column catalog_synced_at timestamptz;

-- 3. Campaign archive
alter table public.campaigns add column archived_at timestamptz;

-- 4. Brand-wide approved library
create index on public.ads (owner_id, approved_at) where approved_version_id is not null;

-- 5. (D10: not chosen, follow-up) research cache, readable by service role only
create table public.research_cache (domain text primary key, researched_at timestamptz,
  kit jsonb not null, products jsonb not null, suggested jsonb);
```

**Migration path for existing rows**
- `kit_status = 'approved'`, and `confirmed_at = coalesce(confirmed_at,
  brands.updated_at)`, for every brand with `research_status = 'ready'`.
  Brands researched before E4 have no `confirmed_at`.
- `kit_updated_at = confirmed_at`.
- `catalog_synced_at = max(products.updated_at)` per brand.
- `archived_at` stays null for all campaigns.
- Saved chats with an open `confirmSetup` call keep working. Once the server
  decides the mode, the stored `mode` input is ignored.
