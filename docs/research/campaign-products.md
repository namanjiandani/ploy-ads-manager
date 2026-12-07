# R9: Campaign products, the product picker and briefs per product

Code audit and desk research for #135, done 2026-12-07. No app code was
changed. Step 1 cites this repo at commit 1e7bf25 (R8 and #134 merged).
Step 2 cites vendor docs; a claim marked "Unverified" came from a search
snippet, a forum or a third-party write-up.

**The question:** how should a campaign get its products, how should the
picker work for a 6-product and a 600-product store, how many briefs each
product gets, and what happens when products change later (#125)? This
must fit R7 (brand → kit, campaigns, Approved library) and R8 (review
states, Remove from campaign).

> **Outcome (2026-12-07):** the owner accepted D2–D10 as recommended. D1
> changed after the owner asked what evidence supports suggesting 3 products
> rather than 1. None does: 3 came from our own D2.1 (5 Dec) judgement, and
> the research shows tools either take what the user names (Meta, Google) or
> offer a "best sellers" mode next to hand-picking (Klaviyo). D1 is now
> **intent first**: products named in chat are preselected; otherwise the
> field starts empty with "What are you promoting?" search and a "Suggest
> products for me" button that fills 3 with reasons. Logged as R9 D1–D10 in
> `docs/decisions.md`, `docs/note.md` and `docs/spec.md`.

**Owner's starting position:** starting a campaign opens a product picker,
add as many products as you like, 3 briefs per product on different hooks,
and an open question on how many to preselect (0, 1 or 3).

---

## Step 1: Audit of today

### 1.1 From store to app
- **When.** Research's catalog step reads the store (`src/lib/research/run.ts:93-96`)
  and stamps `catalog_synced_at` (`run.ts:106`). The new-campaign screen
  re-reads it if older than 24 h (`setup-actions.ts:123-150`,
  `src/lib/store/sync.ts:22`). Products the store dropped become
  `available=false`, never deleted (`sync.ts:48-52`). Stock for up to 10
  picked products is re-checked from `/products/<handle>.js`
  (`setup-actions.ts:158-193`).
- **How many.** The whole catalog: Shopify `/products.json`, 250 per page, up
  to 40 pages (`src/lib/store/shopify.ts:10-11, 70-85`). Research's model sees
  only the top 60 ranked candidates (`src/lib/research/candidates.ts:13, 22-36`).
- **What's stored** (`supabase/migrations/20261205221831_data_model.sql:93-111`):
  shopify_id, handle, title, product_type, tags, price, compare_at_price,
  available, images (jsonb: url, width, height, kind, variant_ids), page_copy
  (filled at brief time by a Firecrawl scrape, `src/lib/briefs/product-facts.ts:46-69`),
  published_at.
  - An image is a "packshot" if it's linked to a variant, otherwise
    "lifestyle" (`shopify.ts:126-136`).
  - **No variants table.** Price and compare-at come from the first available
    variant, `available` is true if any variant is (`shopify.ts:109-125`).
  - **No collections.** Only `product_type` and `tags` can group products.
- **Products belong to the brand** (`brand_id`). `campaign_products` joins
  them to a campaign, with `position`, `reason` and `removed_at` (R8).

### 1.2 How a campaign gets its products
- **Preselected 3, with reasons, editable.**
  - First campaign: research's model returns exactly 3 picks with reasons,
    told "a bestseller, something on sale, something new, a clear hero
    product" (`src/lib/research/prompt.ts:43-50`). Code fills gaps from a
    ranking: available, has a packshot, bestseller/new tags ×2, on sale,
    then newest (`candidates.ts:22-36`, `run.ts:177-188`).
  - Later campaigns: `freshPicks` prefers products not in the last campaign
    (`setup-actions.ts:369-384`).
- **Count:** `LIMITS.productsPerCampaign = {suggested: 3, min: 1, max: 5}`
  (`src/lib/limits.ts:7`). `suggested` isn't read; 3 is hard-coded in four
  places (`setup-actions.ts:83, 377`, `run.ts:184`, `prompt.ts:50`).
- **What the user sees** (`src/components/workspace/setup/campaign-section.tsx:161-236`):
  a row per product (photo, title, price, reason, sold-out badge, price
  changed note, Swap, Remove) and an Add tile under 5. Swap and Add open a
  searchable command list of the whole catalog with thumbnail and price
  (`product-picker.tsx:20-83`). In-campaign, sold out and no-photo products
  are disabled with that label (`product-picker.tsx:52`).
- **Chat:** the agent can only open this screen (`confirmSetup`); it can't
  choose products (`src/lib/chat/tools.ts:40-50`).

### 1.3 What a brief is
- **Row** (`data_model.sql:135-151`): campaign, product, `angle` (offer,
  problem-solution, social-proof, lifestyle, gift, feature), headline, cta,
  show_price, scene, `reference_image_url`, `status` (proposed, approved,
  discarded), set_no, model.
- **Writer:** one text call per product, all in parallel
  (`src/lib/briefs/write.ts:118-135`), on `openai/gpt-6.2-astra` with
  `gpt-6-luna` as fallback (`src/lib/config.ts:11, 14`). The prompt carries
  the kit, proof points, campaign goal and offer, product facts, avoid list,
  rules and allowed angles, then "write exactly N" (`src/lib/briefs/prompt.ts:102-143`).
  Code checks run after; one rewrite call if any fail (`write.ts:207-222`).
- **Per product:** 3 by default, 1–6 allowed (`limits.ts:6`). Angles never
  repeat within a product: the prompt says so, `findProblems` flags it, a
  post-rewrite pass drops duplicates, and More passes `excludeAngles`
  (`write.ts:166, 171, 231-236, 277-281`). The offer angle needs a campaign
  offer; social proof needs kit proof points (`rules.ts:25-29`).
- **Pause 2, the brief editor** (`src/components/workspace/briefs/brief-editor.tsx`):
  edit headline, CTA, show price and scene inline; remove a brief (down to 1
  per product); Add angle (one model call); Retry a failed product;
  Generate or Cancel. No per-brief regenerate there; that goes through chat.
- **Brief → ad is 1:1** (`generate.ts:76-78`). An ad has append-only
  versions (generate, edit, regenerate). There are **no user-facing
  variants**: a job draws one image, and draws one more only if the text
  check fails, keeping the better one (`src/lib/jobs/run.ts:122-139`).

### 1.4 Cost and time for one product
| Step | Calls | Time | Cost | Source |
|---|---|---|---|---|
| Briefs (3) | 1 text call, +1 if a check fails | ~12 s | ~$0.03 | `docs/research/text-model.md:226`, `decisions.md:30` |
| One ad | 1 image (+1 if text check fails) + 1 OCR per image | ~40 s typical, ~260 s worst | ~$0.06 | `image-gen.md:246`, `spec.md:942-946`, `decisions.md:153` |
| 3 ads | in parallel | ~30–40 s | ~$0.18 | `decisions.md:153` |
| **One product, start to ads** | 1–2 text, 3–6 image, 3–6 OCR | **~1 min** plus review | **~$0.21** | sum of the above |

- Image model is `gpt-image-2.6-sunburst` at $0.049 per image; OCR is
  `claude-sonnet-5.5` (no per-call cost logged; the spike's total for all
  vision passes was ~$3, `image-gen.md:263`).
- **Daily cap:** 60 image jobs per owner (`limits.ts:14`), now shared by
  every visitor of the local demo workspace (`decisions.md`, #134).

### 1.5 Campaign brief today
- `campaigns.name` (required), `goal` (optional, 300 chars), `offer` (optional:
  text, code, end date) on the setup screen (`campaign-section.tsx:112-159`).
- Goal and offer go into every product's brief prompt (`prompt.ts:117-122`).
  The offer also unlocks the offer angle. The goal does nothing else.

### 1.6 Gaps the audit found
1. **Max 5 products** per campaign; the owner wants "as many as they like".
2. **No way to add a product after setup** (#125).
3. **The picker is a flat search list.** No grid, no filter, no multi-select
   (Add picks one at a time), no running count.
4. **No collections or variants** stored; variants only feed price, stock
   and which images are packshots.
5. **Possible truncation above 1000 products:** `brand-read.ts:111-115`
   selects products without `.range()`, and PostgREST caps a response at
   1000 rows. Inferred from code, not tested.
6. **Gift cards aren't filtered.** A gift card with a packshot can be picked.
7. **Low-resolution images aren't flagged**, though width and height are stored.
8. **No confirm step for big batches.** The brief editor already shows
   "9 ads · about 30 s · about $0.53" next to Generate
   (`brief-editor.tsx:274, 322`), but nothing asks first above some size or
   says how much of the daily cap it uses.

---

## Step 2: How other tools do it

Researched by a subagent on 2026-12-07. AdCreative.ai, Pencil, Creatopy and
Omneky mostly have marketing pages, so their cells are thin.

| Tool | Default selection | Picker | Variants | Concepts per product |
|---|---|---|---|---|
| Meta Advantage+ catalog ads | None; you name a product set (often the whole catalog) | Filter rules on catalog fields | Grouped by `item_group_id` | None; uses catalog fields |
| Google Performance Max | "All products" | Attribute tree, include or exclude | By item ID | None; assets per asset group |
| Shopify resource picker / Magic | What the app preselects | Products, collections or variants | Per variant, can be turned off | Magic: 3 subject lines (2023) |
| Klaviyo product blocks | Choose: dynamic feed (best sellers, predicted) or static | Hand-pick, **max 9** | **Whole products only** | n/a |
| Adobe GenStudio | Product records set up in advance | Pick from guidelines | Not documented | **4 per run, copy first** |
| AdCreative, Pencil, Creatopy | Whole feed (marketing claims) | Feed or CSV mapping | Not documented | "Thousands" |

Sources:
- Meta product sets: [get started](https://developers.facebook.com/documentation/ads-commerce/marketing-api/advantage-catalog-ads/get-started),
  [product set optimisation](https://developers.facebook.com/documentation/ads-commerce/marketing-api/product-set-optimization/product-set-optimization-overview),
  [variants](https://developers.facebook.com/documentation/ads-commerce/catalog/guides/product-variants),
  [out of stock FAQ](https://developers.facebook.com/documentation/ads-commerce/marketing-api/advantage-catalog-ads/faq).
  Unverified: the set editor shows a matching count ([Bannerwise guide](https://help.bannerwise.io/en/articles/6659852-how-to-create-a-set-of-items-in-your-facebook-commerce-manager-catalog)).
- Google listing groups: [help](https://support.google.com/google-ads/answer/11596074?hl=en).
  Over ~1,000 groups "is not a best practice"; use custom labels.
- Shopify: [resource picker](https://shopify.dev/docs/api/app-home/latest/apis/user-interface-and-interactions/resource-picker-api)
  (a product with no variants listed counts as all variants),
  [Magic in email](https://help.shopify.com/en/manual/shopify-magic/email),
  [3 subject lines](https://changelog.shopify.com/posts/generate-email-subject-lines-with-shopify-magic).
- Klaviyo: [product blocks](https://help.klaviyo.com/hc/en-us/articles/115000219092):
  static blocks take "up to 9 items", "individual variants cannot be
  selected", and dynamic feeds drop products once every variant is out of stock.
- Adobe GenStudio: [products](https://experienceleague.adobe.com/en/docs/genstudio-for-performance-marketing/user-guide/guidelines/products),
  [Meta experiences](https://experienceleague.adobe.com/en/docs/genstudio-for-performance-marketing/user-guide/create/meta-experiences)
  ("four variations are created"; copy loads in stages before images),
  [manage variants](https://experienceleague.adobe.com/en/docs/genstudio-for-performance-marketing/user-guide/create/manage-variants).
- Weak evidence: [AdCreative](https://www.adcreative.ai/e-commerce),
  [Pencil](https://trypencil.com/use-case/repetitive-adaptation),
  [Creatopy feed builder](https://www.creatopy.com/features/feed-ad-builder/).
  Unverified: AdCreative charges credits at download ([Shhots](https://shhots.ai/blog/adcreative-ai-pricing)).
- UX: NN/g [bulk actions](https://www.nngroup.com/videos/bulk-actions-design-guidelines/)
  and [checkboxes](https://www.nngroup.com/articles/checkboxes-design-guidelines/);
  Baymard [multiple filter values](https://baymard.com/blog/allow-applying-of-multiple-filter-values)
  and [applied filters](https://baymard.com/blog/how-to-design-applied-filters);
  eBay's [quick filter](https://playbook.ebay.com/design-system/components/quick-filter)
  puts a selected count on the label.

### Patterns to copy
- **A small curated default, not nothing and not everything.** Klaviyo
  offers "best sellers" as a ready choice and caps hand-picks at 9.
- **Products, not variants.** Klaviyo forbids variant picks; Shopify treats
  a product as all its variants; Meta and Google group variants.
- **Drop unsuitable products by rule** (Klaviyo, Meta's availability field).
- **A small, fixed number of concepts per run, copy before images** (Adobe: 4).
- **Rules, not hand-picking, for large catalogs** (Meta, Google).

### Patterns to avoid
- **Unbounded output with no count or cost up front** (Pencil, Creatopy).
- **Cost that shows only at download** (AdCreative, unverified).
- **A picker entry per variant**, which floods the list with near-duplicates.

---

## Step 3: Proposed design

The starting position mostly matches what's built: a preselected picker,
3 briefs per product on different angles, and text before images. The
design keeps that spine and fixes the gaps in 1.6. Where evidence pushes
back on the starting position:

- **"As many as they like" collides with cost and the daily cap.** 10
  products is 30 ads, ~$2 and half the shared 60-a-day cap in one click.
  Recommend a higher cap (10) with the count and cost on Generate, not
  unlimited.
- **The real human-in-the-loop pause is pause 2 (briefs), not the picker.**
  Clicking Continue on the picker costs ~$0.03 per product and ~12 s; no
  image is drawn until Generate. So the picker can afford a good default.

### Decisions (recommendation first)

**D1. Default selection: 3 recommended, with a reason each.**
| Option | Time to first ad | Cost if you just click Continue | Wrong pick feels | As a pause |
|---|---|---|---|---|
| 0 preselected | Slowest: must browse first | $0 (can't continue) | n/a | Strong, but a blank grid on a 600-product store is work |
| 1 preselected | Fast | ~$0.03 text | One obvious swap | Weak: one product looks like a decision already made |
| 3 preselected (rule) | Fast | ~$0.09 text | Arbitrary, no "why" | Medium |
| **3 recommended with reasons** *(recommended)* | Fast | ~$0.09 text | Explained, easy to swap | **Strong: you confirm a stated choice** |

- **Signal:** today's ranking, kept in code (available, has a packshot,
  bestseller or new tags, on sale, newest), plus two additions:
  **variety** (no two picks from the same `product_type` when the store has
  more than one) and **not used in this brand's last campaign** (already in
  `freshPicks`). The first campaign also gets research's model picks, as now.
- **Why not more:** 3 × 3 = 9 ads fits one screen and ~$0.55.
- **Counter-argument:** preselecting anything nudges people to accept it,
  so the human picks less. Zero preselected makes intent explicit. Answer:
  every pick shows its reason and one-click Remove, and the costly step
  (Generate) is still gated.

**D2. Picker experience: a sheet with a grid, multi-select and a count.**
- **Where:** the new-campaign screen keeps its product rows. "Add products"
  opens a **sheet over the work panel** (the drawer's slot), replacing the
  one-at-a-time command list.
- **Card:** packshot (1:1), title, price (with compare-at struck), and a
  badge for Bestseller, New, On sale or "In Loopy · December" (used before).
  Click toggles; a check in the corner shows selected.
- **Search** over title, type and tags. **Filter chips:** All · Recommended
  · On sale · New · Bestsellers, plus a "Type" menu from `product_type`.
  Collections are cut for v1 (not stored; would need `/collections.json`).
- **Count and action:** the footer says "3 selected · 9 ad ideas" and the
  button "Add 3 products". At the cap the remaining cards disable with "Up to
  10 products".
- **6-product store:** the sheet shows all six, no filters (chips hide when
  they'd match everything or nothing).
- **600-product store:** search first, Recommended chip on by default,
  results paged at 60 with "Show more". All reads go through `.range()`
  (fixes gap 5).
- **Variants: one card per product.** The default reference image is the
  first packshot (as now). In the brief editor, each brief gets **"Photo:
  [thumb] Change"**, listing the product's images, written to
  `briefs.reference_image_url` (the column exists).
- **Counter-argument:** a separate sheet hides the campaign form while
  picking. Answer: the form is short, and the sheet returns to it with the
  picks added.

**D3. Unsuitable products: hide gift cards, disable with a reason, warn on low-res.**
- **Hidden:** gift cards (`product_type` or tag matching "gift card"), and
  products the store no longer lists.
- **Shown, disabled, with the reason:** sold out, no photo.
- **Shown with a warning:** largest image under 800 px on its long side:
  "Small photo: the ad may look soft." Still pickable.
- **Counter-argument:** hiding sold-out items keeps the grid clean. Answer:
  a missing product reads as a sync bug; a labelled one doesn't.

**D4. Fan-out and cost: keep text first, show the math on Generate.**
| Products | Briefs (text) | Ads if all generated | Image cost | Wall time |
|---|---|---|---|---|
| 1 | 3 · ~$0.03 · ~12 s | 3 | ~$0.18 | ~1 min |
| 3 | 9 · ~$0.09 · ~12 s | 9 | ~$0.54 | ~1 min |
| 10 | 30 · ~$0.30 · ~15 s | 30 | ~$1.80 | ~1–2 min (parallel, bounded by provider limits) |
- **Briefs stay cheap text first** (pause 2), as now. Images render only on Generate.
- **Generate says what it will do:** "Generate 9 ads · about $0.55 · about
  a minute". Above **12 ads**, or when it would pass what's left of today's
  cap, it asks first: "This makes 30 ads, about $1.80, and uses 30 of 41
  left today." Over the cap, it offers to generate what fits.
- **While a big batch runs:** the R8 progress line already says "4 of 30
  reviewed"; add "12 drawing" to it, and let review start on ready ads
  while others draw (already true).
- **Counter-argument:** auto-render all briefs gets to ads faster. Answer:
  pause 2 costs one click and saves money on briefs the user would have
  discarded; it's also the brief's human-in-the-loop moment.

**D5. Briefs and hooks: keep 3, make "different" explicit, add per-brief controls.**
- **3 is right as a default:** Shopify Magic uses 3, Adobe 4; 3 per product
  keeps a 3-product campaign to one screen.
- **Hooks = today's angles:** offer, problem-solution, social proof,
  lifestyle, gift, feature. One angle per brief, never repeated within a
  product (already enforced). Add one rule: **the three scenes must differ
  in setting** (indoor/outdoor, in-hand/worn/flat-lay); `findProblems`
  checks for near-identical scenes with a simple word overlap test.
- **Per brief in the editor:** edit (exists), remove (exists), **Rewrite**
  (new button; same as the chat regenerate), **Change photo** (D2), Add
  angle (exists), and **Write my own** (an empty brief with an angle picker,
  checked by the same rules).
- **Default count per campaign:** "Ideas per product: 3" on the setup screen
  (1–6). Per-product changes happen in the editor by adding or removing.
- **Counter-argument:** angle labels are a taxonomy, not a guarantee; two
  "different" angles can still produce lookalike images. Answer: the scene
  check targets exactly that, and the user sees all three before paying.

**D6. Campaign brief: optional goal with presets, inherited by every brief.**
- Goal stays optional. Add preset chips above it: **Launch · Sale ·
  Seasonal · Evergreen**. A chip fills the goal line ("Launch: introduce
  the new …"), editable. **Sale** opens the offer fields.
- Goal and offer already go into every brief prompt; the chosen preset also
  biases angle choice (Sale → offer first; Launch → feature; Seasonal → gift
  or lifestyle).
- **Counter-argument:** presets add a decision to a form people want to skip.
  Answer: they're optional and one click; the free-text goal stays.

**D7. Organisation inside a campaign: product → ad (→ versions), as R8.**
- A brief and its ad are one card (1:1), so "brief" isn't a separate level
  in the grid. Versions stay inside the drawer.
- **1 product:** one section, no jump bar.
- **10 products:** a **product jump bar** under the filters: chips with
  thumbnail and "2/3" (approved of total), click to scroll; sections collapse.
- Status roll-up stays as R8: "4 of 9 reviewed · 3 approved", per product
  "1 approved · 2 to review", Done derived.

**D8. Changing products later.**
- **Add product (#125):** on the campaign page, "Add products" opens the D2
  sheet (products already in the campaign disabled, removed ones offered as
  "Put back"). Then the agent writes briefs only for the new products, and
  the brief editor opens with just those (pause 2). Existing ads are
  untouched; Done turns off once the new ads land.
- **Removing a product with approved ads:** as R8 D5 (approved stay, the
  rest rejected, Undo or Put back).
- **Reuse across campaigns:** allowed. The picker badges "In Loopy ·
  December", and the recommendation prefers products not used last time.

**D9. Data model: products stay brand-level; small additions.**
- No new tables. `products` (brand catalog), `campaign_products` (join, with
  `removed_at`), `briefs` (own entity) and `ads` (1:1 with a brief) stay.
- Additions:
  - `campaigns.ideas_per_product smallint not null default 3` (D5).
  - `campaigns.goal_preset text` null, one of launch, sale, seasonal, evergreen (D6).
  - `campaign_products.added_at timestamptz` (so "added later" is visible;
    `created_at` would do if we don't need to distinguish Put back).
  - `LIMITS.productsPerCampaign.max` 5 → 10 (config, not schema).
- Derived, not stored: gift card (from type and tags), small photo (from
  `images[].width/height`).
- Status model from R7 and R8 is unchanged: kit draft/approved, campaign
  active/archived, ad job statuses plus review state; Done derived.

**D10. Agent behaviour.**
- **Unprompted:** nothing about products. On "new campaign" it opens the
  setup screen (pause 1), as now.
- **Pauses:** pause 1 (setup and picker) and pause 2 (briefs, then Generate
  with count and cost). Add product goes through pause 2 for the new
  briefs only.
- **Picker location:** the work panel (sheet), not inline in chat. The chat
  is 400 px wide; a grid of products doesn't fit, and the setup form lives
  in the panel already.
- **From chat:** "add the blue scarf" → a new tool, `addProducts`, opens the
  same sheet with that product preselected. The agent never adds products
  without the sheet.
- **Feedback on one brief informing others:** in the brief editor, a
  Rewrite with a note offers "Apply this note to the other briefs?" which
  saves it as a campaign-scoped standing note (the notes system exists) and
  rewrites the rest. Cut from v1.

### Conflicts with earlier decisions
- **R6/D2.1 max 5 products per campaign** → D4 raises it to 10. Needs a
  decisions entry.
- **R7 D2 wireframe** shows "Products (3) [img][img][+ Add]" on the
  new-campaign screen; D2 keeps the rows and changes only what Add opens.
  No conflict.
- **Daily cap 60, shared** (#134) → a 10-product campaign uses half of it.
  D4's confirm step makes that visible; the cap itself is unchanged.
- **Spec §1.6 "1 to 5 products"** copy and the picker hint need updating.

### Entity relationships

```mermaid
erDiagram
  BRAND ||--o{ PRODUCT : "catalog (available, images, type, tags)"
  BRAND ||--o{ CAMPAIGN : "goal, goal_preset, offer, ideas_per_product"
  CAMPAIGN ||--o{ CAMPAIGN_PRODUCT : "position, reason, added_at, removed_at"
  PRODUCT ||--o{ CAMPAIGN_PRODUCT : "reused across campaigns"
  CAMPAIGN ||--o{ BRIEF : "proposed → approved | discarded"
  PRODUCT ||--o{ BRIEF : "angle, scene, reference_image_url"
  BRIEF ||--|| AD : "one ad per brief"
  AD ||--o{ AD_VERSION : "append-only"
  AD |o--o| AD_VERSION : "approved_version_id; rejected_at"
```

### Flow: new campaign → first ads visible

```mermaid
flowchart LR
  N[New campaign] --> S["Setup screen\n3 recommended products\ngoal preset · offer · ideas per product"]
  S -. Add products .-> P[Picker sheet\nsearch · filters · N selected] -.-> S
  S -- "Write briefs (~$0.03/product, ~12 s)" --> B["Pause 2: brief editor\nedit · rewrite · change photo · write my own"]
  B -- "Generate 9 ads · ~$0.55" --> C{More than 12 ads\nor over today's cap?}
  C -- no --> G[Ads draw in parallel\n~40 s each]
  C -- yes --> K[Confirm count and cost] --> G
  G --> R["Campaign page: To review\n4 of 9 reviewed · 3 approved"]
```

### Wireframes

**Picker sheet, 6-product store**
```
┌ Add products ───────────────────────────────────── ✕ ┐
│ [Search products…                    ]               │
│ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐│
│ │ img ✓│ │ img  │ │ img ✓│ │ img  │ │ img  │ │ img  ││
│ │Scarf │ │Shawl │ │Band  │ │Throw │ │Hat   │ │Gift  ││
│ │€89   │ │€120  │ │€35   │ │€150  │ │€45   │ │card  ││
│ │In Dec│ │Sale  │ │New   │ │      │ │Sold  │ │hidden││
│ └──────┘ └──────┘ └──────┘ └──────┘ │ out  │ └──────┘│
│                                     └──────┘         │
├──────────────────────────────────────────────────────┤
│ 2 selected · 6 ad ideas            [Cancel] [Add 2 →]│
└──────────────────────────────────────────────────────┘
```

**Picker sheet, 600-product store**
```
┌ Add products ───────────────────────────────────── ✕ ┐
│ [Search 600 products…                ]  Type [All ▾] │
│ (Recommended) (On sale 42) (New 18) (Bestsellers 12) │
│ ┌────┐┌────┐┌────┐┌────┐┌────┐┌────┐┌────┐┌────┐     │
│ │img✓││img ││img ││img ││img ││img ││img ││img │ …   │
│ └────┘└────┘└────┘└────┘└────┘└────┘└────┘└────┘     │
│ … 60 shown                         [Show 60 more]    │
├──────────────────────────────────────────────────────┤
│ 3 selected · 9 ad ideas · up to 10 [Cancel] [Add 3 →]│
└──────────────────────────────────────────────────────┘
```

**Setup screen (products part)**
```
│ Goal   (Launch) (Sale) (Seasonal) (Evergreen)        │
│        [Introduce the new winter shawls           ]  │
│ Products (3)                     catalog 2 min ago   │
│ [img] Silky Scarf  €89   Bestseller, not used yet  ⟲ ✕│
│ [img] Merino Band  €35   New this month            ⟲ ✕│
│ [img] Fleck Shawl  €120  On sale, a different type ⟲ ✕│
│ [+ Add products]                                     │
│ Ideas per product [3 ▾]                              │
│                     [Cancel] [Write 9 briefs →]      │
```

**Brief review (pause 2)**
```
│ Silky Scarf · 3 ideas                          [+ Add]│
│ ┌───────────────────────────────────────────────────┐│
│ │ Problem → solution        Photo [thumb] Change     ││
│ │ Headline [Cold commute? Wrap up in silk     ]     ││
│ │ CTA      [Shop the scarf]   Show price [on]       ││
│ │ Scene    [Rainy Dublin bus stop, scarf worn…]     ││
│ │                               [Rewrite] [Remove]  ││
│ └───────────────────────────────────────────────────┘│
│ … 2 more                                             │
├──────────────────────────────────────────────────────┤
│ 9 ads · about $0.55 · about a minute   [Generate 9 →]│
```

**Campaign page, 10 products**
```
│ 12 of 30 reviewed · 8 approved · 6 drawing [Reject the rest]│
│ (To review 18) (Approved 8) (Rejected 4) (All)              │
│ [▣ Scarf 2/3][▣ Band 1/3][▣ Shawl 0/3][▣ Throw 3/3] …  →    │
│ ── Silky Scarf · 2 approved · 1 to review ─── More  ⋯ ──────│
│ [9:16][9:16][9:16]                                          │
│ ── Merino Band · 1 approved · 2 to review ── More  ⋯ ───────│
```

### What to cut for a first version
- Collections filter (needs new store reads).
- "Apply this note to the other briefs" (D10).
- Goal presets biasing angle choice (keep the chips filling the goal text).
- `addProducts` chat tool (Add products button only).
- Scene-difference check (keep the unique-angle rule).

### Migration outline
```sql
alter table public.campaigns
  add column ideas_per_product smallint not null default 3
    check (ideas_per_product between 1 and 6),
  add column goal_preset text
    check (goal_preset in ('launch', 'sale', 'seasonal', 'evergreen'));
alter table public.campaign_products
  add column added_at timestamptz not null default now();
-- Existing rows: added_at = created_at; ideas_per_product = 3; goal_preset null.
update public.campaign_products set added_at = created_at;
```
Config: `LIMITS.productsPerCampaign = { suggested: 3, min: 1, max: 10 }`,
read everywhere 3 is hard-coded today (1.2).
