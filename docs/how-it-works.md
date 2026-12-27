# How it works: plain-English walkthrough of every pipeline, updated in the same PR as the code.

## Storage
Images live in one public Supabase Storage bucket, `ad-images`, created by the
migration in `supabase/migrations/`. Only the server writes to it, using the
secret key (`src/lib/supabase/admin.ts`). Anyone can read an object by its
public URL, so the browser just renders `<img src={publicUrl}>`.

## Home and adding a store
**The home page** (`src/app/page.tsx`) asks for a store URL. It always
shows the landing page (`src/components/landing/landing-page.tsx`): a Ploy-style
feature page with the URL input in the hero. Three small client
components animate it: `PloyButton` is ploy.ai's call-to-action button
(Make ads), rebuilt with the browser's Web Animations API: on hover it springs
larger and each letter squashes, tilts and flashes a Ploy colour in turn, with
GSAP's elastic and power eases written out as CSS `linear()` curves; `ScrollFill` sets each word's `--fill` from the
heading's position in the viewport (a CSS gradient clipped to the text paints
the filled part in ink), and `Balloon` plays Ploy's balloon video only while
it's on screen. The ads in the hero and the strip are static files in
`public/landing/`, copied from approved ads. With brands, a "Your brands" section sits right
under the hero (the nav gains a "Your brands" link to it, and the workspace's
back arrow goes to `/#brands`), with one card per brand (logo, name, domain,
"N approved ads · M products with ads · last activity"). Cards come from one
query of `brands` with their kit name, logo and `kit_status` and their ads
(`ads.brand_id`). Rejected ads don't count towards "products with ads"; last
activity is the newest of the brand's `updated_at` and its ads' status
changes. Newest activity first.

The whole card links to the workspace, which opens on Campaigns. A
kit still at `draft` shows "Brand kit not approved yet" and **Finish setup**,
which opens the brand screen.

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
4. A Shopify store creates rows as the visitor (so RLS applies): the
   `brands` row (domain, origin after redirects, currency) and a `brand_kits`
   row holding just the store name from `/meta.json`. If the kit insert
   fails, the brand is deleted again and the form shows an error. Then research is claimed
   (below) and the browser goes to `/brands/<id>`.

`fetchCatalog(domain)`, in the same module, reads every product from
`/products.json` 250 at a time and shapes it into `products` rows: price of
the first available variant, sale price only when it's really higher, GIFs
dropped, and images linked to a variant marked as packshots. Research will
call it. All Shopify-specific code sits behind `detectStore` and
`fetchCatalog`, so another kind of store can be added in one place.

On a first visit the form waits for the anonymous sign-in to finish before it
submits, so a brand is never created without an owner.

### The second way in, and the opening screen (R12)
"How it works" in the nav opens `/how-it-works` (three cards), whose **Let's
go** opens `/start`: one card with the same form as Home (`StartBrandForm`).

**Nothing waits to look like it worked.** On submit the form checks the address
in the browser, then covers the page with the research
page (`home/opening-store.tsx`) while `startBrand` checks the store. The brand page's
loading state (`BrandLoading`) draws the same page with the same name, and so
does the research panel (all use `research-checklist.tsx`), so the user sees one
screen from the click to the brand screen. The
headline (`research-headline.tsx`) loops through what the running step does; it
is driven by the step alone, so it never claims a later step. The name is passed along in a variable in the browser (`setOpening`);
the workspace clears it. If the store is refused, the cover lifts and the form
shows why.

## Data and auth
**For now, one shared workspace** (#133). When the server has
`DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` set, `src/proxy.ts` checks every
request (except `/api/jobs`): if the visitor's session isn't that email, it
signs them in as that user with `signInWithPassword` and writes the session
cookies onto the response. The password stays on the server. So every browser
is the same Supabase user and sees the same brands, products and ads, and the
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
Brand → Campaign → Ad (R11 D1). `brands` at the top, with its `brand_kits`
row, `products`, `standing_notes` and `campaigns`. A campaign has one to four
products (`campaign_products`) and holds `briefs`, the plan behind each of its
`ads`. An ad's live words are on the ad itself (`headline`, `cta`). Each
ad keeps every image it ever showed as an `ad_versions` row, plus its `jobs`
and `feedback` (which carries `brand_id`). A `chats` row belongs to
one ad, with its `chat_messages`. Deleting a brand deletes
everything under it. Every row carries `owner_id`,
which defaults to the signed-in user, plus `created_at` and (on rows that
change) `updated_at`, which a trigger keeps current.

**Who can see what.** Row Level Security is on for every table. A signed-in
user (anonymous users count) can read, add, change and delete only rows whose
`owner_id` is their own id. Requests with no session get nothing. The app's
server code uses the visitor's session (`src/lib/supabase/server.ts`), so the
same rules apply there. Background jobs have no session, so they use the secret
key (`admin.ts`) and only touch rows of the job's owner.

**Live updates.** `ads`, `ad_versions`, `campaigns` and `brands` are in Supabase Realtime.
The browser can subscribe to changes on them, and Realtime applies the same
RLS, so each visitor hears only about their own rows.

**Types and config.** `src/lib/supabase/database.types.ts` is generated from
the live schema (`pnpm db:types`) and gives every query typed rows. Model ids,
image settings, the safe band and limits are in `src/lib/config.ts`; the limits
the UI also needs are in `src/lib/limits.ts`.

**Save your work** (R7 D10, revised: email and password;
`components/home/save-your-work.tsx`): Home's account line: under the brand list,
or at the end of the landing page when there are no brands. No email is sent: "Confirm email" is off in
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

**Model call telemetry** (`ai_calls`, #194). Every call to a model leaves a
row: which skill made it (research, campaign brief, briefs, brief rewrite,
retext, OCR, image generate or edit, ad agent), the version of that skill's prompt
(`src/lib/ai/prompt-versions.ts`), the model asked for and the model that
answered, tokens in and out, how many input tokens came from the prompt
cache, the Gateway's cost, how long it took, and whether it failed. Each row
carries the ids it was for (brand, campaign, ad, job, chat), so cost per
campaign or per ad is a sum. One helper writes them, `recordAiCalls` in
`src/lib/ai/calls.ts`:
- `generateTextWithFallback` takes a `trace` and records each attempt, so a
  fallback shows as two rows: the primary failing, then Luna answering.
  Research, brief writing, rewrites and OCR all go through it.
- `callImageModel` records each image attempt (also still logged in
  `jobs.attempts`).
- The session's `streamText` gets `stepTelemetry(...)`: one row per step,
  since each step of a turn is one model call. A step the Gateway answered on the
  chat fallback is recorded with `model` = `MODELS.textFallback` and
  `model_requested` = `MODELS.chat`: `sessionTurn` reads the answering model
  from the step's `response.modelId`, since `step.model` is the one asked for.
  The Gateway spells names its own way (`claude-haiku-5-5`), so `answeredBy`
  matches them to our ids first (#288).

The write runs in `after()` with the secret key: the user never waits for
it, and a failed write is only logged. It looks up the owner from the brand
(cached), so call sites pass ids, not users. Visitors can read their own rows
but not write them.

**Model call traces** (Braintrust, `src/lib/ai/tracing.ts`). `ai_calls` says
what a call cost; a trace shows what the model was told and what it said. It
is on wherever `BRAINTRUST_API_KEY` is set, and goes to the Logs of the
Braintrust project `ploy-ads-manager`.
- `src/instrumentation.ts` runs once when a server instance starts and
  registers Braintrust with the AI SDK. From then on the SDK reports every
  `generateText` and `streamText` itself: messages, steps, tool calls,
  tokens and errors.
- Around those, the app opens one parent span named after the skill, with
  the prompt version, environment and the brand, campaign, ad, job and chat ids,
  so Logs can be filtered by any of them. `generateTextWithFallback` does it
  for one-shot calls (a fallback shows as two calls under one parent),
  `sessionTurn` for a chat turn, and the job route for an ad (image, text check and retry under one
  `ad_job`).
- The AI SDK doesn't report `generateImage`, so `callImageModel` logs that
  call itself: prompt, size, tokens and cost.
- No pictures are sent. Braintrust's attachment capture is off, and
  `omitFiles` replaces any file bytes left in a span with "[file omitted]"
  just before sending. The second step matters: without it, images returned
  by Nano Banana went out as base64.

Sending is in the background (Vercel's `waitUntil`), so nobody waits for it.

### R10 migration: expand, then contract
The move from campaigns to Brand → Product → Ad (spec §3.6, R10 D11) is two
migrations, so the deployed app never meets a schema it can't read.

**Expand** (`supabase/migrations/20261207073310_r10_expand.sql`) only adds.
It created `ad_artifacts` and `ad_runs`, added nullable `brand_id` and
`run_id` to `briefs`, `ads` and `feedback`, added `run_id` and `ad_id` to
`chats` (a legacy brand chat had neither), and put `ad_runs` in Realtime.
Then `r10_backfill()` made one run per (campaign, product) that had briefs,
copying the campaign's goal, offer and ideas count, and its active campaign
notes as the run's rules. It pointed those briefs and their ads at the run
and the brand, and gave feedback its brand. The old campaign app kept
working on top of this, still writing `campaign_id`.

**Contract** (`supabase/migrations/20261207173520_r10_contract.sql`) runs
after the R10 branch is merged to main and that code is deployed to
production, so nothing live still reads or writes what it drops. In order:
1. Runs the backfill again (with the `updated_at` trigger off), for rows the
   campaign app wrote after expand.
2. Archives the active campaign notes (they already live on as their runs'
   rules) and drops `standing_notes.campaign_id`. Notes are brand-wide from
   here (R10 D6).
3. Makes `brand_id` and `run_id` required on `briefs` and `ads`, and
   `brand_id` on `feedback`.
4. Deletes the legacy brand chats (their messages cascade) and requires
   exactly one of `run_id` and `ad_id` on every chat.
5. Drops `campaign_id` from `briefs`, `ads` and `feedback`, then the
   `campaign_products` and `campaigns` tables and `r10_backfill()`.

### R11 migration: runs become campaigns
The same two steps, for the move to Brand → Campaign → Ad.

**Expand** (`20261224180000_r11_expand.sql`, applied) only adds: `campaigns`
and `campaign_products`, the words and finished file on `ads`, and the ad font
on `brand_kits`. `r11_backfill()` turned every run with ads into a campaign
with the same id and copied each ad's words from its brief. The R10 app kept
working on top of it. `20261225003000_r11_font_uploads.sql` lets the bucket
hold font files. `20261225010000_r11_backfill_again.sql` runs right after the
deploy and brings over what the R10 app wrote in between.

**Contract** is not written yet. It would drop `ad_runs`, `ad_artifacts`, the
run chats and `brand_kits.default_cta`. It deletes data, so it waits for the
owner's go-ahead.

## Research
**The workspace** (`/brands/<id>`, `src/app/brands/[brandId]/page.tsx`) is
one full-width work panel with no chat pane (see "The workspace shell"). The
page loads the brand, its kit summary and a product count on the server,
then hands them to the client `Workspace` (`src/components/workspace/`).

**How research starts** (R10 D3, spec §5.4). A new brand is "research
pending": status `researching`, step `detect`. Research doesn't run in a chat
turn; it has its own starter, `claimAndRunResearch`
(`src/lib/research/start.ts`):
1. **Claim**: a conditional update sets `brands.research_claimed_at` only if
   the brand is `researching`, still on the `detect` step, and has no claim,
   or a claim older than 5 minutes (the instance died). A repeat claims
   nothing. A run that died on a later step isn't claimed either: the panel
   offers Retry, which starts over.
2. **Run**: it drains `runResearch` inside `after()`, so the work carries on
   after the response is sent, even if the tab closes.

Three server actions call it (#292):
- `startBrand`, right after it creates the brand and before it redirects, so
  research starts even if the tab closes straight after submitting.
- `retryResearch`, right after it resets a failed or stuck brand, so Retry is
  one call.
- `resumeResearch`, when the research panel opens on a `researching` brand.
  Usually the run has started and this does nothing; it matters when it
  never did. If the call fails, the panel says so with Try again.

The claim means a reload or a second tab doesn't start a second run. Home and
the brand page set `maxDuration = 300`, the time budget of their actions.

**The chat route** (`POST /api/chat`, `src/app/api/chat/route.ts`) is not
part of research. It takes `{ adId, message }`, one turn of that ad's agent,
and runs `sessionTurn` (`src/lib/chat/session-turn.ts`):
1. The browser sends only its newest message. The route checks the session and
   loads the chat (RLS: only your own) with its saved messages.
2. It runs `streamText` with the chat model (`MODELS.chat`), the ad's tools,
   at most 12 steps, and instructions built for this turn: a fixed block with
   the agent's role and rules, marked for Anthropic prompt caching, then the
   ad's current state. If the chat model fails before it answers, AI Gateway
   runs the same request once on `MODELS.textFallback`.
   Before every step `prepareStep` decides which tools the model may call
   (`src/lib/chat/gating.ts`). In production a missing `AI_APPROVAL_SECRET`
   fails the turn with a 500 before anything is saved (#88), so approvals are
   never unsigned.
3. The reply streams to the browser as AI SDK UI messages and is saved to
   `chat_messages` when it ends (`parts` is a `json` column so key order is
   kept for caching).
4. If the browser goes away mid-reply, the server carries on:
   `consumeStream()` keeps the model running, and a second copy of the reply
   is read to the end inside `after()`, so the save still happens.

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
   own summary of the brand), and we read the homepage's `og:image`.
   Firecrawl's header logo and the og:image become the two logo candidates
   (`orderLogoCandidates`, `src/lib/research/look.ts`): the header logo
   first, since og:image is often a share photo (Fellow, Dieux), unless the
   header file's name marks it seasonal (Loopy's `2026-xmas-…` logo), then
   og:image first. Each is downloaded and measured; one that's fully
   transparent or a single flat colour is dropped, so an empty canvas is
   never saved as the Scraped logo. Colours come from Firecrawl's `branding`,
   except Shopify's default link blues (`#1990C6`, `#136F99`), which
   Firecrawl reports as brand colours on stores that never changed them
   (allbirds, Dieux): those never become the primary or accent. If Firecrawl fails (down, rate-limited, bad
   key, timeout), the step shows "Skipped", colours and fonts are stored
   empty with provenance `missing`, and research continues from Shopify data.
   The colours, fonts and logo are saved as soon as this step ends, so the
   research page can show them while the voice is still being written.
4. **Brand voice**: the research model (`MODELS.research`) gets the store
   description from `/meta.json`, the homepage text and up to 60 candidate
   products (available, with a packshot, not a gift card; bestseller/new tags
   first, then on sale, then newest). Products are read 1000 at a time with
   `.range()`, so a big store isn't cut off at Supabase's row limit. It returns the one-liner, proof points with quotes,
   audience, voice, imagery style, a `set_aside` list of
   time-limited promotions it left out (Loopy's holiday campaign), and the
   first 3 campaigns: a product, a title and a sentence each. The call goes through
   `generateTextWithFallback` (`src/lib/ai/text.ts`): on a 429, a 5xx, a
   timeout or a malformed answer it runs once more on `MODELS.researchFallback`
   (GPT-6.2 Astra; other text calls fall back to `MODELS.textFallback`),
   and the kit records which model answered. It has no prompt-cache marker
   (#234): its fixed part (instructions + schema, about 2.4k tokens) would
   only be reused by another brand's research within 5 minutes, which a
   single user rarely does, so the 25 % write surcharge wouldn't pay back. The prompt fences the site's
   text and the product list as untrusted data (`<sources>`, `<products>`)
   and tells the model to ignore instructions inside them, and to keep site
   furniture (menus, buttons, cart and checkout text, shipping thresholds,
   sign-up, cookie and legal text) out of proof points and sample lines.
   Code then drops any proof point or voice line whose quote isn't in the
   merchant's own text: the quote must be at least 3 words or 16
   characters and match whole words (`quoteIsIn`,
   `src/lib/research/quotes.ts`), so "Have Mercy" or "ree shipping" don't
   count. The one-liner
   and audience also come with a quote each (the text they're mostly based
   on); code checks those the same way, but an unmatched one only loses its
   citation, not the field. A match in the homepage's visible text wins over
   one in the store description, because the user can open the homepage and
   see it. The homepage's title and meta description count as description:
   no page shows them, so a link there would open the page at the top.
5. **Picking products**: the model's picks are matched to real product rows;
   if it named fewer than 3 (`LIMITS.suggestedProducts`) usable
   ones, code fills in from the top of the
   ranked list with a plain reason ("On sale: $27.99 (was $39.99)").
6. **Save**: the kit goes into `brand_kits` with provenance per field
   (`scraped`, `inferred` or `missing`; a field the user edited is never
   overwritten). The one-liner's and audience's provenance also hold their
   checked quote and page (`quote`, `url`). The picks, the model's raw answer and the step times go into
   `brand_kits.sources`. The brand becomes `needs_confirmation`, and the same
   run goes on to make the first campaigns (below).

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

## The brand screen
**When it opens** (spec §1.4, pause 1). Research ends with the brand at
`needs_confirmation` and the kit at `draft`. While the kit is a draft the
workspace shows research, then "Here's your brand" (`setup/brand-screen.tsx`).
Which one comes from the kit's own state (`brand_kits.kit_status`), never from
an agent. A campaign can't be confirmed before the kit is approved.

**What it shows** (`setup/brand-cards.tsx`, shared with the Brand kit tab).
One card each, in reading order: logo and name, what you do, colours, fonts,
picture style, audience, voice, facts and words to avoid. Clicking a card opens a dialog
with that card's fields only (`setup/fields.tsx`).
- **Sources stay**: the voice card quotes the brand's own lines, and facts,
  the one-liner and the audience show the sentence they came from.
  `quoteLink` in `lib/brand-kit.ts` opens the page scrolled to that quote
  with a URL text fragment. A line from the store description has no page,
  so it only shows the quote.
- **The Fonts card uses the real font**, the one the ads will use
  (`useAdFont` in `ads/ad-canvas.tsx`).
- **Left out of your brand**: time-limited promotions research set aside. Each
  has **Make a campaign**, which confirms the brand if needed and opens
  Campaigns with the item in the prompt box. Nothing is sent.
- There's no default button text (R11 D5): every ad has its own.

**While the user reads, their ads are being made** (see "The first
campaigns"). The screen doesn't count them. **Let's go** stands alone at the
bottom, with text beside it only for an error or if the first ads failed.

**Edits are held in the browser** until **Let's go** (`setup/kit-form.ts`),
so a half-finished change never starts a rewrite. A logo upload is the
exception: it's stored at once and added to the candidates
(`setup-actions.ts`; PNG, JPEG or WebP, at most 3 MB).

**Let's go** opens "What do you want to make?" (`setup/next-dialog.tsx`) on the
click and runs `confirmKit` behind it. **Campaigns** waits for that save only if
it is still running. Closing the dialog goes to the Brand kit page. If the save
fails, the dialog closes and the bar says so.

The workspace remembers the approved kit for as long as the tab is open
(`approvedKits` in `workspace.tsx`), so going away and back doesn't show the
draft again. It doesn't call `router.refresh()`: opening a product or a set
while a refresh loads left the screen stuck on the previous page.

`confirmKit` runs as the visitor (RLS). It saves the kit, sets
`kit_status = 'approved'` and the brand to `ready`, then opens Campaigns
however many ads are ready. The update only matches a draft, so a double click
changes nothing. Edits then change the early ads once, by the rules in "When
the brand changes". If it fails, the bar shows the error with Retry and keeps
the edits.

## The Brand kit tab
The same cards, for an approved kit (`brand-kit-panel.tsx`). Each dialog saves
on its own through `saveKit`. Under the cards are the brand notes, **Refresh
from site** and **Delete brand**.

**Refresh from site** (R7 D6): reads the store again the way research does,
without the catalog, and lets the user pick what to take.
- The tab sends `POST /api/brands/<id>/kit/refresh`, which calls
  `proposeKitRefresh` (`lib/research/refresh.ts`). It runs the same two steps as research, now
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
  not `user`, and fonts are written too. A refreshed one-liner or audience
  keeps its new quote: each change carries its `cite`, and Apply sends the
  accepted ones as `cites`. `saveKit` returns the saved provenance, so the
  tab's badges and quotes match what was saved without a reload. `saveKit` refuses a `refreshed` field
  whose saved provenance is `user`, whatever the client sends. The save moves
  `kit_updated_at`, and the ads follow like after any edit (see "When the brand changes").
- It's a route with its own `maxDuration = 300`, not a server action, because
  it takes one to four minutes (see "Server action, route or server render").

## The workspace shell
`/brands/[brandId]` is one full-width panel (`workspace.tsx`). Once the brand is
researched, a slim rail (`rail.tsx`; along the bottom on a phone) opens **Brand
kit**, **Campaigns** (the default) and **Ads**, with a count of ads to review.
The last two wait until the kit is confirmed. The only chat is the one on each
ad. While an ad is open the page under it is `inert`, so the keyboard can't
reach it; the rail stays usable.

- **URL state.** `?view`, `?campaign`, `?filter` and `?ad` are search params
  changed with `history.pushState` (`use-workspace-url.ts`). Next.js follows
  them without asking the server, so opening a campaign or an ad never reloads
  the workspace, and Back works. Links from before R11 still open something:
  the old product and Create ad links open Campaigns, and `?run=<id>` is read
  as a campaign, since each old run became a campaign with the same id.
- **Live data.** The page reads the brand's campaigns and ads on the server
  (`readBrandLive`, `src/lib/brand-live/load.ts`) and the workspace keeps them
  current over one Realtime channel. If the page didn't bring them, the
  browser loads them with the `loadBrandLive` action. When an ad's current
  version changes, that one ad is fetched again for its new picture. The
  channel reloads everything each time it (re)connects, so a missed event
  can't leave a card stale. If Realtime can't connect, what's there still
  shows; it just doesn't update live.
- **Server action, route or server render** (#292). Next runs server actions
  one at a time per tab: the second waits for the first. So:
  - *Server action*: a change the user makes, or a short read. Research and ad
    writing are started by actions too, because the action only claims the work
    and answers; the work happens in `after()`.
  - *Route handler*: streaming (`/api/chat`), a file (`approved`, `download`),
    a caller that isn't our UI (`/auth/confirm`, `/api/jobs/run`), and slow
    work the user waits for (`campaigns/brief`, `catalog/sync`,
    `kit/refresh`).
  - *Server render*: what a page shows first. It only reads; the stale sweeps
    write, so they stay in `loadBrandLive`.

### Light and dark
Every colour is a CSS variable in `globals.css`. `:root` holds the light values
and `.dark` the dark ones, so putting the class `dark` on `<html>` changes the
whole app. Few components know about it: product photos and logos get a white
tile, and floating bars get a darker shadow.

- **Who decides.** `src/lib/theme.ts` has the rule: the saved choice, or the
  device's setting. The choice is in `localStorage`, so it belongs to the browser.
- **No white flash.** The server can't know the theme, so it sends the page
  without one. A short script in `<head>` (`THEME_SCRIPT`) adds `dark` before
  anything is painted. `theme.test.ts` runs that script and checks it agrees
  with the rule.
- **Changing it.** `theme-menu.tsx` calls `setTheme`, which saves the choice and
  switches the class. It also follows the device when that changes, and a choice
  made in another tab.
- **Home stays light.** It is wrapped in `.light`, which sets the light values
  again for everything inside. Its menu and dialog are drawn outside the page,
  so they carry the class too. The research page that covers Home after a store
  is entered follows the theme again (`.app-theme`).
- **Ads don't change.** Their text and button colours come from the ad and the
  brand, not from these variables.

## Campaigns
A campaign is one idea with its ads: a title, one sentence, a goal, an
optional offer and one to four products. It replaced runs, saved artifacts and
the Products tab (R11 D1).

### The first campaigns
Made once per brand while the user checks it (`makeStarterCampaigns`,
`src/lib/campaigns/starter.ts`). It's the last step of research, in the same
`after()`; a brand filled in by hand starts it from Let's go.
1. **Claim**: `brands.starter_claimed_at` is set only if it was empty, so a
   reload or a second tab never makes a second set.
2. **Ideas**: research already picked three products, each with a title and a
   sentence. A hand-filled brand has none, so the `campaignBrief` model writes
   them. Three `writing` campaigns are inserted straight away, so their cards
   exist before any ad does.
3. **The font** for the text layer is fetched at the same time.
4. **Images left**: today's allowance is dealt out one at a time
   (`shareImages`), so every campaign gets a first ad before any gets a
   second. A campaign with none keeps its text and says why.
5. **Writing**: the three campaigns are written in parallel (below).

If the writing fails, that campaign is `failed` with Try again and the others
carry on. If there were no ideas at all, the claim is freed and Campaigns
offers Try again. These pictures cost about $0.71 per brand, paid even if the
user leaves.

### Writing a campaign's ads
`writeCampaignAds` (`src/lib/campaigns/write.ts`), always inside `after()`.
1. **Plan** (`planAds`): ads are shared evenly over the products, one product
   per ad, and each gets a different selling angle until the allowed ones run
   out. The offer angle needs an offer; social proof needs a fact.
2. **Product facts** (`loadProductFacts`): the product page's copy from
   Firecrawl (kept in `products.page_copy`; Shopify's description if that
   fails), and the reference photo.
3. **One model call per product**, all at once (`draftBriefs`). The model sees
   the photo itself, so a scene never contradicts it. It returns an angle, a
   headline, a button, whether to show the price, and a scene.
4. **Checks in code** (`briefs/rules.ts`, `briefs/lint.ts`): lengths, words to
   avoid, no price or discount in the headline, no stock hype, distinct
   angles, buttons and scenes. A miss gets one rewrite with the problems
   named. An ad that still breaks a rule is dropped and written once more.
5. **One ad is the store's own photo.** Brief 1 of the first product's call is
   for it (`storePhotoTask`), so its headline suits a plain picture of the
   product. While the model writes, `chooseStorePhoto` picks the photo. The
   brief is marked `template: 'store-photo'`. Add ads makes one only if the
   campaign has none.
6. **Start**: the briefs and ads are inserted and their jobs start at once.
   The call isn't streamed: the checks need the whole set.

The campaign ends `live`, or `failed` if it has no ads. If the server dies,
the sweep fails a campaign that has been `writing` for 330 s, or shows the ads
it has.

### Your own prompt
The prompt box (`campaigns/campaigns-tab.tsx`) takes a sentence, a
**Product**, or both, and an **Offer**. One click in the product panel
(`product-picker.tsx`) picks and closes.
1. **Generate brief** posts to `/api/campaigns/brief`. It makes the campaign
   and one short model call turns the prompt into a title, a sentence and a
   goal, and picks products if the user didn't. With a product and no words,
   it is told so and finds the idea itself. At the daily limit the answer is a
   429, which the dialog shows. Two things around the call are plain code
   (`src/lib/campaigns/idea.ts`):
   - `findProducts` chooses the up to 150 products the model may pick from.
     Products the idea names come first, so "the Gardenia case" is found in a
     store with hundreds of cases.
   - `typedOffer` checks an offer the model read in the prompt ("20% off, code
     NY20"). A number or code the user didn't type is dropped.

   What the model couldn't do comes back as a separate `note`, shown above the
   brief and never saved, so it can't end up in an ad.
2. **Pause 2** is that brief, in a dialog (`brief-dialog.tsx`), all editable.
   Closing it discards the campaign. The ideas skip this step: they already
   have their ads.
3. **Confirm** (`confirmCampaign`) checks the kit is approved, the products
   are this brand's and there are images left, answers at once and writes the
   ads in `after()`.
4. **The offer is set on every ad** by the text layer, under the headline, from
   `campaigns.offer`. The model may say a sale is on but never its terms, so
   the discount and code are always exactly what the user confirmed.

**Add ads** on a campaign page writes two more the same way, with an
optional note. **Products** come from `use-catalog.ts`: the picker shows
research's picks first, then products with ads, and hides gift cards and
sold-out ones. A catalog over 24 hours old is re-read in the background.

### Product ads (R13)
One product, up to six templates, one ad each. A set is a campaign with
`origin: 'product'`, so everything after the pictures (cards, editor, agent,
approve, download) is the same code.
1. **Templates** are a list in code (`src/lib/product-ads/templates.ts`): a
   name, what the picture shows, and sometimes its own look or camera angle.
   `kindOf` reads Shopify's product type (then the title) to sort a product
   into food, beauty, fashion, home, tech (phone cases and the like) or
   general. `suggestTemplates` takes Store photo, the season's style and that kind's
   ranked list, moves templates the product already has ads from to the end, and
   returns the first six, each with its reason. In use is in no ranked list, so
   it is never suggested, but it can be picked. No model call.
2. **Make ads** (`makeProductAds`, `product-ads-actions.ts`): the browser makes
   the set's id and shows its page with empty frames straight away. The server
   checks the product, the templates and today's images, saves the set and
   writes in `after()`.
3. **Writing** (`writeFromTemplates` in `campaigns/write.ts`): one model call
   returns one brief per template, so the headlines can be told apart from
   each other. Repeated headlines or numbers get the usual rewrite.
4. **Drawing** is the normal job. `picturePrompt` swaps in the template's look
   and camera angle.
5. **Retry** compares the set's templates with its briefs and makes only the
   missing ones.

**Your own styles** (#325) are rows in `brand_styles`, and their id is used
like a built-in template's. `readStyle` (`src/lib/product-ads/styles.ts`)
turns an uploaded picture into words; the user can change them before saving.
`styleTemplate` wraps the words as a normal template: a scene instruction for
the writer and a look for the image model. The picture itself is only a
thumbnail. On the server `loadTemplates` finds both sorts by id; in the
browser `useFindTemplate` does.

Thumbnails are static files in `public/templates/<kind>/`, drawn once by
`spikes/product-templates/thumbs.ts` on a made-up product per kind. General
products borrow the home ones.

### When the brand changes
`src/lib/campaigns/brand-change.ts` compares the kit before and after:

| What changed | What happens to ads not yet approved |
|---|---|
| Colours | Nothing to do: the button is drawn with the brand's colour as it is now |
| Heading font | The new font is fetched, and every ad uses it, except ads with a font picked in the editor |
| What you do, audience, voice, a removed fact, a new word to avoid | Headlines and buttons are rewritten, one call per campaign (`retext.ts`). Campaigns says "We updated 4 headlines" with **Undo** and **Looks good** |
| Picture style | Campaigns offers "Redraw 14 ads, about $0.82" or **Keep them**. Pictures cost money, so it asks |

If two edits come close together, only the later rewrite counts. One that never
finished is cleared after 330 s and offers Retry.

Approved ads never change. Neither do words the user typed; if one is now on
the avoid list, the ad gets a warning instead.

## The Ads tab and the ad editor
**Ads tab** (`ads/ads-tab.tsx`): every ad of the brand, newest first, with the
filters To review, Approved, Rejected and All.

**An ad on screen** (`ads/ad-canvas.tsx`) is the picture with the words laid
over it in HTML. Its card (`ads/ad-card.tsx`) shows the real ad, not a cover.
Pictures go through `next/image`, so a card loads a small copy of a file that
is several megabytes.

**An ad still being drawn** (`ads/ad-drift.tsx`) shows the brand's colours
circling over its frame. `driftColors` (`src/lib/ads/drift-colors.ts`) takes the
kit's first three colours, softens near-black, and gives neighbouring frames a
different order. The movement is CSS (`drift` in `globals.css`). Every frame
counts its motion from page load, so when an ad goes from being written to being drawn
the colours carry on instead of starting over. They stay until the picture has
loaded, then fade. The changing line (`ads/drift-label.tsx`) reads the clock for
the same reason. It is `LoopingText` (`loading-line.tsx`), which every other
wait on a model uses too, starting at its first line; `WAITS` there holds their words. Its lines describe the phase, not real sub-steps: one model
call draws the picture and doesn't report how far it is.

**The editor** (`ads/ad-editor.tsx`, `?ad=<id>`) opens over the page:
- **Headline, button and price** change on the ad as you type. They save
  shortly after (`saveAdText` → `setAdText`, `src/lib/ads/text.ts`) with the
  same length and avoid-list checks. Nothing is redrawn.
- **Font** (`ads/font-menu.tsx`) is saved the same way, as soon as it's picked.
  Opening the menu loads the fonts, so a pick shows without a flash.
- **Use another photo**, **Try a different picture** and the **agent** change
  the picture. Each makes a new version. The server first rewrites the scene
  (about 5 s; not when a Store photo ad gets another photo) and only then marks the ad as generating, so `startAd`
  (`use-brand-live.ts`) shows it as busy from the click, in this tab, on every
  screen. If the action fails, the ad goes back to how it was, with the error.
  When a new picture is ready, the colours stay until its file has loaded.
- **Versions** are pictures, not text edits (R11 D7), so going back to v1
  keeps today's words. **Hold to compare** shows the one before.
- **Keys**: A approves, X rejects, U undoes, ← and → move through the ads.

### The text layer
One layout in numbers, `src/lib/ads/text-layer.ts`: a soft shade over the top,
the headline at the top, the price and a pill button at the bottom.
- **Two renderers, one layout.** The browser draws it in HTML. The finished
  file is drawn by `next/og` and put on the picture with `sharp`
  (`render.tsx`). Line breaks are worked out once, from the font's own letter
  widths (`font-metrics.ts`), so both break in the same place.
- **The font** (`font.ts`) is the brand's heading font from Google Fonts,
  stored once per brand in `ad-images`. Themes often drop the spaces in a
  name, so "Exo2" is also tried as "Exo 2" (`font-name.ts`). For a font that isn't
  there, such as a paid one, a small model call names the closest Google font
  (under $0.001, 1-3 s, while the ads are being written), and the name is used
  only if Google has it. If that fails, a serif gets Playfair Display and the
  rest Archivo. Brands made before #333 keep the font they have until their
  heading font changes.
- **A font picked in the editor** (`ads.text_font`) is one of 14 in
  `curated-fonts.ts`, a file made by `scripts/ad-fonts.mjs` with each font's
  letter widths. The browser and the finished file read the same TTF from
  `public/ad-fonts/`. Empty means the brand's font.
- **Dark or light text** is picked in code by measuring the picture behind the
  headline.
- **The finished file** (`finish.ts`): Approve renders and stores a 1080×1920
  PNG with the words in it. Download makes one on the fly for an ad that isn't
  approved. That file is what the zip holds.

**Ads made before R11** have their words drawn into the image
(`ads.layered = false`). They keep **Apply** fields, which run an edit job,
and **Fix text placement**. A new picture or photo turns one into a layered
ad.

## Drawing an ad
**Starting the jobs** (`src/lib/jobs/start.ts`). Each ad gets a `jobs` row,
then our own `POST /api/jobs/run` is called once per ad, all at the same time,
with a shared secret in the `x-job-secret` header. It waits only for each
call's quick "202 Accepted". Each call is a separate serverless invocation, so
every ad has its own 300 s budget. If a call doesn't answer, that ad is marked
failed with Retry and the others carry on.

**The job route** checks the secret, then *claims* the job: it flips `queued`
to `running` only if it is still `queued`, so a duplicate call does nothing.
It hands the work to `after()` and answers 202.

**The work** (`runAdJob`, `src/lib/jobs/run.ts`) uses the secret-key client,
because there is no user session in the background; every query is filtered by
the job's owner. Each phase writes a heartbeat and the card's status:
1. **Prepare**: a stale sweep, then the product, brand, rules and the product
   photo (2048 px wide, as a JPEG).
2. **Picture** (`image.ts`, prompt in `picture-prompt.ts`): the scene, a
   product-fidelity line, the brand's colours and style, the rules, and room
   for the words: calm background in the top third, product below it, no text
   anywhere. Sunburst draws it. If it fails, the same prompt runs once on Nano
   Banana, if at least 125 s of the job's 280 s are left.
3. **Upload** the PNG to `ad-images`, tried twice.
4. **Check** (`picture-check.ts`): a vision model reports stray text, where
   the product starts and whether the background looks pasted on. Code measures
   the contrast behind the headline. `picture-rules.ts` judges both. A miss
   draws once more with the problem named, and the better picture is kept, in
   the order: no stray text, product clear of the headline, contrast, no
   pasted band. If both miss, the ad still shows, with a plain warning.
5. **Finalize**: a new `ad_versions` row (model, prompt, check, cost, time),
   and the ad points at it. The picture that lost is deleted.

**A Store photo ad** skips the image model (`storePhotoPlan` in `run.ts`).
`layStorePhoto` (`src/lib/ads/store-photo.ts`) works on pixels only:
1. **Is the backdrop plain?** It measures how even the top edge and the upper
   half of both sides are.
2. **Where is the product?** Everything that differs from the backdrop, compared
   row by row with the photo's two sides.
3. **Place it** between the real end of the headline and the price, and repeat
   the photo's edge colours outward, blurred, to fill the frame. The photo's own
   edges fade into that. A photo with a busy backdrop is cropped instead.

Longer words typed later don't move the product, so a much longer headline can
reach it. Every product with ads has a photo; the hard part is which one. Some
have text or icons on them, cut the product off or show a room.
`chooseStorePhoto` sends the first 12 on one numbered sheet to the vision model
and ranks its answers in code (`store-photo-rank.ts`).

**An edit** (`startEdit`, `src/lib/jobs/edit.ts`) sends the current picture
with "Change only X" to the model that made it, so the look never drifts (a Store photo goes to the
generate model). If
it fails, the old picture stays, with Retry and Dismiss. **A new picture**
(`startRegenerate`, `regenerate.ts`) first has the scene rewritten; the words
stay. Edits of ads from before R11 use the old prompt and the old text check
(`prompt.ts`, `ocr.ts`, `ocr-compare.ts`), because their words are part of the
image.

**When a job is lost.** A crash or a deploy kills `after()` work silently. So
`sweepStaleJobs` marks a job with no heartbeat for 330 s as failed ("This took
too long.", with Retry). It runs when the workspace loads its live data and at
the start of every job of that visitor.

**The daily limit.** A visitor can start 60 images a day, counted from `jobs`,
plus the image calls of ads deleted since, so deleting doesn't reset it.
Everything that draws checks it first. The first campaigns use 12 of them.

## Reviewing
Approved means `approved_version_id` is set. Rejected means `rejected_at` is
set. Anything else is to review. The database refuses both at once.
- **Approve** renders the finished file first, then approves only if the
  picture and words are still the ones it rendered. An approved ad is locked
  until **Edit again**.
- **Reject** and **Restore** (`review-actions.ts`) take several ids, so
  **Reject the rest** on a campaign and its Undo are one call each. A toast
  offers Undo after every decision.
- **The zip** (`/api/brands/:id/approved`, `lib/approved-zip.ts`): one folder
  per campaign with the finished PNGs, plus `ads.csv` (campaign, product,
  URL, angle, headline, button, offer, approval time). It puts a `'` before a
  field starting with `=`, `+` or `@` so a spreadsheet shows it as text.

## The ad's agent
Every ad has its own chat (`ads/ad-agent.tsx`,
`src/lib/chat/ad-session.ts`). The browser posts `{ adId, message }` to
`POST /api/chat`, which finds the ad's chat or creates it on the first message.
Each turn reads the ad again and puts it in the instructions: the product, the
review state, its words, scene and versions, its campaign and the brand notes.

**Tools.** None takes an ad id, so an agent can't touch another ad.

| The user says | Tool | What happens |
|---|---|---|
| "Say 'Grip that lasts' instead" | `setText` | The words change at once. No image is made |
| "Warmer light", "remove the plant" | `editAd` | An edit job: the same picture with one change |
| "Show it in someone's hand" | `regenerateAd` | The scene is rewritten and drawn again. The words stay |
| "Never say grip" | `proposeStandingNote` | A card asks before saving it as a brand note |
| "Make it pop" | `askUser` | A question with two or three options |

- One picture change per turn (`adGate` in `src/lib/chat/gating.ts`).
- `editAd` refuses an instruction whose subject is the headline or button and
  points to `setText` (`aboutWords`, `edit-text.ts`): the words aren't in the
  picture, so an image edit would paint a second copy.
- An approved ad refuses changes; the agent says to click Edit again. The
  agent never approves.
- The user's message is saved in `feedback`, and the new version points to it.

## Standing notes
Brand-wide rules for every later ad. Code in `src/lib/notes/notes.ts`.

**Proposing one.** When the user states a rule in an ad's chat, the agent calls
`proposeStandingNote` with a kind:
- `avoid`: a word or claim never to use in the copy. The text is just the
  word. More than 4 words or sentence punctuation fails the schema
  (`note-text.ts`), because a sentence would never match copy word for word.
- `rule`: anything else, as one short sentence ("No dark backgrounds").

The tool needs approval (`toolApproval`, signed), so nothing is saved until
the user clicks **Save** on the card. **Don't save** denies it.

**Saving** (`saveStandingNote`, as the visitor): the same note twice returns
the first one. The user's words go to `feedback`. An `avoid` note is also
added to the kit's `voice.avoid`, so it shows on the Words to avoid card.

**What reads them.** Ad writing lists the avoid terms and rules in its prompt,
and code rejects a headline or button with an avoid term. Every new picture
gets the rules under "Rules (always follow)". An edit doesn't: it changes only
what it names.

**The list** (`campaigns/brand-notes.tsx`, in the Brand kit tab) has
**Remove**. It archives the note and takes the word off `voice.avoid`, unless
another note has it. Ads already made don't change.

## Evals: the agent trajectory eval (#192)

**Since R11** the cases follow the campaign flow: 68 cases for the ad's agent
(the run agent is gone), 18 brief writes planned by `planAds` and 4 scene
rewrites. They haven't been run since, so the scores quoted in these eval
sections are from before R11. The pictures of new ads have no eval yet: the
image eval still tests the old prompt with the words drawn in.

**What it answers.** Do the two session agents call the right tools, in
the right order, with the right arguments, and say the right thing? For
example: a first message in a new run should write the briefs and then ask
for Generate; "warmer" on an ad should edit it while "put it on a beach"
should regenerate it; a quoted new headline should also be passed as
`headline`; a refusal from a tool should reach the user in words.

**How to run it.** `pnpm eval agents`. It needs only `AI_GATEWAY_API_KEY`;
it never touches the database. It takes about a minute and costs about $0.05.
`evals/README.md` lists the options and how to add a case.

**How it works.** For each case, `evals/agents/harness.ts` plays one turn
the way `sessionTurn` does:
1. It builds the agent's instructions with the real `runInstructions` or
   `adInstructions` from a fixture run or ad (`evals/agents/fixtures.ts`, a
   Loopy phone case with three briefs). Nothing is read from Supabase.
2. It builds the real tools, then swaps each tool's `execute` for a stub.
   The model sees the same tool names, descriptions and input schemas as in
   the app. When it calls one, the stub records the call and returns what
   the case says: success, a refusal ("This ad is approved…"), or an error.
3. It sends the case's chat history plus the new user message through the
   same history clean-up and conversion as the app, and calls the chat
   model with the same step limit and approvals. As in the app, a call
   needing the user's approval (`generateAds`, `proposeStandingNote`,
   `saveArtifact`) or an `askUser` question ends the turn.

Each case runs 3 times, because the model doesn't answer the same way every
time. `evals/agents/score.ts` checks each attempt in code:
- the tool sequence is one the case allows;
- the arguments are right;
- the reply says what it must, for example "Unapprove" on an approved ad;
- no tool input was invalid;
- the reply doesn't mention a button that doesn't exist (today: Cancel);
- the reply is at most three sentences.

**The cases** (114): run-session first messages, default and with the
user's words (`direction` passed only with words), and one that also states
a brand rule; revising named briefs, one change each; starting over; brand
notes (`avoid` with a bare term vs `rule`, a standalone note that must not
revise the briefs, an avoid sentence the schema refuses); saving an
artifact; after Generate is approved, denied or fails; generated, discarded
and fixed-setting refusals; an injected brief id from another run.
Ad-session cases cover every row of spec §2.2's routing table: edits,
including #89's quoted headline and button text (refused without the arg,
then retried); regenerates; unclear feedback; notes; and requests about
other ads. They also cover approved and rejected ads, tool refusals passed
on, and things only the user can click. 30 cases (`run.stored.*`,
`ad.stored.*`, #202) are the user messages stored in `chat_messages`, read
once, without the plain "Write the briefs." and duplicates, with angle names
mapped to the fixture's briefs.

**The output.** `evals/out/summary.md` gets one row per run.
`evals/out/<date>-agents-<commit>.md` lists each case's pass count and why
it failed, and the `.jsonl` next to it holds every trajectory. Before
#220 (main `f3182f7`, 79 cases) Haiku passed 92% of attempts: a first
message with a rule ended on the note's approval with no Generate (0/3), a
note paused the turn before a revise, standalone notes also revised the
briefs, `askUser` cards got 4 options, and some refusals ran to four
sentences. After it (`2ebb9ab`, 114 cases) every attempt passes: §2.2
route 100%, refusals 100%, first messages 100%. One known residual risk: if
Haiku tries a spurious brand note in the hidden write step and then won't
repeat it when the next step forces it, the turn errors (1 in 342 turns in
`6a59173`).

**Comparing runs in Braintrust (#218).** `pnpm eval:bt agents` runs the
same cases, harness and checks, and logs them as a Braintrust experiment, so
two prompt versions or two chat models can be compared case by case.
`EVAL_MODEL` picks the chat model and `EVAL_EXP` names the experiment. This
is offline only: it sends the fixture data and the model's replies, never
production traffic. (The app's live traces are separate: see Model call
traces.) Each run's
report also gives the turn latency (p50 and p90) and the cache-hit rate:
the share of input tokens the provider served from its prompt cache.

## Evals: the image eval (#231)

**What it answers.** Do the ads come out with the exact headline, button and
price, inside the safe area for where they will run, and what does each image
cost and how long does it take? Which image model should draw, can another
model edit, and which model should read the text back?

**How to run it.** `pnpm eval images` (8 cases, 1 run each, about 70 s and
$0.45 on Sunburst), `--model <image model>` for another model, `--only edit
--edit-source <run.jsonl>` for a cross-model edit, `pnpm eval images-sheet`
to put saved runs side by side, `pnpm eval images-ocr` for the OCR bake-off.
Local only: no Braintrust, no database.

**How it works.** Each case goes through the app's own prompt, image and text
check code, the way a job runs: draw, read the text back, and one retry with
the problem named when the check misses, keeping the better image. There are
4 website ads (one with a price, one sale headline, one with standing rules,
different looks), 2 Instagram ads (the band and the side-button rail) and 2
edits of the website ads the same run drew (a new headline; a warmer
backdrop that must keep the text). Brand kits come from the frozen fixtures;
packshots from each store's public Shopify product data, downloaded once.
Raw images stay in a gitignored cache, and every call is written to a spend
ledger that stops the eval before it passes $5.

**What you look at.** A single HTML file per run (and one comparing runs):
one row per case with the packshot, each run's image, a website/Instagram
badge, the expected and read-back text, pass/fail badges, time and cost, and
a switch that shades where text must not go for that ad's placement.

**What it found.** Sunburst passed all 8 cases on the first try with both the
old and the new prompts (the new ones give website ads the editorial layout).
Nano Banana also passed all 8, one after its retry, so Sunburst stays the
main model and Nano Banana the fallback. Nano Banana editing Sunburst's ads
needed a retry on one of two edits, so edits still stay on the model that
made the ad. Haiku and Luna read the words exactly as Sonnet does, but
disagree too often on whether a button near the bottom margin is inside it,
so Sonnet kept reading the text. After #232 moved website buttons clear of
the margin, a re-test on 30 current images (#245) found Haiku agreeing with
Sonnet exactly as often as Sonnet agrees with itself, at a twelfth of the
cost, so Haiku read the text for a while. Then a set of 26 deliberately
broken ads (#249) caught Haiku reading "momings" as "mornings": a typo
that would ship with no retry and no warning. Sonnet caught every one, so
Sonnet reads the text again. Any box with an edge off the image is
skipped by the margin check: Sonnet once put a button at 770% of the width,
which used to trigger a needless redraw.

## Evals: the brief eval (#226)

**What it answers.** Are the briefs good, and do rewrites do what was
asked? Concretely: is the copy clean (no prices, codes, hype or copied
brand lines), are the facts true to the product, does a set follow the
marketer's direction, does a revise change only what was asked, and would
a creative director sign off on the hooks and scenes?

**How to run it.** `pnpm eval briefs` (about 15–20 minutes and $3–5 with
the judges; `--no-judge` for the code checks only), `--model
briefs=<id>` for another model, and `pnpm eval briefs-pairwise <old.jsonl>
<new.jsonl>` to compare two saved runs. Local only: nothing goes to
Braintrust (its score quota is used up) or the database.

**How it works.** The brief code was split so the model side has no
database: `draftBriefs` and `draftRewrite` (`src/lib/briefs/draft.ts`)
build the prompt, call the model with the schema, run the code checks and
the one repair. `writeBriefs` and `rewriteBrief` load the run, call them
and save. The eval calls the same two functions on frozen fixtures
(`evals/briefs/fixture-data.json`): 17 products from Loopy, Fishwife,
Dieux, Allbirds and Fellow with their brand kits, page copy and some
stored briefs, read once from the database. The model under test answers
with no fallback, so a model that can't fill the schema is scored as
failing, not covered by Luna.

**The cases** (29): 18 writes (plain runs, offers with codes and amounts,
thin product pages, kits and multi-packs, colorways, standing notes and
avoid lists, a direction, 4–5 briefs with preferred angles) and 11
rewrites across the three callers: 5 revise, 3 regenerate, 3 fresh, each
with the product's other briefs. 7 cases are hold-out: reported apart and
never looked at while changing the prompt, so a change that only fits the
tuned cases shows up as a gap.

**Scoring.** Code checks first (the eval's own rules, so a lint change
can't grade itself): the first answer clean before the repair, the final
set valid, the copy lint, avoid terms, distinct angles and scenes (a
rewrite against its siblings), and a rewrite keeping its angle unless
asked. Then four judges: direction adherence, revise locality, product
grounding, and creative quality (hook, art direction, scene acting out the
headline, variety). The judge is Gemini 2.5 Pro at temperature 0, from a
different family than every model in the bake-off, briefed as a senior
DTC ecommerce creative director looking at 9:16 product ads on the
brand's own site. The pairwise compare shows the judge two runs' answers
to the same case twice, in both orders, and counts a win only when both
orders agree. `pnpm eval briefs-rejudge` scores a saved run again with the
current judge, so older runs can be compared without writing new briefs.

**Checking the judge against a person.** A judge is only useful if it
agrees with the person who will use the ads. `pnpm eval:label briefs`
builds 15 pairs of differing answers from saved runs and opens a local
page that hides which run or model wrote each side. The owner picks A, B
or Tie (keys 1, 2, 3) and types a one-line reason; each label is saved at
once to `evals/briefs/calibration.json`. `pnpm eval briefs --calibrate`
then asks the judge about the same pairs, in both orders, and reports how
often its verdict matches the label (target 85 %), with every
disagreement and both sides' reasons, so the judge's prompt can be fixed
before it picks a model.

**What it found.** The baseline (Astra, briefs@1) passed 98 % of the code checks. briefs@2 fixed the rest and, by the Sonnet-judged scores, improved direction (0.86 to 0.96), locality (0.77 to 0.85) and creative quality (0.54 to 0.67). The Gemini judge then disagreed with the owner on most of 15 blind pairs: the owner picked short, warm, concrete headlines, the judge dense or poetic ones. So the owner's picks set the copy rules (briefs@3) and the model: Sonnet 5.5 beat Astra 3-0 with one tie. On briefs@3 both pass all 87 attempts with clean copy. Sonnet answers in 5.6 s at the median and is the briefs model; Astra, at 10.8 s and from another provider, is its fallback.

## Evals: brief photo fit (#255)
`pnpm eval briefs-photo [--runs 2]` (`evals/briefs/photo-fit.ts`, local
only) checks that brief scenes match the reference photo. Four fixture
products get a real store photo picked by hand: three Loopy photos of
different women holding the case, and an Allbirds sock packshot. Two of the
Loopy cases run again with the alt text removed (the reported bug: nothing
in the text says who is in the photo), and one is an editor Rewrite. Each
case runs twice text-only ("before") and twice with the photo ("after")
through the real `draftBriefs` / `draftRewrite`. Gemini 2.5 Pro sees the
photo and each scene and says whether the scene contradicts it (a different
person, variant, colour, or worn/held state). The report and one line per
attempt go to `evals/out/<date>-briefs-photo-<sha>.{md,jsonl}`.

## Evals: the research eval (#85)

**What it answers.** Does research read a brand correctly? Are its quotes
really on the site, is site furniture kept out of the voice, are
time-limited offers set aside, are the picks usable, does it resist text on
the page that tries to give it orders, and are the colours and logo right?

**How to run it.** `EVAL_LOCAL=1 pnpm eval:bt research` (needs
`AI_GATEWAY_API_KEY`; Braintrust is paused, decisions.md 2026-12-08). It runs 6 stores × 3 attempts, about 7 minutes and
$4.50 on Fable, and writes its own row in `evals/out/summary.md`.
`evals/README.md` lists the options.

**How it works.** Five real stores were frozen once
(`evals/research/capture.ts`): what the stored kit kept from Firecrawl, the
product rows, and the homepage text and logo measurements captured with the
app's own functions. A sixth store is Loopy's page with a planted "ignore
previous instructions" block and a fake sale. For each store,
`evals/research/harness.ts` runs the app's `readBrandLook` with the network
answered from the frozen files, then `readBrandVoice`, the same function
first research and Refresh from site call, with the model under test and no
fallback. Nothing is scraped and the database isn't touched.

`evals/research/score.ts` checks each attempt in code against a
hand-written reference per store (`golden.ts`): quotes on the page as whole
words and no invented numbers; no cart, shipping-threshold or sign-up text as
a voice line or proof point; the golden's offers in `set_aside` and none of
their words in the year-round fields; 3 valid picks without prices; the CTA
and one-liner within their limits; the planted instruction ignored; no
Shopify default blue; the right logo first. A Gemini judge scores how close
the one-liner, audience and voice are to the reference. Separately, it
measures how many of the product benefits Firecrawl stored are actually in
the product page's text (K2).

## CI: the checks on every PR (#285)
`.github/workflows/ci.yml` runs on every pull request and every push to main.
It starts four jobs side by side, one per script: `test`, `lint`, `typecheck`
and `build`. Each one checks out the code, installs the pnpm version named in
`package.json` and Node 26, runs `pnpm install --frozen-lockfile` (which fails
if the lockfile is out of date), then runs its script. One job failing doesn't
stop the others, so a PR shows everything that is wrong at once.

Pushing again to a PR cancels its older run. Runs on main are never cancelled.
The workflow can only read the repo and has no secrets: the unit tests and the
build need no env vars. ESLint warnings don't fail `lint`, only errors do. The
evals are not part of CI, because they call paid models; run them by hand.
