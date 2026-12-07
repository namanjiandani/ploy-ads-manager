# R10 design input: Brand → Product → Ad (no campaigns, scoped agent sessions)

- Mocks: [Brand → Product → Ad mocks](https://claude.ai/artifact/1cxabkagTfSJ4Y9wYf7GCf) (Claude artifact, 2026-12-07; needs claude.ai sign-in). Six screens: Products tab, product page (composer, briefs + run session, ads + ad drawer session), Ads tab, Brand kit · Saved artifacts.
- Status: design input, written by Naman and agreed in the R10 design session (2026-12-07). The decisions it led to are R10 D1–D12 in `../decisions.md`; `../spec.md` is the source of truth and wins where the two differ.
- Changes agreed after this draft (see R10 decisions): no global chat pane, one agent session per run and per ad (D2); research runs outside the chat (D3); suggested products stay in `brand_kits.sources` (D9); multi-product Create ads as separate runs (D4); expand/contract migration on an integration branch (D11).

---


Status: Draft ready for implementation  
Scope: Replaces the `Brand -> Campaign -> Products -> Ads` hierarchy in `ploy-ads-manager` with a direct `Brand -> Product -> Ads` experience, single-product ad generation, and reusable **Saved Artifacts**.

---

## 1. Goals & What Stays Untouched

### Goals
1. **Eliminate campaign clutter.** Users never name, switch, or archive campaigns. After approving their Brand Kit, they go directly to products and ads.
2. **One product per generation flow.** Every ad creation flow targets a single Shopify product, defaulting to **3 angle variations** (adjustable 1–6). No multi-product batching, jump bars, or add/remove-from-campaign mechanics.
3. **Reusable Saved Artifacts.** Users can save any product-ad generation configuration (goal, offer, angle count/mix, extra creative rules) as a named **Artifact** and apply it in one click when creating ads for any other product.

### Unchanged from current `docs/spec.md`
- Store detection and Shopify-only research (`researchStore`, `/products.json`, Firecrawl `branding`).
- Brand Kit fields, provenance badges (`Scraped`, `Inferred`, `You`, `Missing`), and Refresh from site diff flow.
- Pause 2 brief approval (`generateAds` with `toolApproval: 'user-approval'`), brief validation rules, and code-formatted Shopify prices.
- Background image generation pipeline (`one job per ad`, GPT Image 2.6 Sunburst + Nano Banana 2.1 fallback, Claude Sonnet 5.5 OCR & safe-band check, retry logic).
- Ad Detail drawer (Safe area overlay, Story preview, direct Headline/CTA edit, Feedback box, Version history & Restore, Approve/Unapprove, Reject/Restore, keyboard shortcuts `A / X / U / ← / →`, Download PNG).
- Auth & RLS (`DEMO_USER_EMAIL` / anonymous sign-in / Save your work, `owner_id = auth.uid()`).

---

## 2. Information Architecture & URL State

### Routes
- **`/` (Home):** Store URL input + simplified brand cards (logo, name, domain, `N approved ads · M products`, last activity). Clicking a card opens `/brands/[brandId]`. Draft brands show `Brand kit not approved yet` with **Finish setup**. No "New campaign" button or campaign links.
- **`/brands/[brandId]` (Brand Workspace):** Two-pane layout (Chat on left ~400 px, Work panel on right; mobile switches between Chat and Work tabs).
  - While `brand_kits.kit_status = 'draft'`: work panel shows Research Progress or **Pause 1 (Brand Kit Setup)**. Tabs are hidden until the kit is approved.
  - Once `brand_kits.kit_status = 'approved'`: work panel shows three top-level tabs plus the Brand Kit chip in the header:
    - **Products** (default, `?view=products` or omitted)
    - **Ads** (`?view=ads`)
    - **Brand Kit** (`?view=kit`)

### Query Parameters (no route remount so Chat stays persistent)
- `?view=products|ads|kit` — Active top-level tab. Default: `products`.
- `?product=<productId>` — Opens the dedicated **in-panel Product Detail view** inside the work panel (keeping the Chat pane live on the left).
- `?create=1` — When paired with `?product=<productId>`, opens/focuses the Create Ad composer for that product.
- `?filter=approved|to_review|rejected|all` — Active review filter on the Ads tab or Product Detail view.

### Default Landing Behavior
- **Right after Pause 1 (Brand Kit confirmed):** Lands on **Products** (`?view=products`) with a **Suggested to start** strip of 3 research-picked products above the catalog gallery.
- **Returning to an approved brand:** Lands on **Products** (`?view=products`), with products that already have ads surfaced clearly.

---

## 3. Screen-by-Screen UX Specification

### 3.1 Pause 1: Brand Kit Setup (Blocking, Draft Only)
- Same Brand section as current `docs/spec.md` §1.4 (Logo, Name, Colours, Fonts, One-liner, Audience, Voice, Imagery style, Default CTA, Proof points, Words/claims to avoid, provenance badges).
- **Removed:** The entire "This campaign" section (campaign name, goal, offer, product picker, ideas per product).
- **Left out of your brand (`set_aside`):** If research set aside time-limited promotions (e.g., "Holiday 20% off"), each item offers **Save as artifact** (pre-creates an `ad_artifacts` entry with that offer text so it is ready to apply on any product).
- **Primary CTA:** **Confirm brand kit** (replaces "Looks right: write briefs"). Sets `kit_status = 'approved'`, `confirmed_at = now()`, `kit_updated_at = now()`, completes `confirmSetup`, and lands the user on the **Products** tab.

### 3.2 Products Tab (`?view=products`)
A gallery of all Shopify products for the brand.

1. **Header bar:**
   - Title: **Products** + catalog count and freshness (`238 products · Checked 2h ago`; auto-refreshes `products.json` in background if `catalog_synced_at > 24h`).
   - Search input (matches title, product type, tags).
   - Filter chips: **All · Has ads · Needs review · On sale · New · Bestsellers** + **Type** dropdown (hide any chip that matches 0 or all products).
2. **Suggested to start strip** (shown when brand has 0 ads, or collapsible once ads exist):
   - The 3 products picked during `researchStore` (`products.suggested_rank`), each showing packshot, title, price, one-line `suggested_reason`, and a **Create Ad** button.
3. **Product Gallery Grid** (1 card per product, never per variant; paged at 60 with **Show more**):
   - Products with existing ads sort first under default sort (or clearly grouped/badged).
   - Each card shows:
     - Packshot image, title, price (with compare-at struck if on sale).
     - **Ad status summary** when ads exist: e.g., `2 approved · 1 to review` or `3 generating` (muted `No ads yet` when none).
     - Catalog badge if applicable (`Bestseller`, `New`, `On sale`).
     - Primary action on card hover/footer: **Create Ad** (navigates to `?view=products&product=<id>&create=1`). Clicking the card body navigates to `?view=products&product=<id>`.
   - **Unsuitable products:** Gift cards and dropped products remain hidden. Sold-out or no-photo products are shown disabled with the reason. Images under 800 px long side remain pickable with a small soft-photo warning inside Product Detail.

### 3.3 Product Detail View — Dedicated In-Panel Studio (`?view=products&product=<productId>`)
Replaces the campaign page as the core creation & iteration workspace for a single product.

1. **Top Breadcrumb & Product Header:**
   - Back link: `← Products` (returns to `?view=products`, preserving search/filter state where possible).
   - Product packshot thumbnail, title, price / compare-at price, product link to Shopify store, and status counts (`2 approved · 1 to review`).
   - Header actions: **Create Ad** (opens/expands the Create Ad composer if collapsed) and **Download approved (.zip)** (enabled when this product has >= 1 approved ad).
2. **State A — Create Ad Composer** (expanded by default when the product has 0 ads or when `?create=1`; collapsible otherwise):
   - **Saved Artifacts strip** (shown when brand has >= 1 active artifact): clickable chips (e.g., `Holiday 20% Off`, `Evergreen UGC`) + a quiet **Manage** link (opens Brand Kit -> Saved Artifacts). Clicking a chip fills Goal, Offer, Variations count, Preferred angles, and Extra rules. Clicking an active chip again clears it.
   - **Variations count:** Segmented control or stepper `1–6`, **default 3** ("3 angle variations").
   - **Brief settings** (cleanly expanded if an artifact is selected or user clicks to expand; compact toggle row when empty so the default flow is 1 click):
     - **Goal:** Optional preset chips (`Launch · Sale · Seasonal · Evergreen`) + editable one-line goal. Selecting `Sale` reveals Offer fields.
     - **Offer:** Optional `text`, `code`, `ends_at`. (`offer` angle is unlocked only when offer text is set.)
     - **Extra rules / direction:** Optional short text or bullet list for this run (e.g., "Warm golden-hour lighting, emphasize durability").
     - **Reference photo:** Defaults to first available packshot, with **Change** to pick from the product's Shopify images.
   - **Footer actions:**
     - **Save as artifact** (quiet secondary button; enabled whenever any setting — goal, offer, rules, or custom count — is set; opens a compact inline/popover input for artifact name and saves to `ad_artifacts`).
     - **Write briefs ->** (primary CTA; creates an `ad_runs` row and triggers the agent's `writeBriefs` for this single product).
3. **State B — Brief Editor (Pause 2, Blocking)** (shown in-panel when `generateAds` awaits approval for this product):
   - Same single-product brief cards as current `docs/spec.md` §1.5: angle chip, headline (<= 40 chars), CTA (<= 20 chars, <= 4 words), code-formatted price with `Show price` toggle, scene (<= 700 chars), **Photo** thumbnail with **Change**, **Rewrite**, **Remove** (down to 1).
   - Product-level controls: **Add angle** (up to 6) and **Write my own**.
   - Header includes **Save as artifact** so the user can save the run's configuration + chosen angle mix even after tweaking briefs.
   - Totals bar (`3 ads · about 30 s · about $0.18`), daily limit warning if applicable, **Generate** (approves `generateAds`), and **Cancel** (denies tool call).
4. **State C — Product Ads Grid** (shown below header whenever this product has >= 1 ad):
   - Filter pills: **To review · Approved · Rejected · All** (default: **To review** while unreviewed/generating ads exist, else **Approved**).
   - Bulk/secondary actions: **Reject the rest** (once >= 1 ad is approved, with Undo) and **More angles** (asks agent for another set of briefs excluding angles already generated for this product, default 3).
   - 9:16 ad cards with live Realtime states (`queued`, `generating`, `checking_text`, `ready`, `failed`, `Approved`, `Rejected`, `Older kit` badge, OCR warning badge), hover/touch `✓ Approve` and `✕ Reject` (with Undo + **Make another** toast).
   - Clicking any card opens the existing **Ad Detail Drawer**.

### 3.4 Ads Tab (`?view=ads`)
The brand-wide creative library and primary export surface.

1. **Header bar:**
   - **Main `Create Ad` CTA** (primary button): opens a fast **Pick a product** modal/sheet (search + 3 suggested products + active products, single-select). Picking a product navigates directly to `?view=products&product=<id>&create=1`.
   - **Select** toggle (for multi-select export) and **Download (.zip)** button (downloads selection or all filtered approved ads).
2. **Filters:**
   - Status pills: **Approved** (default when >= 1 approved ad exists) · **To review (N)** (auto-selected when 0 approved ads exist and N > 0) · **Rejected** · **All**.
   - Secondary dropdowns: **Product** (All or specific product), **Angle** (All or specific angle), **Artifact** (All or specific saved artifact used).
3. **Ad Grid:**
   - Shows matching 9:16 cards across all products, newest first.
   - Each card displays the image, status badge (`✓` if approved, progress/warning if in review), product name, angle chip, and `v<n>`.
   - Clicking a card opens the **Ad Detail Drawer**, which includes an **Open product** link (`?view=products&product=<id>`) and **Iterate in chat** (attaches the ad to chat).
4. **Export ZIP Structure:**
   - Folder per product: `<product-handle>/<angle>-v<n>.png`.
   - Root `ads.csv` columns: `file, product, product_url, angle, headline, cta, artifact_name, offer_text, offer_code, approved_at`.
5. **Empty states:**
   - Zero ads in brand: "No ads yet. Pick a product to generate your first set of on-brand ads." + **Create Ad** CTA.
   - Zero approved (with ads in review): automatically shows **To review** filter; if user manually clicks **Approved**, shows "Nothing approved yet. Review your generated ads and approve the ones ready to run."

### 3.5 Brand Kit Tab (`?view=kit`)
- Keeps the existing Brand Kit editor (read-only by default, **Edit** / **Save**, `Older kit` regenerate offer, **Refresh from site** diff) and **Brand Notes** (`standing_notes`, now strictly brand-wide).
- **Adds: Saved Artifacts section** (right below Brand Notes):
  - Lists all active `ad_artifacts` for the brand: name, summary pills (goal preset, offer text/code, `N variations`, rule count), **Edit**, and **Archive** (soft delete via `archived_at`).
  - **+ New artifact** button to create a reusable recipe directly.

---

## 4. Saved Artifacts Specification

### What an Artifact Saves
An artifact is a reusable, product-agnostic creative & offer recipe:
- `name` (text, required, e.g., "Holiday 20% Off", "Evergreen Social Proof")
- `goal_preset` (`launch | sale | seasonal | evergreen`, nullable)
- `goal` (text, nullable)
- `offer` (jsonb, nullable: `{ text, code?, ends_at? }`)
- `ideas_count` (smallint, 1–6, default 3)
- `preferred_angles` (`ad_angle[]`, nullable — if set, `writeBriefs` prioritizes these angles)
- `rules` (text[], default `'{}'` — extra creative instructions injected into brief & image prompts for runs using this artifact; replaces campaign-scoped standing notes)

### Lifecycle & Semantics
- **Creating:** From (1) Create Ad composer (**Save as artifact**), (2) Brief Editor header (**Save as artifact**), (3) Brand Kit -> Saved Artifacts (**+ New artifact**), (4) Pause 1 `set_aside` items (**Save as artifact**), or (5) Chat (`saveArtifact` tool).
- **Applying:** Clicking an artifact chip in a product's Create Ad composer populates the composer fields and sets `artifact_id` on the resulting `ad_runs` row. Users can still tweak fields for that single run without mutating the saved artifact.
- **Editing / Archiving:** Editing an artifact updates future runs only; existing `ad_runs`, `briefs`, and `ads` retain their snapshot values. Archiving sets `archived_at` so it leaves the composer chips while historical `ads.csv` exports still resolve its name.

---

## 5. Data Model & Migration Plan (Supabase)

### Target Entity Relationship
```text
brands ─1:1─ brand_kits
  │
  ├─< products
  ├─< ad_artifacts (reusable recipes, soft-archived)
  ├─< ad_runs (internal single-product generation run; optional FK -> ad_artifacts)
  ├─< briefs ─< ads ─< ad_versions (parent_version_id -> ad_versions)
  │              ├─< jobs
  │              └─< feedback
  ├─< standing_notes (brand-wide only)
  └─1:1─ chats ─< chat_messages
```

### New Tables

**`ad_artifacts`** (RLS: `owner_id = auth.uid()`)
| Column | Type | Notes |
|---|---|---|
| `id`, `owner_id`, `created_at`, `updated_at` | standard | §3.1 conventions |
| `brand_id` | uuid not null | FK -> `brands(id)` on delete cascade |
| `name` | text not null | Unique per active brand artifact (recommended) |
| `goal_preset` | text null | `launch`, `sale`, `seasonal`, `evergreen` |
| `goal` | text null | |
| `offer` | jsonb null | `{ text, code?, ends_at? }` |
| `ideas_count` | smallint not null default 3 | Check 1..6 |
| `preferred_angles` | `ad_angle[]` not null default `'{}'` | Optional angle preferences |
| `rules` | text[] not null default `'{}'` | Extra prompt rules (replaces campaign notes) |
| `archived_at` | timestamptz null | Soft delete |

**`ad_runs`** (internal batch metadata, no user-facing "campaign" UI; RLS: `owner_id = auth.uid()`)
| Column | Type | Notes |
|---|---|---|
| `id`, `owner_id`, `created_at`, `updated_at` | standard | |
| `brand_id` | uuid not null | FK -> `brands(id)` on delete cascade |
| `product_id` | uuid not null | FK -> `products(id)` on delete cascade |
| `artifact_id` | uuid null | FK -> `ad_artifacts(id)` on delete set null |
| `goal_preset` | text null | Snapshot at run creation |
| `goal` | text null | Snapshot at run creation |
| `offer` | jsonb null | Snapshot `{ text, code?, ends_at? }` |
| `ideas_count` | smallint not null default 3 | Check 1..6 |
| `rules` | text[] not null default `'{}'` | Snapshot of artifact/run rules |

### Modified & Removed Tables
- **`products`:** Add `suggested_rank smallint null` (1–3) and `suggested_reason text null`, populated by `researchStore` (replaces `campaign_products.reason`).
- **`briefs`:** Replace `campaign_id` with `brand_id uuid not null` (FK -> `brands`) and `run_id uuid not null` (FK -> `ad_runs`). Keep `product_id`, `angle`, `headline`, `cta`, `show_price`, `scene`, `reference_image_url`, `status`, `set_no`, `model`.
- **`ads`:** Replace `campaign_id` with `brand_id uuid not null` (FK -> `brands`) and `run_id uuid not null` (FK -> `ad_runs`). Keep `brief_id`, `product_id`, `status`, `status_changed_at`, `current_version_id`, `approved_version_id`, `approved_at`, `rejected_at`, `warning`, `error`.
- **`feedback`:** Replace `campaign_id` with `brand_id uuid not null` (FK -> `brands`). Keep `ad_id` nullable.
- **`standing_notes`:** Drop `campaign_id`. All standing notes are brand-wide (`brand_id`).
- **Drop tables:** `campaign_products` and `campaigns` (in a clean migration once data/references are migrated or reset for dev/demo).

### Updated Realtime Subscriptions
| Table | Filter | Events | Purpose |
|---|---|---|---|
| `ads` | `brand_id=eq.{brandId}` | INSERT, UPDATE | Live status updates across both Product Detail and Ads tab |
| `ad_versions` | `ad_id=in.(...)` (visible ads) | INSERT | Version strip & new images |
| `brands` | `id=eq.{brandId}` | UPDATE | Research progress checklist |

---

## 6. Agent Tools & Chat Behavior

### Context Injected into `POST /api/chat`
Per request, `instructions` includes:
- Brand Kit summary, `kit_status`, `kit_updated_at`, and active brand-wide `standing_notes`.
- Active **Saved Artifacts** (`id`, `name`, `goal_preset`, `offer`, `ideas_count`).
- Current UI context passed via chat request metadata: `{ activeView, activeProductId?, attachedAdId? }`.
- If `activeProductId` is set: that product's details and its ads (`id`, `angle`, `headline`, `status`, review state). Otherwise: a compact summary of products that have ads.

### Tool Changes
| Tool | Change | Signature & Behavior |
|---|---|---|
| `researchStore` | Minor update | Saves top 3 picks to `products.suggested_rank` and `products.suggested_reason`. |
| `confirmSetup` | **Simplified (Pause 1)** | Input: `{ brandId }`. No `products` param. Client renders Brand Kit only (`draft`), calls `addToolOutput({ confirmed: true })`. If kit is already `approved`, agent does not call `confirmSetup`. |
| `addProducts` | **Removed** | No multi-product campaigns. |
| `writeBriefs` | **Single-product** | Input: `{ brandId, productId, artifactId?, goalPreset?, goal?, offer?, rules?, count?: 1..6 (default 3), excludeAngles?, referenceImageUrl? }`. Creates an `ad_runs` row, writes `count` briefs for that single product, returns `{ runId, briefIds[], angles[] }`. Enforces: `offer` angle only when `offer` is set; injects `ad_runs.rules` + brand `standing_notes`. |
| `generateAds` | **Run-scoped (Pause 2)** | Input: `{ brandId, productId, runId }`. `toolApproval: 'user-approval'`. Reads `proposed` briefs for `runId`, checks daily limit, creates `ads` + `jobs`, triggers `/api/jobs/run` in parallel. |
| `saveArtifact` | **New** | Input: `{ brandId, name, goalPreset?, goal?, offer?, ideasCount?, preferredAngles?, rules? }`. `toolApproval: 'user-approval'` (card: "Save artifact '<name>' for future products?"). Inserts into `ad_artifacts`. |
| `proposeStandingNote` | **Simplified** | Input: `{ text, kind: 'avoid' \| 'rule' }`. Always brand-wide; drop `scope` and `campaignId`. |
| `editAd`, `regenerateAd`, `askUser` | Unchanged | Same feedback routing rules; `regenerateAd` reads `ad_runs` for offer/rules context. |

### Single-Product Chat Guardrail
- If the user asks in chat to make ads for **one** product (e.g., "Make holiday 20% off ads for Leopard Case"): the agent resolves the product, navigates/targets that `productId`, calls `writeBriefs` (with `offer` / `goalPreset`), and triggers Pause 2 (`generateAds`).
- If the user names **multiple** products in one message (e.g., "Make ads for Leopard and Matte Black"): the agent uses `askUser` to pick which product to start with, and notes that they can save the setup as an Artifact to run on the second product next.
- If the user asks to make ads without naming a product and no product is open: the agent uses `askUser` with the 3 suggested products as quick-reply options.

---

## 7. Implementation Plan (Recommended PR Breakdown)

1. **PR 1 — Schema, Migration & Types:** Add `ad_artifacts`, `ad_runs`, `products.suggested_rank/reason`; add `brand_id`/`run_id` to `briefs` and `ads`; migrate `feedback.brand_id`; drop `standing_notes.campaign_id`, `campaign_products`, `campaigns`; update RLS, Realtime publication, and generated TypeScript types.
2. **PR 2 — Server Actions, Agent Tools & Export:** Simplify `confirmSetup` (kit-only), update `writeBriefs` and `generateAds` for single-product `ad_runs`, add `saveArtifact` tool + artifact CRUD server actions, remove `addProducts` and campaign actions, update ZIP/CSV export (`<product>/<angle>-v<n>.png` + `ads.csv` with artifact/offer fields).
3. **PR 3 — Workspace Shell, Home & Products Gallery:** Simplify `/` brand cards; update `/brands/[brandId]` to `Products | Ads | Brand Kit` tabs; build the Products gallery (`Suggested to start`, search/filters, ad status counts, **Create Ad** action); update Pause 1 to Brand Kit only (with `set_aside` -> **Save as artifact**).
4. **PR 4 — Product Detail Studio, Ads Tab & Saved Artifacts UI:** Build the dedicated in-panel Product Detail view (`?product=<id>`) with Create Ad composer, artifact chips, single-product Brief Editor, and Product Ads grid; update the Ads tab with main **Create Ad** product picker and smart `Approved / To review / Rejected / All` filters; add **Saved Artifacts** management to Brand Kit; update `docs/spec.md` and `docs/decisions.md`.
