# How it works: plain-English walkthrough of every pipeline, updated in the same PR as the code.

## Storage (scaffold)
Images live in one public Supabase Storage bucket, `ad-images`, created by the
migration in `supabase/migrations/`. Only the server writes to it, using the
secret key (`src/lib/supabase/admin.ts`). Anyone can read an object by its
public URL, so the browser just renders `<img src={publicUrl}>`.

`/storage-check` proves this end to end: pressing the button runs a Server
Action that uploads a fixed 9:16 PNG to `healthcheck/sample.png`; the page then
looks up that object on the server and shows it from its public URL, with the
upload time appended as a cache-buster so a re-upload is visible.

## Home and adding a store
**The home page** (`src/app/page.tsx`) asks for a store URL. With no brands it
shows the headline, the three steps and "Shopify stores only for now"; with
brands it shows the same input above one card per brand (logo or first letter,
name, domain, ads ready and approved, last activity). Cards come from one
query of `brands` with their kit name, logo and `kit_status`, their campaigns
and their ads' statuses.

The whole card links to the workspace; its buttons and campaign links sit
above that link, so no link is nested in another (R7 D1):
- Kit `approved`: **New campaign** links to `/brands/<id>?new=1`. The
  workspace reads `new=1` once, opens the new-campaign screen, and removes it
  from the URL so a reload doesn't open it again. Under it, links to the 3
  newest campaigns that aren't archived (`?campaign=<id>`).
- Kit `draft` while the brand needs confirmation: "Brand kit not approved yet"
  and **Finish setup**, which opens the workspace on the setup screen.

**Submitting a URL** runs the `startBrand` server action (`src/app/actions.ts`):
1. `parseStoreUrl` turns what was typed into an https origin and a domain
   (lowercase, no `www.`, path dropped). Anything that isn't a public web
   address stops here with "That doesn't look like a web address."
2. If this workspace already has a brand on that domain, it opens it.
3. `detectStore` (`src/lib/store/`) asks the store for `/meta.json` and
   `/products.json?limit=1` at the same time, giving up after 5 seconds. No
   answer at all means "couldn't reach that site" (with a Retry button). An
   answer that isn't Shopify's JSON means "Shopify stores only for now", and
   nothing is saved. Shopify with no public products gets its own message.
4. A Shopify store creates three rows as the visitor (so RLS applies): the
   `brands` row (domain, origin after redirects, currency), its `chats` row,
   and a `brand_kits` row holding just the store name from `/meta.json`. Then
   the browser goes to `/brands/<id>`, for now a placeholder until the
   workspace is built.

`fetchCatalog(domain)`, in the same module, reads every product from
`/products.json` 250 at a time and shapes it into `products` rows: price of
the first available variant, sale price only when it's really higher, GIFs
dropped, and images linked to a variant marked as packshots. Research will
call it. All Shopify-specific code sits behind `detectStore` and
`fetchCatalog`, so another kind of store can be added in one place.

On a first visit the form waits for the anonymous sign-in to finish before it
submits, so a brand is never created without an owner.

## Data and auth
**For now, one shared workspace** (#133). When the server has
`DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` set, `src/proxy.ts` checks every
request (except `/api/jobs`): if the visitor's session isn't that email, it
signs them in as that user with `signInWithPassword` and writes the session
cookies onto the response. The password stays on the server. So every browser
is the same Supabase user and sees the same brands, campaigns and ads, and the
anonymous sign-in and Save your work described below are switched off
(`src/lib/demo-workspace.ts`). Unset the two vars and they come back as they
were. `scripts/claim-demo-workspace.mjs` moved older brands, made by anonymous
users, to the demo user.

**Who you are.** There is no login screen. The first time a browser opens the
app, `AnonymousSignIn` (in the root layout) sees there is no Supabase session
and calls `signInAnonymously()`. Supabase creates a real user with no email and
puts its session in cookies; the page then refreshes so the server renders as
that user. Every later request goes through `src/proxy.ts`, which only renews
the session cookie when it is about to expire. Clearing cookies means a new,
empty workspace.

**Where data lives.** One Postgres schema (`supabase/migrations/`, spec §3):
`brands` at the top, with its `brand_kit`, `products`, `chats` and
`campaigns`; campaigns hold `briefs`, which become `ads`; each ad keeps every
image it ever showed as an `ad_versions` row, plus its `jobs` and `feedback`.
Deleting a brand deletes everything under it. Every row carries `owner_id`,
which defaults to the signed-in user, plus `created_at` and (on rows that
change) `updated_at`, which a trigger keeps current.

**Who can see what.** Row Level Security is on for every table. A signed-in
user (anonymous users count) can read, add, change and delete only rows whose
`owner_id` is their own id. Requests with no session get nothing. The app's
server code uses the visitor's session (`src/lib/supabase/server.ts`), so the
same rules apply there. Background jobs have no session, so they use the secret
key (`admin.ts`) and only touch rows of the job's owner.

**Live updates.** `ads`, `ad_versions` and `brands` are in Supabase Realtime.
The browser can subscribe to changes on them, and Realtime applies the same
RLS, so each visitor hears only about their own rows.

**Types and config.** `src/lib/supabase/database.types.ts` is generated from
the live schema (`pnpm db:types`) and gives every query typed rows. Model ids,
image settings, the safe band and limits are in `src/lib/config.ts`; the limits
the UI also needs are in `src/lib/limits.ts`.

`/auth-check` shows this working: it prints your `auth.uid()`, lets you add
throwaway brands, and lists the brands you can see. A second browser gets a
different id and sees none of the first one's brands, even when it asks for
one by id.

**Save your work** (R7 D10, revised: email and password;
`components/home/save-your-work.tsx`): Home's account line, on the empty
state and under the brand list. No email is sent: "Confirm email" is off in
Supabase Auth.
- **Anonymous:** "Save your work" and "Already saved your work? Sign in".
  - **Save** calls `auth.updateUser({ email, password })` on the anonymous
    user. The same user becomes permanent at once. `auth.uid()` doesn't
    change, so every row, policy and Storage path stays as it is.
    - If Supabase answers with the email still pending (confirmation turned
      back on), the form says so instead of claiming it saved.
    - An email that already has a workspace is pointed to Sign in.
  - **Sign in** calls `signInWithPassword`. A wrong password and an unknown
    email get the same message.
    - If this browser's anonymous user owns brands, a dialog names them and
      says they'll be left behind.
- **Saved:** "Signed in as <email>" and **Sign out**. Sign out clears the
  session and starts a fresh anonymous one (`startFreshSession` in
  `anonymous-sign-in.tsx`).
- **`/auth/confirm`** (`app/auth/confirm/route.ts`) is in place for when
  email links come back. It accepts `token_hash` and `type`, or a PKCE
  `code`, sets the session and redirects to `/`. A bad link goes to
  `/?auth=failed`, and Home says so.

## Research
**The workspace** (`/brands/<id>`, `src/app/brands/[brandId]/page.tsx`) has the
chat on the left (about 400 px) and the work panel on the right. On a phone
they become two tabs, Chat and Ads; both stay loaded, so the chat keeps
streaming while the other tab is open. The page loads the brand, its saved
chat and a product count on the server, then hands them to the client
`Workspace` (`src/components/workspace/`).

**How research starts** (R10 D3, spec §5.4). A new brand is "research
pending": status `researching`, step `detect`. Research doesn't run in a chat
turn; it has its own starter, `claimAndRunResearch`
(`src/lib/research/start.ts`):
1. **Claim**: a conditional update sets `brands.research_claimed_at` only if
   the brand is `researching` and has no claim, or a claim older than 5
   minutes (the instance running it died). A repeat claims nothing.
2. **Run**: it drains `runResearch` inside `after()`, so the work carries on
   after the response is sent, even if the tab closes.

Two places call it. `startBrand` calls it right after it creates the brand,
before it redirects, so research starts even if the tab closes straight after
submitting (Home's page sets `maxDuration = 300` for that server action). The
workspace's research panel sends `POST /api/brands/<id>/research` whenever it
shows a `researching` brand, and after Retry; that route calls the same
function and answers 202 (claimed) or 200 (already running). So a reload or a
second tab doesn't start a second run.

**The chat route** (`POST /api/chat`, `src/app/api/chat/route.ts`):
1. The browser sends only its newest message plus the brand id. The route
   checks the session, loads the brand (RLS: only your own) and the stored
   chat, and appends the message.
2. It runs `streamText` with the chat model (`MODELS.chat`), the tools, at most
   12 steps, and instructions built for this request
   (`src/lib/chat/instructions.ts`): a fixed block with the agent's role and
   rules, marked for Anthropic prompt caching, then a short block with the
   brand's current state.
3. The reply streams to the browser as AI SDK UI messages. When it ends, the
   reply is saved to `chat_messages` (`src/lib/chat/store.ts`; `parts` is a
   `json` column so key order is kept for caching).
4. If the browser goes away mid-reply, the server carries on:
   `consumeStream()` keeps the model running, and a second copy of the reply
   stream is read to the end inside `after()`, so the save still happens.

**The research run** (`runResearch`, `src/lib/research/run.ts`) is an
async generator. Each `yield` is a progress snapshot, which the starter
discards; each step is written to `brands.research_step`, which the
checklist follows over Supabase Realtime.
1. **Step claim**: it moves the brand from `detect` to `catalog` with a
   conditional update, a second guard against running twice.
2. **Catalog**: `fetchCatalog` reads every product from Shopify and upserts
   them into `products`, then stamps `brands.catalog_synced_at` (how fresh
   the catalog is, R7 D6). If Shopify fails here, research stops with "We
   couldn't read the product catalog from Shopify." and a Retry button.
3. **Brand look**, two things at once, 30 s each: Firecrawl scrapes the
   homepage (`src/lib/firecrawl.ts`: colours, fonts, the page text, and its
   own summary of the brand), and we read the homepage's `og:image`. The
   og:image and Firecrawl's header logo become the two logo candidates, each
   measured from its first bytes. If Firecrawl fails (down, rate-limited, bad
   key, timeout), the step shows "Skipped", colours and fonts are stored
   empty with provenance `missing`, and research continues from Shopify data.
4. **Brand voice**: the research model (`MODELS.research`) gets the store
   description from `/meta.json`, the homepage text and up to 60 candidate
   products (available, with a packshot, not a gift card; bestseller/new tags
   first, then on sale, then newest). Products are read 1000 at a time with
   `.range()`, so a big store isn't cut off at Supabase's row limit. It returns the one-liner, proof points with quotes,
   audience, voice, imagery style, default CTA, a `set_aside` list of
   time-limited promotions it left out (Loopy's holiday campaign), and 3
   product picks with reasons. The call goes through
   `generateTextWithFallback` (`src/lib/ai/text.ts`): on a 429, a 5xx, a
   timeout or a malformed answer it runs once more on `MODELS.textFallback`,
   and the kit records which model answered. Code then drops any proof point
   or voice line whose quote isn't in the merchant's own text.
5. **Picking products**: the model's picks are matched to real product rows;
   if it named fewer than 3 (`LIMITS.productsPerCampaign.suggested`) usable
   ones, code fills in from the top of the
   ranked list with a plain reason ("On sale: $27.99 (was $39.99)").
6. **Save**: the kit goes into `brand_kits` with provenance per field
   (`scraped`, `inferred` or `missing`; a field the user edited is never
   overwritten). The picks, the model's raw answer and the step times go into
   `brand_kits.sources`. The brand becomes `needs_confirmation`.

**When things fail.** If both models fail, the Brand voice row shows "We
couldn't write your brand profile." with **Retry** and **Fill it in myself**.
What was scraped is kept and the inferred fields are emptied. Retry (`retryResearch`) puts the
brand back to pending, clears its claim, and the panel calls the research
route again. Fill it in myself marks the brand ready for the
setup screen with those fields empty. If the server dies mid-research, the
brand stays `researching` without updates; after 5 minutes the panel shows
"This took too long" with Retry.

**Reloading mid-research.** The panel reads the brand row on load and then
follows Realtime, so it shows the current step. Its call to the research
route finds the claim and changes nothing.

## Brand kit and setup
**When the kit screen opens** (spec §1.4, pause 1, R10 D7). Research ends
with the brand at `needs_confirmation` and the kit at `draft`. While the kit
is a draft, the workspace (`src/components/workspace/workspace.tsx`) shows
the research stepper during research and the kit screen after it (also
after "Fill it in myself"). Which one comes from the kit's own state
(`brand_kits.kit_status`, R7 D2 and D9), never from an agent: no chat opens
it, and an approved kit never shows it again. Nothing (runs, briefs, ads)
can start before Confirm brand kit: `createRuns` in `run-actions.ts` refuses
while the kit is a draft.

**What it shows** (`src/components/workspace/setup/kit-screen.tsx`).
`loadKitScreen` in `src/app/brands/[brandId]/setup-actions.ts` reads the
saved kit, its provenance and research's set-aside items. The screen has:
- **Brand**: logo candidates side by side plus Upload, name, colours (swatch
  plus hex), fonts (read-only), one-liner (max 120), audience (summary and
  segment chips), voice (3 adjectives, quoted sample lines), imagery style,
  default CTA (max 20), proof points (max 5, with a link to their source) and
  words to avoid. Each field has a badge from its provenance: Scraped,
  Inferred: check this (highlighted), Missing (empty, highlighted) or You
  (after an edit). Editing a field turns its badge to You; the words to avoid
  are always "Asked" and don't change the voice's badge.
- **Left out of your brand**: the time-limited promotions research set aside
  (two shown, the rest behind Show more). Each has **Save as artifact**,
  which saves a brand artifact (R10 D5, `createBrandArtifact`) with the item
  as its offer, named from the item's text cut at a word to fit 60
  characters. It then reads Saved, with where to find it (Brand kit → Saved
  artifacts). This saves at once, before Confirm, like the logo upload.
- A sticky footer with **Confirm brand kit**.

**Checks while it's open.**
- Confirm is disabled, with the reason next to it, while the name or the
  one-liner is empty, a colour isn't a hex code, or a proof point is blank.
  Missing colours are only a prompt.
- A logo that's missing or narrower than 200 px gets a notice; it isn't
  required (v1 ads don't use the logo).
- **Upload** sends the file through a server action (PNG, JPEG or WebP, max
  3 MB), which measures it, stores it at
  `{owner_id}/brands/{brand_id}/logo.{ext}` in `ad-images` with the secret
  key, and adds it to the kit's candidates at once so it survives a reload.

**Confirm brand kit** runs the `confirmKit` server action as the visitor
(RLS applies). It updates the kit as the screen left it (provenance `user`
for edited fields), sets `confirmed_at`, `kit_status = 'approved'` and
`kit_updated_at`, and sets the brand to `ready`. Nothing else is created.
The update only matches a `draft` kit, and a kit that is already approved
returns ok without writing, so a second Confirm (another tab, a double
click) changes nothing; later edits go through the Brand kit tab (R7 D2).
`kit_status` is the kit's own approval state (R7 D8): `draft` until this
Confirm, then `approved` for good, while `research_status` only says where
research is. On a failure the screen shows the error with Retry and keeps
the edits. On success the header gets its tabs and the workspace lands on
Products, with the kit chip reloaded from the saved kit
(`src/lib/kit-summary.ts`).

**Leaving and coming back.** Nothing but the logo upload and saved artifacts
is saved before Confirm, so a reload reopens the screen from the saved kit.

**Still in the code for later cards.** The product picker
(`src/components/workspace/products/picker-sheet.tsx`, `product-search.tsx`),
`syncCatalogIfStale` (re-reads Shopify's `products.json` when the catalog is
over 24 h old, R7 D6) and `refreshAvailability` (asks Shopify's
`/products/<handle>.js` whether products are still in stock) no longer run
on this screen. The Products tab (#162) decides what of them to keep; #165
deletes the rest.

## Brand-level tabs and the Brand kit tab
Once the kit is approved, the work panel has three tabs above it: Campaigns,
Approved and Brand kit (R7 D1, `brand-tabs.tsx`). The tab is in the URL as
`?view=approved|kit` (no `view` means Campaigns), so Back and a reload keep
it. Opening a campaign from the switcher clears `view`. The tabs hide
whenever a pause or the agent holds the panel (setup, brief editor, writing
briefs), and those always win over the tab.

The header shows a **kit chip** (logo, name, up to 3 swatches; on a phone
just the logo and name). It opens the Brand kit tab.

**The Brand kit tab** (`brand-kit-panel.tsx`):
- It loads the kit with `loadKit` (`kit-actions.ts`) and shows the same
  fields and provenance badges as the setup screen. Both use `useKitForm`
  (`setup/use-kit-form.ts`) and `kitDraftFrom`/`kitUpdate`
  (`lib/setup/kit-draft.ts`), so they badge, validate and save the kit the
  same way.
- It is read-only until **Edit**: the fields sit in a disabled `fieldset`.
- **Save brand kit** calls `saveKit`. It refuses a draft kit, marks edited
  fields `user` and sets `kit_updated_at`, then returns the new summary for
  the chip.

**Older kit** (R7 D4): every library ad carries its current version's
`created_at`. A ready, unapproved card whose version predates
`brand_kits.kit_updated_at` shows an "Older kit" badge. A version that arrives
live in this tab has no time, so it never counts as older. After a save, the
tab asks `listOlderKitAds` for those ads across every campaign. If there are
any, it offers "N ready ads were made with the old kit. Regenerate them?".
**Regenerate** runs `regenerateOlderKitAds`: one `startRegenerate` per ad (the
agent's `regenerateAd` path), with feedback asking to follow the updated kit
and keep the concept. So approved or updating ads and the daily limit are
refused per ad, and the result line says how many started. Nothing
regenerates on its own.

**Refresh from site** (R7 D6): reads the store again the way research does,
without the catalog, and lets the user pick what to take.
- `refreshKitFromSite` (`kit-actions.ts`) calls `proposeKitRefresh`
  (`lib/research/refresh.ts`). It runs the same two steps as research, now
  shared in `lib/research/brand-read.ts`:
  - `readBrandLook`: Firecrawl's homepage scrape and the logo candidates.
  - `inferBrandVoice`: the `research` model with the same timeouts and
    fallback, and the same check that proof points and sample lines are
    quoted from the merchant's own text.
- It compares the result with the saved kit and returns one row per field
  that changed. A field the site gave nothing for is left out, so a failed
  read never proposes emptying a field. If Firecrawl or the model fails, the
  other half still compares and a line says what was skipped. The avoid list
  is the user's and is never proposed.
- Nothing is saved. The tab shows each row as old → new with **Accept**. A
  field whose provenance is `user` shows "Kept (you edited this)" and has no
  Accept.
- **Apply** calls `saveKit` with the accepted fields as `refreshed`. Those get
  provenance `scraped` (name, logo, colours, fonts) or `inferred` (the rest),
  not `user`, and fonts are written too. `saveKit` refuses a `refreshed` field
  whose saved provenance is `user`, whatever the client sends. The save moves
  `kit_updated_at`, so the older-kit offer follows like any edit.
- The brand page sets `maxDuration = 300`, since server actions run on that
  route and the read can take a couple of minutes.

From the new-campaign screen, the kit line's **Edit** shows the Brand kit tab
over the screen. The screen stays mounted (hidden), so campaign edits
survive **Back to the new campaign**.

### Saved artifacts (R10 D5)
A saved artifact (`ad_artifacts`) is a reusable Create ad setup: a name, a
goal preset and goal line, an offer (text, code, end date), the number of
variations, preferred angles (used first, in order) and rules (extra
direction for the briefs and images of the runs that use it).
- **Where they live**: Brand kit tab → Saved artifacts, under Brand notes.
  Each row shows summary pills and "Used on N products" (distinct products
  of the runs that used it). **+ New artifact** and **Edit** open the same
  form; **Archive** sets `archived_at` (soft delete).
- **Code**: `src/lib/artifacts/schema.ts` holds the zod schema shared by the
  form, the composer and the agent (`runSettingsSchema`, plus `name` for an
  artifact), and the pills. `src/lib/artifacts/store.ts` reads and writes
  them as the visitor (RLS); the server actions are
  `src/app/brands/[brandId]/artifact-actions.ts`. The form's fields
  (`src/components/workspace/artifacts/settings-fields.tsx`) are the ones the
  composer uses too.
- **Names** are unique among the brand's active artifacts, ignoring case and
  outer spaces (a partial unique index). A clash comes back as "There's
  already a saved artifact called …".
- Runs copy an artifact's settings when they start, so editing or archiving
  one never changes past runs, briefs or ads.

## The workspace shell (R10 D1, D2, D10)
`/brands/[brandId]` is one full-width panel with no chat. While the kit is a
draft it shows research, then the kit screen. Once the kit is approved the
header holds the kit chip and three tabs: **Products** (the default), **Ads**
("· N to review" when ads wait for a decision) and **Brand kit**.

- **URL state.** `?view`, `?product`, `?create`, `?filter` and `?ad` are
  search params changed with `history.pushState`
  (`src/components/workspace/use-workspace-url.ts`). Next.js follows them
  without asking the server, so switching tabs or opening a product or an ad
  never reloads or remounts the workspace, and Back works.
- **Live data.** The workspace loads the brand's ads and runs once
  (`loadBrandLive`) and keeps them current over one Realtime channel: `ads`
  and `ad_runs` filtered by `brand_id`. When an ad's current version changes
  it fetches that one ad again for the new image. Every tab reads this one
  copy (`useBrandLive`). The channel reloads everything each time it
  (re)connects, so missed events can't leave a card stale.
- **Home** shows each brand as "N approved ads · M products with ads".

## The Products tab (R10 D4, D9)
`src/components/workspace/products/products-tab.tsx`, spec §1.4a.

- **Loading.** `loadCatalog` (`src/app/brands/[brandId]/catalog-actions.ts`)
  reads the whole catalog in pages of 1000 (light fields only, gift cards
  left out), research's picks from `brand_kits.sources.suggested_products`
  and `catalog_synced_at`. `useCatalog` keeps one copy per brand for the
  page, shared with the pick-a-product sheet. The first time, it also calls
  `syncCatalogIfStale`: a catalog over 24 h old is re-read from Shopify's
  `products.json` (no Firecrawl, no model) and the list reloads. The header
  says "Checking the catalog…" meanwhile, then "Checked 3 hours ago".
- **Status lines** come from the live ads and runs (`productActivity` in
  `src/lib/products/catalog-types.ts`): a run in `briefing` reads "Writing
  briefs…", one in `review` "Briefs waiting for you", ads being drawn "3
  drawing…", otherwise "2 approved · 1 to review". Rejected ads don't count.
  A product with none reads "No ads yet" and gets a **+ Create ad** footer.
  They change live, since they read the workspace's Realtime copy.
- **Order and paging.** Products with ads or runs come first, newest
  activity first, then the rest by title. The grid shows 60 at a time with
  **Show more**. Search (title, type, tags), the chips (Has ads · N, Needs
  review · N, On sale, New, Bestsellers) and the Type menu filter in the
  browser, over the whole catalog. A chip that would match every product or
  none hides; the Type menu shows with 2+ types. One badge per card:
  Bestseller, else New, else On sale.
- **Unusable products.** Sold out or no photo: the card is muted, says why,
  and can't be selected or start a run (R9 D3).
- **Suggested to start.** Research's picks with a reason and **Create ad**.
  Open while the brand has no ads, then one collapsed line.
- **Multi-select.** Each card has a checkbox, up to 10. The bar shows "N
  selected", **Use saved artifact** (when the brand has any) and **Create ads
  for N products**, which calls `startRunsForProducts` and then posts each
  run's first message ("Write the briefs.") without waiting on the replies
  (`sendFirstMessage`, `src/lib/chat/first-message.ts`). The cards move to
  the top and change from "Writing briefs…" to "Briefs waiting for you" as
  the sessions finish.
- **Product page.** Clicking a card opens `?product=<id>`; Create ad opens
  `?product=<id>&create=1`. The tab stays mounted (hidden) under the product
  page, so ← Products keeps the search, filters and selection.
- **Pick a product** (`pick-product-sheet.tsx`, spec §1.4b): Create ad on
  the Ads tab opens a dialog with search, research's picks, products with
  ads (with their status), then the rest. Picking one goes to
  `?product=<id>&create=1`.

## Runs and the run session (R10 D1, D2, D4)
A **run** (`ad_runs`) is one Create ad on one product. It has its own chat,
so each run is its own conversation with the agent, and any number of runs
can wait for Generate at once.

1. **Start.** `startRun` (`src/app/brands/[brandId]/run-actions.ts`) checks
   the kit is confirmed and the product is this brand's, then inserts the run
   (`briefing`) with a copy of its settings: the composer's, else the parent
   run's (More angles, Make another), else the saved artifact's, else the
   defaults. Editing or archiving an artifact later never changes the run. It
   inserts the run's chat and returns `{ runId, chatId }`.
   `startRunsForProducts` does the same for up to 10 products at once.
2. **First message.** The browser posts the user's words (else "Write the
   briefs.") to `POST /api/chat` with `{ chatId, message }`. The route loads
   the chat (RLS: only the visitor's) and its run, and builds the
   instructions from the brand kit, brand notes, the run's settings, the
   product and the run's briefs (`src/lib/chat/run-session.ts`).
3. **Tools bound to the run.** The tools take no run or product ids; they
   are built for this chat's run, so one session can't touch another run.
   - `writeBriefs`: writes the briefs for the run's product
     (`src/lib/briefs/write.ts`, the same code as before, now given
     `{ runId }`). Preferred angles first; the run's rules and the brand
     notes as hard rules; the user's words as "direction". Run → `review`.
   - `reviseBriefs`: rewrites named waiting briefs of this run with an
     instruction each. A brief from another run is refused.
   - `generateAds`: pause 2. The turn stops on an approval; Generate approves
     it, and only then does the tool read the run's waiting briefs (the cards
     may have changed them), check the daily limit, create one ad per brief
     and start the image jobs. Run → `generated`.
   - `saveArtifact`, `proposeStandingNote` (always brand-wide) and `askUser`.
4. **No browser needed.** The route reads the model stream to the end and
   drains a copy of the UI stream in `after()`, so the reply is saved even if
   nobody reads it. Multi-select relies on this: it fires N first messages
   and doesn't wait.
5. **Generate or Cancel later.** If the user kept chatting, the waiting
   approval is no longer the newest message, and the AI SDK can't resume it.
   `generateRunFromEditor` and `cancelRunFromEditor` do the same work as a
   server action, close the old call in the saved chat and add a one-line
   note. **Discard run** sets the run `cancelled`.

The image job (`src/lib/jobs/run.ts`) reads a run ad's brand from
`ads.brand_id` and adds the run's rules to the image prompt's Rules.

## The product page (R10 D1, D2, D4)
`?view=products&product=<id>` (`src/components/workspace/products/product-page.tsx`).
The page reads the product once (`loadProductPage`: title, price, photos,
store link, per-image cost) and the product's runs with their artifact names
(`loadProductRuns`, read again whenever a new run shows up). Its ads and runs
come from the workspace's live copy (Realtime), so cards and run states move
without a reload.

1. **Header.** Back keeps the Products tab's search and filters (the tab stays
   mounted underneath). "N approved · N to review" leaves rejected ads out.
   **Download approved** links the brand zip with the product's approved ad
   ids. **Create ad** opens the composer (`?create=1`).
2. **Composer** (`product-composer.tsx`). Open when the product has no ads
   and no run waiting, or on `?create=1`. Saved artifact chips fill the
   fields (click again to clear); Variations shows the estimate from the
   real per-image price; the Offer stays a "+ Add an offer" link unless Sale
   or an artifact sets one; the reference photo defaults to the first
   packshot and only a changed one is stored on the run. **Save as artifact**
   saves the fields under a name. **Write briefs →** calls `startRun` with
   the fields, then the page shows the run and its panel sends "Tell the
   agent" (else "Write the briefs.") as the first message.
3. **Run in review** (`run-review.tsx`). Shown while a run of this product is
   `briefing` or `review`; the newest first, and a "N runs waiting" switcher
   lists the others by artifact and time. The left side is the brief editor
   (`BriefEditor` with `{ runId }`); the right is the run session
   (`SessionPanel`, the same AI Elements chat as the ad drawer), loaded from
   the saved chat (`loadRunSession`). The editor reloads whenever a
   `writeBriefs` or `reviseBriefs` call finishes, so a "make it punchier"
   turn shows in the cards.
   - A run started on this page streams its first turn into the panel. The
     send waits one tick: `useChat` stops its chat when unmounted, and React's
     dev double-mount would otherwise abort it.
   - A run started elsewhere (multi-select) is written by the server alone;
     when its status changes the panel reads the saved chat again.
   - **Generate / Cancel.** If the session's newest message is the waiting
     `generateAds` approval, the buttons answer it in the chat, which resumes
     the agent. Otherwise (the user chatted since, only the briefs that fit
     today's limit, or nothing waits after a Cancel) `generateRunFromEditor`
     or `cancelRunFromEditor` does the work on the server and the panel
     reads the saved chat back. Cancel is shown only while an approval waits.
   - **Save as artifact** (`saveRunAsArtifact`) saves the run's settings with
     the angles now in its briefs as preferred angles and their count.
     **Discard run** sets the run `cancelled` and drops its waiting briefs.
4. **Ads.** Filter pills To review · Approved · Rejected · All (default To
   review while anything is undecided, else Approved; kept in `?filter`).
   Ads are grouped by run, newest run first, under "Run · <artifact or
   Custom> · <date>"; ads from before runs sit under "Earlier ads". Approve
   and Reject act from the card with an Undo toast; Reject's toast also
   offers **Make another**: a new run from the rejected ad's run with 1
   variation and every angle this product has used excluded. **Reject the
   rest** (once something is approved) rejects every undecided ad that isn't
   running, with one Undo. **More angles** starts a run from the newest run's
   settings with the used angles excluded.

## The Ads tab and the ad drawer (R10 D1, D2, D12)
**Ads tab** (`?view=ads`, `ads/ads-tab.tsx`): every ad of the brand, newest
first, from the workspace's live copy (Realtime), so cards change as jobs run.
- Status pills Approved · To review · Rejected · All (default Approved when
  anything is approved, else To review; kept in `?filter`), and menus for
  Product, Angle and Artifact ("Custom" is a run with no artifact). Product
  titles and artifact names come from `loadAdsTabNames`, read again when an
  ad shows up whose product or artifact isn't known yet.
- Each card is the usual card (§1.6) with Approve and Reject, plus the
  product name and "<angle> · v<n> · <artifact>". Deciding, Undo toasts,
  Retry and Dismiss are one hook (`ads/use-decide.ts`) shared with the product
  page and the drawer. Reject's toast offers **Make another**: a 1-variation
  run on that product (angles used excluded), then the product page shows it.
- **Select** turns clicks into selection. **Download (.zip)** takes the
  selection, else the approved ads shown; with no filter narrowing the list it
  sends no ids, which means every approved ad of the brand.
- **Create ad** opens the pick-a-product sheet.

**Ad drawer** (`?ad=<id>`, `ads/ad-drawer-host.tsx` around the v1
`ads/ad-drawer.tsx`): about 500 px at the right, full screen on a phone, over
whatever screen opened it, so iterating from the Ads tab never leaves it.
- The v1 controls stay: Off · Safe area · Story preview, Headline and CTA
  with Apply, Versions with Restore, Approve / Unapprove, Reject / Restore,
  Download PNG. Their server actions read a run ad's brief context from its
  run and its brand from `ads.brand_id`.
- **Keys**: A, X, U and ← / → move through the grid it was opened from (the
  grid passes its order when it opens the drawer); from a pasted link, every
  ad of the brand, newest first. After Approve or Reject the drawer moves to
  the next ad in that order still to review.
- **Open product** shows only when opened from the Ads tab.
- **Agent · this ad** replaces the feedback box: the ad's saved chat
  (`loadAdSession`), then the session (`SessionPanel`), which posts
  `{ adId, message }` so the chat is created on the first message. Approved:
  "Unapprove to change this ad." and no input; rejected: no input.

## Briefs
**Writing them.** When Confirm resumes the agent, it calls `writeBriefs`
(`src/lib/briefs/write.ts`) with the new campaign. For each of the
campaign's products, in parallel:
1. **Product facts** (`product-facts.ts`): the product page is scraped once
   with Firecrawl for its description and benefits, and Shopify's
   `/products/<handle>.js` adds the photos' alt text and tells us which image
   belongs to the first in-stock variant. That image becomes the brief's
   reference packshot. All of this is saved in `products.page_copy`, so the
   next run skips the scrape. If Firecrawl fails, the Shopify description
   stands in and the model is told the copy is thin (and the next run tries
   Firecrawl again).
2. **The briefs model** (`MODELS.briefs`, with the text fallback) gets the
   brand kit, proof points, the campaign (goal, offer), the product facts and
   the price line formatted in code (`$27.99 (was $39.99)`), plus the avoid
   list and rule notes as hard rules (`prompt.ts`). It must return exactly
   the asked number of briefs, each with an angle from the
   allowed list: `offer` only if the campaign has an offer, `social-proof`
   only if the kit has proof points. The number is the campaign's
   `ideas_per_product` (1–6, default 3), unless the call asks for a count,
   as **More for <product>** does.
3. **Code checks** (`rules.ts`): different angles, allowed angles, headline
   ≤ 40 characters, CTA ≤ 20 characters and 4 words, scene ≤ 700, no avoid
   term (whole word, any case), and no two scenes of one product nearly the
   same (`scenesTooSimilar`: 65 % or more of the shorter scene's words, minus
   small words, appear in the other; R9 D5). If anything fails, the model gets one
   rewrite with the problems listed. A brief that still repeats an angle is
   dropped; one that is still too long is kept and shows red in the editor.
4. **Save**: the product's older `proposed` briefs are discarded and the new
   ones saved as `proposed`. A product whose call fails on both models comes
   back with an error; the others carry on.

**Pause 2.** The agent says how many briefs are ready and calls
`generateAds`. That tool needs the user's approval (`toolApproval:
'user-approval'` in the chat route, signed with `AI_APPROVAL_SECRET` so a
browser can't fake one), so the agent's turn stops there. The chat shows a
card with Generate and Cancel, and the work panel shows the brief editor
(`src/components/workspace/briefs/`).

**The editor.** Briefs grouped by product, each with its angle, headline,
CTA (with counters), the price line with a Show price toggle, the scene and
Remove (down to one per product). Every edit is saved about half a second
after the user stops typing (`brief-actions.ts`, as the visitor, so RLS
applies). **Add angle** lists the allowed angles the product hasn't used yet
(up to 6 briefs) and asks the briefs model for one brief with that angle. A
product whose briefs failed shows "Couldn't write briefs for …" with
**Retry**, which runs the same writer for that product only; the result in
the chat is updated too, so the agent knows it worked.

Per brief and per product (R9 D2, D5):
- **Photo**: each card shows the product photo the image model will get
  (`briefs.reference_image_url`, which the job snapshots). **Change** opens
  a grid of the product's own photos, packshots first; `setBriefPhoto`
  refuses any URL that isn't one of them.
- **Rewrite**: `rewriteOneBrief` saves pending edits first, then runs the
  regenerate path's `rewriteBrief` with the angle locked and the product's
  other scenes listed as ones to avoid. The row is updated in place; the
  photo stays.
- **Write my own** (next to Add angle, same angle list): `writeOwnBrief`
  adds an empty brief with that angle, the kit's default CTA and the photo
  most of its siblings use. It shows red until headline, CTA and scene are
  filled, so Generate waits.
- A card whose scene reads like a sibling's says so, with "Edit one, or
  Rewrite". It's a warning; Generate isn't blocked.

The bar at the
bottom shows "9 ads · about 30 s · about $0.53" (per-image price × 1.2).
Generate is disabled while a field is red, an edit didn't save, or none of
today's 60 demo images are left.

**Big batches and the daily limit** (R9 D4, `generate-confirm.tsx`). Both
Generate buttons (editor bar and chat card) go through `usePauseTwo`.
Above 12 ads (`LIMITS.confirmAdsAbove`), or when the batch is bigger than
what's left today, a dialog asks first: "This makes 30 ads, about $1.80, and
uses 30 of the 41 left today." Over the limit it offers **Generate the 12
that fit**: the first briefs in editor order (`fitIds` in the editor's
status). That subset can't ride on the tool approval, so it goes through the
`generateFromEditor` server action with `onlyBriefIds`, which closes the
approval in the saved chat and tells the agent the rest are still waiting.
The other briefs stay `proposed`, which the library counts as waiting.

**Generate** first saves any pending edits, then answers the approval. The
tool runs on the server (`startGeneration`, `generate.ts`): it reads the
campaign's `proposed` briefs as they are now (not what the agent first
proposed), checks them and the daily limit again, marks them `approved` and
creates one `ads` row per brief with status `queued`, then starts one image
job per ad (next section). The agent then says how many ads started for
which products. **Cancel** denies the approval, and
the agent asks what to change. If the user chatted while the editor was
open, the approval is no longer in the newest message, which the AI SDK
can't resume; then Generate and Cancel run as server actions that do the
same work and mark the call answered in the saved chat, and a short chat
message tells the agent.

**More for a product.** After ads exist, the ads library has "More for
<product>" under each product. It asks the agent, which calls `writeBriefs`
for that product with the angles it already has excluded, then pause 2
again. If every allowed angle is used, the agent says so and offers to
repeat angles with new scenes.

## Generating an ad
**Starting the jobs** (`src/lib/jobs/start.ts`). Generate inserts one `jobs`
row per ad (kind `generate`, with a snapshot of the brief as it is now),
then calls our own `POST /api/jobs/run` once per ad, all at the same time,
with a shared secret in the `x-job-secret` header. It waits only for each
call's quick "202 Accepted", not for the image. Each call is a separate
serverless invocation, so every ad has its own 300 s budget and nothing
waits on anything else. The call goes to the same address the user is on
(so a preview deployment calls itself), and on a protected preview it also
sends Vercel's bypass header. If a call doesn't answer, that ad is marked
failed with Retry and the others carry on.

**The job route** (`src/app/api/jobs/run/route.ts`) checks the secret, then
*claims* the job: it flips `queued` to `running` only if it is still
`queued`, so a duplicate call does nothing. It sets the card to
"Drawing the ad", hands the work to `after()` (which keeps running after
the response is sent) and answers 202.

**The work** (`runAdJob`, `src/lib/jobs/run.ts`) runs with the secret-key
client, because there is no user session in the background; every query is
filtered by the job's owner. Each phase writes a heartbeat to the job and
the card's status:
1. **Prepare**: first a stale sweep for this visitor (below). Then it loads
   the product, the brand kit (colours, fonts, imagery style, voice), the
   active "rule" notes and the price line (formatted in code). The
   reference photo is the brief's packshot, fetched from Shopify's CDN at
   2048 px wide and turned into a JPEG (GIFs are skipped).
2. **Image** (`image.ts`, prompt in `prompt.ts`): the prompt holds the scene,
   the exact headline and button text in quotes, the price line if shown,
   the brand's colours and style, and the rules. Placement is in pixels of
   that model's own canvas, e.g. "all text between y=270 and y=1245 of 1920,
   and at least 65 px from each side" for Sunburst. Sunburst is called with
   `generateImage` (1088x1920, high quality); Nano Banana with
   `generateText`, which returns the picture as a file. Each call has a 120 s
   timeout and the SDK's 2 retries; any warnings go into `jobs.attempts`.
   If Sunburst fails for any reason (busy, error, timeout or refusal), the
   same prompt runs once on Nano Banana, if at least 125 s of the job's
   280 s are left. If both fail, the card says "The image model is busy.
   Try again in a minute." or "The image model declined this brief."
3. **Upload** the PNG to `ad-images` at `{owner}/{ad}/{version}.png`, tried
   twice before "Couldn't save the image."
4. **Check the text** (`ocr.ts`): the card says "Checking the text". A 720 px
   JPEG copy goes to the OCR model (Claude Sonnet 5.5, with the text
   fallback), which lists every text block it sees with a box, as
   structured output. Code then compares: headline and button must match
   exactly (curly and straight apostrophes count as equal), and every box
   must sit inside Meta's safe band (top 14%, bottom 35%, 6% each side, and
   below 60% of the height nothing past 79% of the width, where the Reels
   side buttons sit; one point of tolerance). On a miss, the job draws once more with the problem
   named in the prompt ("the headline read … instead of …", "some text was
   above the top margin") and keeps whichever of the two scores better:
   exact text first, then placement. If both miss, the ad is still shown,
   with a warning such as "The headline may sit under Instagram's top bar."
   If the OCR models fail, the ad is shown with "Text not checked".
5. **Finalize**: an `ad_versions` row (model, exact prompt, brief snapshot,
   OCR result, cost from the Gateway, time taken), then the ad points at it
   and becomes `ready`. The image that lost the comparison is deleted.

A failure anywhere ends the job as `failed` with a plain reason on the card.

**When a job is lost.** `after()` is best effort: a crash or a new deploy
kills the work silently. So `sweepStaleJobs` (`sweep.ts`) marks any job with
no heartbeat for 330 s as failed and its card as "This took too long."
(with Retry). It runs whenever the ads library loads and at the start of
every job of that visitor.

**The daily cap.** A visitor can start 60 image jobs a day (counted from
`jobs`). Generate and Retry check it before starting anything.

## Later campaigns and the campaign switcher
Once the brand is set up, the workspace header has **New campaign**. It
opens the campaign-only screen at once (above). Confirm sends 'I set up a new
campaign, "<name>". Please write its briefs.', and briefs and Generate then run
exactly as for the first campaign. The button is disabled while the agent is
answering or a pause is open.

The open campaign lives in the URL (`/brands/<id>?campaign=<id>`), so a
reload or a shared link opens the same campaign; with no `campaign` in the
URL the newest one opens. Switching uses the browser's `history.pushState`,
which Next.js turns into a router update without a server round trip, so
Back returns to the previous campaign. Confirming a new campaign opens it,
and a brief editor that opens for another campaign (say the user asked for
"More" in chat while looking elsewhere) switches to that campaign.

The switcher sits at the top of the work panel: the open campaign's name
and counts ("9 ads · 2 approved · 3 rendering"), and a menu of all the
brand's campaigns with theirs. It reloads its list whenever the chat moves,
when the menu opens, and on any `ads` change in the open campaign (its own
small Realtime channel, debounced), so the counts keep up with the cards.
It is disabled while the brief editor is open or briefs are being written.

The ads library loads the campaign in the URL and re-subscribes its
Realtime channels to it on each switch (showing the loading state, not the
last campaign's cards, in between). Each chat message also carries the open
campaign's id, and the agent's per-turn state names it and lists its ads
(id, product, angle, headline, status), so "these ads" and "More for X"
mean the campaign the user is looking at.

**Archive** (R7 D8): the switcher's menu ends with Archive (or Unarchive)
for the open campaign. `setCampaignArchived` sets or clears
`campaigns.archived_at`. If no campaign was in the URL, the switcher first puts
the open one there, so the panel doesn't jump to another campaign. Archived
campaigns move into an "Archived (N)" submenu, and the open one shows an
"Archived" tag. With no campaign in the URL, the workspace opens the newest
active campaign. Archived campaigns aren't linked from Home, but their ads
stay in the library and the Approved tab.

Standing notes are read per campaign: brief writing and image jobs
take brand-wide notes plus only the notes whose `campaign_id` is the
campaign being worked on (see "Standing notes").

## The ads library
After Generate, the work panel shows the campaign's ads grouped by product
(`src/components/workspace/ads/`). The library is loaded by a server action
(which runs the stale sweep first) and then kept live with Supabase Realtime:
it listens to `ads` changes for the campaign and to new `ad_versions` rows
for its ads, and reloads in full each time the connection (re)opens, so a
reload or a dropped connection never leaves a card behind. Filters: All,
In progress, Ready, Approved, Failed.

Each card follows its ad's status: "Waiting…" (queued), a shimmer with
"Drawing the ad · 0:14" (the timer counts from when the status last
changed), "Checking the text", then the image with its angle and headline,
plus a warning badge when the text check had a concern. A failed first
draw shows the reason with **Retry** (a fresh job with a fresh time budget)
and **Rewrite brief**, which opens the ad's drawer with a suggested message
for the agent in its feedback box. A failed edit keeps the old image with
an "Edit didn't work" strip, Retry and Dismiss. Clicking a card opens its
drawer (below). **Download approved (.zip)** in the campaign header is
enabled once an ad is approved. "More for <product>" asks the
agent for another set of briefs.


## Reviewing: Reject and Restore
An ad has a review state on top of its job status (R8 D1). Approved means
`approved_version_id` is set. Rejected means `ads.rejected_at` is set.
Anything else is still to review. The database refuses a row that is both
rejected and approved.
- `rejectAds(ids)` and `restoreAds(ids)` (`review-actions.ts`) take several
  ids, so a sweep and its Undo are one call each.
  - Reject only touches ready or failed ads that aren't approved, aren't
    rejected already and have no job running. It returns the ids it changed,
    so Undo restores exactly those.
- **Approve, edit, regenerate, Restore version and Retry** refuse a rejected
  ad ("Restore it first"). The job claims also filter on `rejected_at is
  null`, so a reject racing an edit can't slip through.
- **The older-kit offer** (R7 D4) skips rejected ads.
- **The agent** sees rejected ads marked "rejected" in the open campaign's
  list and in an attached ad. Its instructions say to leave them out of "all
  the ads" and to point to Restore instead of editing them.
- **Removed products:** `campaign_products.removed_at` marks a product
  removed from a campaign (R8 D5). For now, the agent's campaign summary
  leaves such products out, and the library returns `removedAt` per product.

### Deciding from the grid
The campaign page opens on **To review** (`ads-library.tsx`, R8 D2). The
filters are To review · Approved · Rejected · All:
- **To review** is every ad without a decision, including ones still drawing
  or failed, since they still need you.
- **All** leaves out rejected ads. Rejected ads only show under Rejected.
- The header counts progress: "4 of 9 reviewed · 3 approved", plus "· 5
  drawing" while any ad is queued, drawing or checking (R9 D4). Each product's
  header says how many are approved, to review, drawing, failed and rejected.
- **Jump bar** (R9 D7): from 4 product sections under the current filter, a
  row of chips under the filters, one per product: thumbnail, title and
  "approved/total" (total counts every ad, rejected too). A click scrolls that
  product's section to the top. On a phone the row scrolls sideways, like
  the filters.

Each card has ✕ Reject and ✓ Approve in its bottom corner (`ad-card.tsx`).
On a phone they're always there. With a mouse they appear on hover or when
the card has keyboard focus. A failed ad only gets ✕, in the top corner. A
rejected card is dimmed and shows Restore.

A decided card leaves To review, so each decision shows a toast (sonner,
mounted in the root layout):
- **Approved**, with Undo (unapproves).
- **Rejected**, with Undo (restores) and **Make another**. Make another sends
  the agent "Make one more ad for <product> with an angle not tried yet." The
  agent writes a brief, which waits for Generate like any other (R8 D8).

### The handoff zip
Download approved on the product page and Download (.zip) on the Ads tab both
call `/api/brands/:brandId/approved` (ads by `ads.brand_id`; up to 300 ids,
about 11 KB of URL), which builds the zip in `lib/approved-zip.ts` (R8 D7,
R10 D1):
- one folder per product, `<product-handle>/<angle>-v<n>.png`;
- `ads.csv` at the top, with one row per image: its path, product, product
  URL, angle, headline, CTA, artifact name, offer, offer code and approval
  time. The artifact and offer come from the ad's run (its settings snapshot),
  not from today's artifact.

The headline and CTA come from the approved version's own snapshot, so they
match the picture. The CSV quotes commas, quotes and line breaks. It puts a
`'` before a field starting with `=`, `+` or `@` so a spreadsheet shows it
as text. The per-campaign zip route is gone (R10-10).

### When a campaign is done
`isCampaignDone` (`library-types.ts`, R8 D6) says a campaign is done when
nothing is left to review and at least one ad is approved. It's worked out
each time, never stored. The switcher then says "Done · 4 approved" instead
of "3 to review · 2 approved". The campaign page shows a card with the
approved ads per product, and three buttons: **Download (n)**, **Open in
Approved** and **New campaign**.

Briefs still waiting for Generate (for example after a cancelled Generate)
don't block Done; the card says how many are waiting. Restore, or new ads
from More, make the campaign not done again by themselves.

### Reject the rest
Once a product, or the campaign, has an approved ad, **Reject the rest (n)**
appears (R8 D4):
- for the campaign, on the campaign bar;
- for one product, in its header's ⋯ menu.

It rejects every ready or failed ad there with no decision yet, in one
`rejectAds` call. Ads still drawing are left alone. The toast's Undo
restores exactly those ads.

### Adding products to a campaign
**Add products** on the campaign bar (R9 D8, #125) opens the picker sheet
over the whole catalog (`loadCampaignPicker` in
`campaign-product-actions.ts`, which shares `src/lib/products/catalog.ts`
with the setup screens). Products already in the campaign are disabled;
removed ones show **Put back**, which runs the R8 restore. The button is off
at 10 products and while the agent is answering.
- **Add n products** calls `addProductsToCampaign`: it checks the products
  are the brand's, not already in the campaign, and that the total stays at
  10 or under, then inserts rows after the existing ones with `added_at` now.
- The panel then sends 'I added <names> to "<campaign>". Please write their
  briefs.' The agent calls `writeBriefs` with just those `productIds` (the
  campaign's own ideas per product), then `generateAds` with the same
  `productIds`.
- With `productIds` set, the brief editor shows only those products, and
  `startGeneration` approves only their briefs. Older waiting briefs of other
  products stay waiting and aren't swept into this Generate.
- Existing ads aren't touched. The new ads land in To review, so a Done
  campaign stops being Done until they're decided.

**From chat** (R9 D10, #142). "Add the baby blanket to this campaign" makes
the agent call `addProducts` with the campaign id and the names. The tool has
no `execute`: the workspace opens that campaign, and the ads library opens
the same sheet with the matches selected (`loadCampaignPicker`'s
`preselectIds`, matched only among products that can be added) and the
first unmatched name in the search. The chat card says to check the panel.
**Add** saves the rows as above, but answers the call with
`{ productIds, titles }` instead of sending a message; closing the sheet
answers `{ cancelled: true }`. The agent then calls `writeBriefs` and
`generateAds` with those `productIds`. It can't add products any other way.

### Removing a product from a campaign
A product header's ⋯ menu has **Remove from campaign** (R8 D5). It's off for
the last product. The dialog says what stays and what goes.
`removeProductFromCampaign` (`review-actions.ts`):
1. sets `campaign_products.removed_at`;
2. discards the product's briefs still waiting for Generate;
3. rejects its unapproved ads with the same timestamp, running ones included,
   so a job that finishes later lands rejected.

Approved ads stay approved, and stay in the zip and the Approved tab.
`loadBriefContext` skips removed products, so More, the agent and the brief
editor write nothing new for them. Undo, from the toast or from **Put back**
on the removed section, clears `removed_at`. It restores the ads whose
`rejected_at` matches it. Waiting briefs only come back from the toast.

### Deciding in the drawer
In a campaign, the drawer's footer has **Reject** and **Approve**, with
their keys shown on the buttons (R8 D3):
- **A** approves, **X** rejects, **U** undoes the last decision, **←/→**
  move through the ads in the current filter ("3 of 9" in the header).
- Keys are ignored while you type in a field, or with Cmd, Ctrl or Alt held.
- After a decision, the drawer opens the next ready ad still to review, or
  closes when none is left.
- A rejected ad shows Restore, and its edits are locked.

The Approved tab's drawer doesn't get these. It keeps Approve and Unapprove.

## Editing and versions
Clicking an ad opens its drawer (`src/components/workspace/ads/ad-drawer.tsx`):
a panel over the work panel on a computer (the chat stays live beside it), full screen on a phone. It shows the image large,
with three options under it: **Off**, **Safe area** (shades what Instagram's
top bar, bottom buttons, side margins and side-button rail cover; on by itself
when the ad has a placement warning) and **Story preview** (a rough sketch of
a Stories ad's top bar, side buttons and CTA over the image). Its server actions are in
`src/app/brands/[brandId]/ad-detail-actions.ts`. None of them goes through the
agent.

**Headline and CTA.** Changing a field and clicking **Apply** checks the same
limits as the brief editor (length, CTA words, avoid list), then starts an
edit (`startEdit`, `src/lib/jobs/edit.ts`, which the agent's `editAd` will
reuse). `startEdit` refuses an approved ad, an ad with a job running, and the
daily cap. It saves a `feedback` row (`source: 'field'`, `route: 'edit'`,
text `Change only the headline to "…"`), moves the ad to "Updating…" with
the current image still shown, and starts one `edit` job. The job's brief is
the current version's brief with the new headline, so the text check expects
the new words.

**The edit job** (`runAdJob`, `editPlan` in `src/lib/jobs/run.ts`) downloads
the current version's PNG from Storage and sends it to the model that made
that version (Sunburst, or Nano Banana if the first draw fell back), with an
"Edit this image. Change only … Keep everything else exactly the same"
prompt (`editPrompt` in `prompt.ts`) that also lists the exact text the
result must show and the safe band. An edit never switches models, so the
look never changes. Then upload, the same text check (one retry on a miss)
and a new `ad_versions` row of kind `edit`, with the instruction and the
feedback it came from. The brief takes the new headline or CTA, so the card
and later edits read what the image shows. If the edit fails (model busy,
refusal, upload, timeout), the job fails, the old image stays current, and
the card and drawer show "Edit didn't work: …" with **Retry** (reruns the same
edit) and **Dismiss** (back to ready).

**Fix text placement.** When an ad has a text warning, the drawer explains it.
If the check found something specific, **Fix text placement** runs an edit
whose instruction names it: make the headline (or button) read exactly the
expected text, and/or move the text into the safe area.

**Versions.** Every image that was ever shown is a version, newest first, with
its kind and what was asked ("Edit: the headline to "…""). **Restore** makes
an older version current without drawing anything: the brief's text goes back
to that version's, and the warning is recomputed from that version's check.

**Approve.** **Approve** (only when the ad is ready) stores the current
version as the approved one, with the time. Edit fields, Fix text placement
and Restore lock until **Unapprove**. While a job runs, all of them wait.

**Downloads.** **Download PNG** gives the current version at full size (a
Storage link with `?download=`, so the browser saves it). **Download approved
(.zip)** (`GET /api/campaigns/[campaignId]/approved`) collects each approved
ad's approved version into one zip with `fflate`, named
`<product>-<angle>-v<n>.png`. It runs as the visitor, so it only sees their
own ads.

**Feedback box.** "Tell the agent what to change" sends the text to the chat
with this ad attached (next section).

## Feedback routing
**The ad session** (R10 D2, `src/lib/chat/ad-session.ts`). Every ad has its
own chat, so feedback is never "attached": the session is bound to the ad.
The browser posts `{ adId, message }` to `POST /api/chat`. The route finds
the ad's chat, or creates it on the first message (`findOrCreateAdChat` in
`src/lib/chat/session-turn.ts`; `chats.ad_id` is unique, so two first
messages at once share one chat), then runs the same session turn as a run.

**What the agent sees.** Each turn reads the ad again (as the visitor, RLS)
and puts it in the instructions: the product and price, the review state
(waiting for review, approved and locked, rejected, failed, updating), any
text warning or error, the brief (angle, headline, button, price shown,
scene), every version (number, kind, the words that made it, which one is
shown), and the run it came from (goal, offer, rules, saved artifact). Brand
notes and the kit's state are there too.

**Tools bound to the ad.** `editAd`, `regenerateAd`, `proposeStandingNote`
(always brand-wide) and `askUser`. None takes an ad id, so a session can't
change another ad.

**Routing.** The rules, with examples, are in the ad session's fixed
instructions:
- A local change (headline or button text, colour, light, "warmer", a less
  busy background, removing an object) → `editAd`.
- A concept change (a new scene, pose, setting or lead message: "show it in
  someone's hand", "lead with the sale") → `regenerateAd`.
- Unclear ("make it pop") → `askUser` with 2-3 concrete options.
- Other ads ("make them all warmer") → the agent says this chat changes only
  this ad, and offers a brand note if it reads as a rule.
- A rule for later ads ("never say…", "no dark backgrounds") →
  `proposeStandingNote` (next section), plus an edit or regenerate if the
  user also asked to fix this ad.
- An approved ad → the agent says to click Unapprove first; if it calls a
  tool anyway, the tool refuses with "This ad is approved. Unapprove it to
  make changes."

**`editAd`** (`editAdForAgent` in `src/lib/chat/ad-feedback.ts`) checks the
ad is in this brand (`ads.brand_id`). If the edit changes the headline or button, the agent
also passes the new text; it is checked like the drawer fields (length,
words, avoid list) and goes into the edit's brief, so the text check expects
it. Then it is E7's `startEdit`: refused if approved or a job is running,
daily cap, a `feedback` row (`source: 'chat'`, `route: 'edit'`, the user's
words, `brand_id`), and one `edit` job on the model that made the current image.

**`regenerateAd`** (`startRegenerate`, `src/lib/jobs/regenerate.ts`) makes the
same checks, then asks the briefs model (with the text fallback) to rewrite
the ad's brief (`src/lib/briefs/rewrite.ts`). The model gets everything brief
writing gets, plus the current brief and the feedback, and returns one
brief: usually a new scene, a new headline or angle only if the feedback
asks for a new message. The same code checks run, with one rewrite on a
miss. If the rewrite fails, nothing changes and the agent says so.
Otherwise the ad is claimed ("Updating…" over the old image, or "Waiting…"
if it never had one), a `feedback` row is saved with `route: 'regenerate'`,
and a `regenerate` job starts with the rewritten brief as its snapshot. The
job draws like a first draw: the product photo, the generate model, the
image fallback, the text check. When the new version is saved, the brief row
takes the rewritten fields, so the card and the drawer show the new
headline. If the job fails, the old image and brief stay; Retry reruns the
regenerate.

**`askUser`** has no `execute`. The chat shows the question with one button
per option; a click gives the call its answer, which resumes the agent. If
the user types instead, the options grey out and the typed message is the
answer. When the agent answers a new message with a question, that message
is saved in `feedback` with `route: 'clarify'` and the ad's `brand_id`.

**Where it shows.** The chat shows "Edit: Change only …" or "New brief:
"…"" with the new scene, or the reason a tool refused. The card shows
"Updating…" and then the new image. Every new version points at its
`feedback` row, so the drawer's Versions strip labels it with the user's
words.

## Standing notes
**Proposing one.** When the user states a rule for every later ad ("never
say grip", "no dark backgrounds", "for this campaign, always show it in
use"), the agent calls `proposeStandingNote` (`src/lib/chat/tools.ts`) with
the text, a kind and a scope:
- **kind** `avoid` for a word or claim never to use in the copy (the text is
  just the word, "grip"), `rule` for anything else (one short sentence, "No
  dark backgrounds").
- **scope** `brand` (every campaign) unless the user limits it to this
  campaign; then `campaign` with the open campaign's id from the agent's
  state (if the id is missing, the open campaign from the request is used).

The tool needs the user's approval (`toolApproval: 'user-approval'` in the
chat route, signed like Generate), so nothing is saved yet. The chat shows a
card: "Save this for all future ads? "Never say "grip"" · Brand-wide" with
**Save** and **Don't save**. An avoid note reads "Never say …" on the card
and in the list. Only cards in the newest message that holds a note call
take a click.

**Saving.** Save answers the approval with `addToolApprovalResponse`, which
resumes the agent, and the tool runs (`saveStandingNote`,
`src/lib/notes/notes.ts`), as the visitor:
1. If the same note (kind, text in any case, scope) is already active, it
   returns that one.
2. The user's message (with the ad, in an ad session) is stored in `feedback` with route
   `standing_note`, and the note's `feedback_id` points to it.
3. The note is saved as `active` in `standing_notes` (`campaign_id` null for
   brand-wide).
4. A brand-wide `avoid` note is also added to the kit's `voice.avoid`, so it
   shows in the setup screen's "Words and claims to avoid". A campaign avoid
   note needs no copy: brief writing reads active avoid notes for the
   campaign.

The card then shows "Saved: … · Brand-wide" (or "Loopy · December only")
and "Applies to new briefs and images. Existing ads stay as they are;
regenerate one to apply it." The agent says the same in a sentence and, for
an avoid note, names any ad in the open campaign whose headline uses the
word. **Don't save** denies the approval and the agent asks what to change
(the wording, or this campaign only). If the user typed instead of clicking
and the card is no longer in the newest message, the buttons still work:
a server action (`answerNoteFromChat`, `note-actions.ts`) saves the note and
marks the call answered in the saved chat, the browser patches its copy,
and a short chat message ("I saved the note "grip".") tells the agent. For
the model only, a note card nobody answered gets a placeholder result, as
for Generate.

**How notes change later generations.** Nothing reads notes at save time;
every later run reads the active ones:
- **Briefs** (`loadBriefContext`, `src/lib/briefs/write.ts`): brand-wide
  notes plus the campaign's own. The prompt lists the avoid terms (the kit's
  `voice.avoid` plus active avoid notes) under AVOID and the rule notes under
  RULES, and the instructions say never to use an AVOID word and to follow
  every RULE. Code then rejects a headline or CTA with an avoid term (whole
  word, any case) and asks for one rewrite; a brief that still has one is
  flagged red in the editor and Generate refuses it. The same list checks
  "More", Add angle, regenerate rewrites, the drawer's text fields and the
  agent's text edits.
- **Images** (`loadJobContext`, `src/lib/jobs/run.ts`): every active `rule`
  note for the brand or the ad's campaign goes into the image prompt under
  "Rules (always follow)". Edits use their own prompt and don't include
  rules: an edit changes only what it names.

**What the agent knows.** Its per-turn state lists the active notes (kind,
text, scope), so it doesn't propose one twice and can answer "what notes do
I have?".

**The Notes list.** Brand → Notes: the workspace header's **Notes** button
(once the brand is ready) opens it in the work panel, and the setup screen
shows it under Brand once any note exists. Each active note shows its text,
"Avoid word" or "Rule" and its scope, with **Archive**. Archived notes are
listed below, greyed. Archiving a brand-wide avoid note also removes the
word from the kit's `voice.avoid`, unless another active brand-wide avoid
note has it. Archived notes stop applying to new briefs and images; ads
already made don't change.

