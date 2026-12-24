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

The whole card links to the workspace, which opens on Products (R7 D1). A
kit still at `draft` shows "Brand kit not approved yet" and **Finish setup**,
which opens the workspace on the setup screen.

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
   fails, the brand is deleted again and the form shows an error. No chat is
   made: chats belong to a run or an ad (R10 D2). Then research is claimed
   (below) and the browser goes to `/brands/<id>`.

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
Brand → Product → Ad (R10 D1). `brands` at the top, with its `brand_kits`
row, `products`, saved artifacts (`ad_artifacts`), `standing_notes` and runs
(`ad_runs`). A run is one Create ad on one product; it holds `briefs`, which
become `ads`. Every brief and ad carries both `brand_id` and `run_id`. Each
ad keeps every image it ever showed as an `ad_versions` row, plus its `jobs`
and `feedback` (which carries `brand_id`). A `chats` row belongs to exactly
one run or one ad, with its `chat_messages`. Deleting a brand deletes
everything under it. Every row carries `owner_id`,
which defaults to the signed-in user, plus `created_at` and (on rows that
change) `updated_at`, which a trigger keeps current.

**Who can see what.** Row Level Security is on for every table. A signed-in
user (anonymous users count) can read, add, change and delete only rows whose
`owner_id` is their own id. Requests with no session get nothing. The app's
server code uses the visitor's session (`src/lib/supabase/server.ts`), so the
same rules apply there. Background jobs have no session, so they use the secret
key (`admin.ts`) and only touch rows of the job's owner.

**Live updates.** `ads`, `ad_versions`, `ad_runs` and `brands` are in Supabase Realtime.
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
row: which skill made it (research, briefs, brief rewrite, OCR, image
generate or edit, run or ad agent), the version of that skill's prompt
(`src/lib/ai/prompt-versions.ts`), the model asked for and the model that
answered, tokens in and out, how many input tokens came from the prompt
cache, the Gateway's cost, how long it took, and whether it failed. Each row
carries the ids it was for (brand, run, ad, job, chat), so cost per run or
per ad is a sum. One helper writes them, `recordAiCalls` in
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
  the prompt version, environment and the brand, run, ad, job and chat ids,
  so Logs can be filtered by any of them. `generateTextWithFallback` does it
  for one-shot calls (a fallback shows as two calls under one parent),
  `sessionTurn` for a chat turn (briefs a tool writes appear under that
  tool), and the job route for an ad (image, text check and retry under one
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
part of research. It takes `{ chatId, message }` (a turn of a run's session)
or `{ adId, message }` (a turn of that ad's session) and nothing else; both
go through `sessionTurn` (`src/lib/chat/session-turn.ts`):
1. The browser sends only its newest message. The route checks the session
   and loads the chat (RLS: only your own) and its saved messages; a message
   with a known id replaces the stored one (an approval answered in the
   browser), a new one is appended.
2. It runs `streamText` with the chat model (`MODELS.chat`), the session's
   tools, at most 12 steps, and instructions built for this turn
   (`run-session.ts` or `ad-session.ts`): a fixed block with the agent's role
   and rules, marked for Anthropic prompt caching, then the run's or the ad's
   current state. If the chat model fails before it answers (an
   outage, a 429), AI Gateway runs the same request once on
   `MODELS.textFallback`: the call passes it in
   `providerOptions.gateway.models`, because a streamed turn can't simply be
   retried like the one-shot calls in `src/lib/ai/text.ts`. The server logs a
   warning naming the model that answered when it wasn't the chat model.
   Before every step, `prepareStep` decides which tools the model may call
   (status-gated tools, #193): `src/lib/chat/gating.ts` turns the run's or
   the ad's status into `activeTools`, and, when a step must be a given
   tool, a forced `toolChoice`. The first step of a new user message uses
   the state just loaded; every other step re-reads the few columns that
   matter (`src/lib/chat/gate-state.ts`), because a tool in the step before
   may have changed them. That includes step 0 of a request that answers an
   approval: the approved call (Generate, Save) runs before the first step,
   outside the gate, and may have moved the status (Generate → `generated`).
   The tools still check the status themselves when they run, as the last
   line of defence. When the gate sets a `steer` line (a brand note the
   model tried while it was hidden, below), it is added as one more system
   message. `repairToolCall` trims an `askUser` with a fourth option to
   three (#203). In production a missing `AI_APPROVAL_SECRET` fails the turn
   with a 500 before anything is saved (#88), so approvals are never
   unsigned; local dev only logs a warning.
3. The reply streams to the browser as AI SDK UI messages. When it ends, the
   reply is saved to `chat_messages` (`src/lib/chat/store.ts`; `parts` is a
   `json` column so key order is kept for caching).
4. If the browser goes away mid-reply, the server carries on:
   `consumeStream()` keeps the model running, and a second copy of the reply
   stream is read to the end inside `after()`, so the save still happens.
5. **A run never stays "writing briefs"** (`src/lib/chat/run-stale.ts`).
   Only the `writeBriefs` tool moves a run from `briefing` to `review`. So
   when a run session's turn ends, saved or errored, a run still `briefing`
   is moved to `review` (`settleBriefing`): the model replied without
   writing, or both models failed. If the instance died mid-turn there is no
   end to hook, so a stale rule covers it: `sweepStaleBriefing` moves a
   `briefing` run to `review` when the run and its newest chat message are
   both older than 330 s (a turn can't outlive the route's 300 s). It runs
   when the brand's live data loads (next to the job sweep), which is what
   every In progress list reads, and each time the run panel polls its saved
   chat. Either way the run has no briefs, so the editor shows the product
   with Retry, which writes them as a failed write would (`retryProductBriefs`).
   A run whose chat has **no message at all** is different: its first message
   never went out (it's queued in the tab that made the run, so a double
   click or a closed tab loses it). Once it's older than 60 s the same sweep
   cancels it, silently, since nothing was ever asked. The sweep reads the
   brand's `briefing` runs older than 60 s with their chats' message times in
   one query, and `sweepChoice` (`briefing-sweep.ts`, unit tested) picks
   cancel or review for each.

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
4. **Brand voice**: the research model (`MODELS.research`) gets the store
   description from `/meta.json`, the homepage text and up to 60 candidate
   products (available, with a packshot, not a gift card; bestseller/new tags
   first, then on sale, then newest). Products are read 1000 at a time with
   `.range()`, so a big store isn't cut off at Supabase's row limit. It returns the one-liner, proof points with quotes,
   audience, voice, imagery style, default CTA, a `set_aside` list of
   time-limited promotions it left out (Loopy's holiday campaign), and 3
   product picks with reasons. The call goes through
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
- **Brand**: logo candidates side by side plus Upload (each shown on a
  checkerboard and on the brand's background; the checkerboard is dark when
  that background is light and light when it is dark, so white and dark
  logos both read), name, colours (swatch
  plus hex), fonts (read-only), one-liner (max 120), audience (summary and
  segment chips), voice (3 adjectives, quoted sample lines), imagery style,
  default CTA (max 20), proof points (max 5, with a link to their source) and
  words to avoid. The one-liner and audience have a quote icon by the label
  that shows research's source quote on hover (`useKitForm.cite`, gone once
  the field is edited). Proof point links show their quote on hover too. A
  homepage quote opens the page scrolled to it: `quoteLink` in
  `lib/brand-kit.ts` adds a URL text fragment (`#:~:text=start,end`, the first
  and last four words for long quotes). A store-description quote has no
  page, so its icon only shows the quote. Each field has a badge from its provenance: Scraped,
  Inferred: check this (highlighted), Missing (empty, highlighted) or You
  (after an edit). Editing a field turns its badge to You; the words to avoid
  are always "Asked" and don't change the voice's badge.
- **Left out of your brand**: the time-limited promotions research set aside
  (two shown, the rest behind Show more). Each has **Save as artifact**,
  which saves a brand artifact (R10 D5, `createBrandArtifact`) with the item
  as its offer. Clicking it opens a small name field prefilled with a short
  title (`suggestTitle`: the text before any bracket or sentence break,
  minus filler like "are here!", cut at a word to fit 35 characters); Save
  keeps the name as edited, Cancel or Escape closes it. It then reads Saved,
  with where to find it (Brand kit → Saved artifacts). This saves at once,
  before Confirm, like the logo upload.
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

**Catalog freshness.** This screen doesn't re-read the catalog; the Products
tab does (see "The Products tab").

## The Brand kit tab
Once the kit is approved, the header has the Products, Ads and Brand kit
tabs (see "The workspace shell"); Brand kit is `?view=kit`. The header also
shows a **kit chip** (`brand-tabs.tsx`: logo, name, up to 3 swatches; on a
phone just the logo and name). It opens the Brand kit tab.

**The Brand kit tab** (`brand-kit-panel.tsx`) also lists Brand notes (see
"Standing notes") and Saved artifacts (below), and ends with Delete brand.
- **Delete brand** (#184) opens a confirm dialog whose counts come from the
  brand's live ads. Confirming calls `deleteBrand` (`brand-actions.ts`),
  which runs as the visitor, so RLS limits it to their own brand. It refuses
  while one of the brand's ads has a queued or running job (that job would
  write into a brand that is gone). Otherwise it reads every ad version's
  `image_path`, deletes the `brands` row (kit, products, runs, briefs, ads,
  versions, jobs, feedback, notes, artifacts and chats all cascade), then
  removes those images and the uploaded logo folder
  (`<owner>/brands/<brandId>/`) from Storage with the admin client, keeping
  only paths under the visitor's own folder. A Storage failure is logged,
  not shown: the brand is already gone. The browser then goes to Home.
- It loads the kit with `loadKit` (`kit-actions.ts`) and shows the same
  fields and provenance badges as the setup screen. Both use `useKitForm`
  (`setup/use-kit-form.ts`) and `kitDraftFrom`/`kitUpdate`
  (`lib/setup/kit-draft.ts`), so they badge, validate and save the kit the
  same way.
- It is read-only until **Edit**: the fields sit in a disabled `fieldset`.
- **Save brand kit** calls `saveKit`. It refuses a draft kit, marks edited
  fields `user` and sets `kit_updated_at`, then returns the new summary for
  the chip.

**Older kit** (R7 D4): after a save, the tab asks `listOlderKitAds`
(`kit-actions.ts`) for the brand's ads (`ads.brand_id`) that are ready, not
approved, not rejected, and whose current version predates
`brand_kits.kit_updated_at`. If there are any, it offers "N ready ads were
made with the old kit. Regenerate them?". (`ad-card.tsx` still has an "Older
kit" badge, but no grid passes it any more.)
**Regenerate** runs `regenerateOlderKitAds`: one `startRegenerate` per ad (the
agent's `regenerateAd` path), with feedback asking to follow the updated kit
and keep the concept. So approved or updating ads and the daily limit are
refused per ad, and the result line says how many started. Nothing
regenerates on its own.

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
  `kit_updated_at`, so the older-kit offer follows like any edit.
- It's a route with its own `maxDuration = 300`, not a server action, because
  it takes one to four minutes (see "Server action, route or server render").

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
("· N to review" when ads wait for a decision, a pulsing "N generating" chip
while ads draw, and an "N drafts" chip for runs waiting in `review`) and
**Brand kit**. Drafts are runs, not ads, so they never count in "to review".

- **URL state.** `?view`, `?product`, `?create`, `?run`, `?back`, `?filter`
  and `?ad` are search params changed with `history.pushState`
  (`src/components/workspace/use-workspace-url.ts`). Next.js follows them
  without asking the server, so switching tabs or opening a product or an ad
  never reloads or remounts the workspace, and Back works.
- **Live data.** The page reads the brand's ads and runs on the server
  (`readBrandLive`, `src/lib/brand-live/load.ts`) and the workspace keeps them
  current over one Realtime channel: `ads` and `ad_runs` filtered by
  `brand_id`. If the page didn't bring them (the kit was just confirmed, or
  the read failed), the browser loads them at once with the `loadBrandLive`
  action. When an ad's current version changes
  it fetches that one ad again for the new image. Every tab reads this one
  copy (`useBrandLive`). The channel reloads everything (`loadBrandLive`)
  each time it (re)connects, so missed events can't leave a card stale. A
  reload that fails keeps what's on screen. If Realtime can't connect, the
  first ads still show; they just don't update live.
- **Server action, route or server render** (#292). Next runs server actions
  one at a time per tab: the second waits for the first. So:
  - *Server action*: a change the user makes, or a short read. Research is
    one too, because it only claims the run and answers; the work happens in
    `after()`, which doesn't hold up the next action.
  - *Route handler*: streaming (`/api/chat`), a file (`approved`), a caller
    that isn't our UI (`/auth/confirm`, `/api/jobs/run`), and slow work the
    rest of the tab shouldn't wait for (`catalog/sync`, `kit/refresh`).
  - *Server render*: what a page shows first. It only reads; the stale
    sweeps write, so they stay in `loadBrandLive`.
- **Home** shows each brand as "N approved ads · M products with ads".

## The Products tab (R10 D4, D9)
`src/components/workspace/products/products-tab.tsx`, spec §1.4a.

- **Loading.** `loadCatalog` (`src/app/brands/[brandId]/catalog-actions.ts`)
  reads the whole catalog in pages of 1000 (light fields only, gift cards
  left out), research's picks from `brand_kits.sources.suggested_products`
  and `catalog_synced_at`. `useCatalog` keeps one copy per brand for the
  page, shared with the pick-a-product sheet. The first time, it also sends
  `POST /api/brands/<id>/catalog/sync` (`syncCatalogIfStale`,
  `src/lib/store/sync.ts`), a route so the ads don't wait for it: a catalog over 24 h old is re-read from Shopify's
  `products.json` (no Firecrawl, no model) and the list reloads. The header
  says "Checking the catalog…" meanwhile, then "Checked 3 hours ago".
- **Status pills** come from the live ads and runs (`productActivity` in
  `src/lib/products/catalog-types.ts`), bottom left of each packshot: a green
  ✓ with the approved count, a yellow eye with the to-review count (a button:
  it opens the product page on `?filter=to_review`), and what's in progress:
  "Writing briefs" (a run in `briefing`), "Briefs waiting" (a run in
  `review`) or "3 drawing". Rejected ads don't count. A product with none
  says "No ads yet" after its price. They change live, since they read the
  workspace's Realtime copy.
- **The card.** The packshot sits on a grey well with `object-contain` and
  `mix-blend-multiply`, so a photo with a white background shows the product
  on grey instead of melting into the white card; it zooms 4% on hover.
  Every usable card ends in a **Create ad →** footer; hover darkens it and
  nudges the arrow 3 px. Both motions are off under reduced motion. One
  badge top right (Bestseller, else New, else On sale), and **Suggested** top
  left for research's picks.
- **Order, filters and paging.** By default products with ads or runs come
  first, newest activity first, then the rest by title; the **Sort** menu
  also offers Needs review first, price either way and A–Z. The grid shows
  60 at a time with **Show more**. Search (title, type, tags), the chips
  (Needs review · N, Has ads · N, On sale, New, Bestsellers) and the Type menu
  filter in the browser, over the whole catalog. A chip that would match
  every product or none hides; the Type menu shows with 2+ types.
- **Unusable products.** Sold out or no photo: hidden, unless **Show
  unavailable (N)** is ticked; then the card is muted, says why and has no
  Create ad (R9 D3). A product that already has ads or a run always shows.
- **Suggested to start.** Research's picks with a reason and **Create ad**.
  Open while the brand has no ads, then one collapsed line; once the user
  opens or folds it, their choice stays.
- **One product per Create ad** (#235). There's no multi-select: every
  Create ad opens that product's composer, so the goal, offer, variations
  and placement are set before any brief is written.
- **Product page.** Clicking a card opens `?product=<id>`. A card's Create
  ad and Suggested to start open the composer in the run view,
  `?product=<id>&create=1&back=products` (back link "← Products"). The tab
  stays mounted (hidden) under the product page and the run view, so
  ← Products keeps the search, filters and sort.
- **Pick a product** (`pick-product-sheet.tsx`, spec §1.4b): Create ad on
  the Ads tab opens a dialog with search, research's picks, products with
  ads (with their status), then the rest. Picking one opens the composer in
  the run view on the Ads tab, `?view=ads&product=<id>&create=1` (back link
  "← Ads").

## Runs and the run session (R10 D1, D2, D4)
A **run** (`ad_runs`) is one Create ad on one product. It has its own chat,
so each run is its own conversation with the agent, and any number of runs
can wait for Generate at once.

1. **Start.** `startRun` (`src/app/brands/[brandId]/run-actions.ts`) checks
   the kit is confirmed and the product is this brand's, then inserts the run
   (`briefing`) with a copy of its settings: the composer's, else the parent
   run's (More angles, Make another), else the saved artifact's, else the
   defaults. Editing or archiving an artifact later never changes the run. It
   inserts the run's chat and returns `{ runId, chatId }`. If the product
   already has a run made in the last 10 s from the same parent, still
   `briefing` with an empty chat, it returns that one instead: a second
   submit of the same click.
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

   The order is held in code, not only in the prompt (`runGate` in
   `src/lib/chat/gating.ts`):
   - Brief changes run before anything that waits for the user (#220). An
     approval (Generate, a brand note, an artifact) ends the turn, so a
     note proposed in the same step as the brief write used to leave the
     cards with no Generate button.
   - `briefing`: the first step offers only `writeBriefs` and must call a
     tool, so a new run's turn never ends without a brief write. Haiku
     still tries `generateAds` or a brand note in that step; the AI SDK
     refuses a tool the step didn't offer, nothing runs, and the chat shows
     nothing for it. If the run is still `briefing` after the write (a
     failed status update), only `askUser` is left, so it can't loop.
   - `review`, right after a `writeBriefs` that worked or a `reviseBriefs`
     that rewrote at least one brief, with briefs waiting: the next step
     must call `generateAds`, and a brand note may come in the same step,
     so the cards get a working Generate. If the model tried a note in the
     write step, this step forces the note instead (Generate alongside) and
     a system line tells the model its note didn't run: forcing Generate
     there made Haiku drop the note. A forced step has no lead-in sentence,
     but the chat already shows "Wrote N briefs" and "Waiting for you:
     check the briefs, then Generate".
   - In the request that answers the cards with Cancel, the brief tools are
     off until the user says what to change.
   - Otherwise every tool, in every status, except a second `generateAds`
     in one turn. A `generated` or `cancelled` run's tools refuse in their
     own words; the agent eval showed that hiding them makes Haiku call them
     anyway and then tell the user to "try again later".
4. **No browser needed.** The route reads the model stream to the end and
   drains a copy of the UI stream in `after()`, so the reply is saved even if
   nobody reads it.
5. **Generate later.** If the user kept chatting, the waiting approval is no
   longer the newest message, and the AI SDK can't resume it.
   `generateRunFromEditor` does the same work as a server action, closes the
   old call in the saved chat and adds a one-line note. **Discard run** sets
   the run `cancelled`. (`cancelRunFromEditor` is still there but no button
   calls it since the editor's Cancel was folded into Discard run.)

The image job (`src/lib/jobs/run.ts`) reads a run ad's brand from
`ads.brand_id` and adds the run's rules to the image prompt's Rules.

## The product page (R10 D1, D2, D4, #211)
`?view=products&product=<id>` (`src/components/workspace/products/product-page.tsx`).
Where a product's ads live and where Create ad starts; making ads happens in
the run view (next section), so a draft never sits on top of the ads. The
page reads the product once (`loadProductPage`: title, price, photos, store
link, per-image cost) and the product's runs with their artifact names
(`loadProductRuns`, read again whenever a new run shows up). Its ads and runs
come from the workspace's live copy (Realtime), so cards and run states move
without a reload.

1. **Header.** Back keeps the Products tab's search and filters (the tab stays
   mounted underneath). "N approved · N to review" leaves rejected ads out.
   **Download approved** links the brand zip with the product's approved ad
   ids. **Create ad** (always shown) opens the composer in the run view,
   `?product=<id>&create=1`, whose back link is the product's title.
2. **In progress** (`in-progress.tsx`, only while the product has open
   runs). `openRuns` picks the runs that are `briefing`, `review`, or
   `generated` with an ad still queued, drawing or checking text, newest
   first. One row each, with the run label and its state: "Writing
   briefs…" with **Open**, "Check briefs · 3 ads" with **Open** (the run's
   `ideas_count`), both opening `?product=<id>&run=<runId>` (a click on the
   row does too), or "Generating 2/3" (ads done of the
   run's ads; no button, the ads are in the grid below). A heading line says
   "N drafts waiting for you" while any run is in review.
3. **Empty.** A product with no ads and no open runs replaces its URL with
   the composer (`?product=<id>&create=1&back=products`), so its back link
   reads "← Products".
4. **Ads.** Filter pills To review · Approved · Rejected · All (default To
   review while anything is undecided, else Approved; kept in `?filter`).
   Ads are grouped by run, newest run first, under "Run · <artifact or
   Custom> · <date>"; ads from before runs sit under "Earlier ads". Approve
   and Reject act from the card with an Undo toast; Reject's toast also
   offers **Make another**: a new run from the rejected ad's run with 1
   variation and every angle this product has used excluded. **Reject the
   rest** (once something is approved) rejects every undecided ad that isn't
   running, with one Undo. **More angles** starts a run from the newest run's
   settings with the used angles excluded. Both open the new run's view.

## The run view (#211)
`src/components/workspace/products/run-view.tsx`, spec §1.5a. One run on
the whole work panel: the tab bar stays, nothing else of the product page or
the Ads tab shows (the Products and Ads tabs stay mounted, hidden, so going
back keeps their state).

- **Where back goes.** The workspace (`workspace.tsx`) works it out from the
  URL: `?view=ads` → "← Ads"; `?view=products` with `?product` and no
  `?back=products` → the product's title (its product page); anything else
  → "← Products" (the grid).
- **Header.** The back link, the product's packshot and title.
- **Composer** (`?product=<id>&create=1`, `product-composer.tsx`). Saved
  artifact chips fill the fields (click again to clear); Variations shows the
  estimate from the real per-image price; the Offer stays a "+ Add an offer"
  link unless Sale or an artifact sets one; the reference photo defaults to
  the first packshot and only a changed one is stored on the run. It is
  shown with `PhotoPicker` (`photo-picker.tsx`, #269), the one picker the
  brief card and the ad drawer also use: the current photo large and
  uncropped; with 2+ photos a click opens a dialog with a big preview (of
  the hovered, focused or selected tile), uncropped tiles, arrow keys, and
  **Use this photo** to confirm (double-click works too). From `md`
  the fields are a two-column grid (Variations | Goal, Offer | Reference
  photo) so the composer fits a 1280×900 screen. **Save as artifact** saves
  the fields under a name. **Write briefs →** calls `startRun` with the
  fields, reloads the live runs, then replaces the URL with `?run=<id>`
  (keeping `?product` only when it came from the product page), so Back
  doesn't reopen an empty composer. The run's panel then sends "Tell the
  agent" (else "Write the briefs.") as the first message. The button stays
  disabled from the first click until the URL changes (a ref blocks a
  second click in the same tick), unless `startRun` fails.
- **Brief review** (`?run=<id>`, `run-review.tsx`). Shown while the run is
  `briefing` or `review`. The left side is the brief editor (`BriefEditor`
  with `{ runId }`); the right is the run session (`SessionPanel`, the same
  AI Elements chat as the ad drawer), loaded from the saved chat
  (`loadRunSession`). The editor reloads whenever a `writeBriefs` or
  `reviseBriefs` call finishes, so a "make it punchier" turn shows in the
  cards. There is no switcher for other waiting runs: they're under In
  progress.
  - The run header shows the run label and has an empty slot that the editor
    fills with **Add angle** and **Write my own** through a React portal
    (`actionsSlot`), so they sit on the header row while their state stays
    in the editor; the editor's own product row is left out. Cards are a
    two-column grid.
  - The totals bar ("3 ads · about 30 s · about $0.18", **Discard run**,
    **Generate N ads**) is `sticky bottom-0`, so it stays on screen while the
    cards scroll.
  - Quick prompts sit directly over the run session's input (`suggestions`
    on `SessionPanel`): a click fills the box and focuses it; nothing is
    sent until Enter.
  - While the first briefs are written (`briefing`, or busy with no brief
    write yet) the left side shows `WritingBriefs`: "Writing N briefs…"
    (N is the run's `ideas_count`; the user's first message is added when
    it isn't the default) over N skeleton cards shaped like brief cards.
    The `SessionPanel` isn't rendered then, so progress shows in one place;
    the chat (`useSession`) still lives in the parent and keeps streaming.
  - A `briefing` run with no saved message: the tab that made it sends its
    queued first message. Any other tab has nothing queued, so the first
    message was lost; `releaseEmptyRun` moves the run to `review` (only if
    its chat is still empty) and the editor shows the product with Retry.
    Once briefs exist the panel slides in with "Wrote N briefs" already in
    it. The panel hides a first user message that is exactly "Write the
    briefs.", since the app sent it for the user.
  - A run started in this tab streams its first turn into the panel. The
    send waits one tick: `useChat` stops its chat when unmounted, and React's
    dev double-mount would otherwise abort it.
  - A run whose turn the browser stopped reading (the user left the page) is written by the server alone;
    when its status changes the panel reads the saved chat again.
  - **Generate.** If the session's newest message is the waiting
    `generateAds` approval, Generate answers it in the chat, which resumes
    the agent. Otherwise (the user chatted since, or only the briefs that
    fit today's limit) `generateRunFromEditor` does the work on the server
    and the panel reads the saved chat back.
  - **Save as artifact** (`saveRunAsArtifact`) saves the run's settings with
    the angles now in its briefs as preferred angles and their count.
    **Discard run** (in the totals bar, beside Generate) sets the run
    `cancelled` and drops its waiting briefs.
- **Leaving.** Generate and Discard run mark the view as "acted". When the
  live run turns `generated`, an acted view replaces the URL with
  `?view=ads&filter=to_review` (run, product, back and ad cleared), wherever
  the run was opened from, so the new ads show drawing at the top of To
  review. When it turns `cancelled` (Discard), it replaces the URL with the
  back link's page instead. Both Generate paths (the approval answer and the
  "only the ones that fit" server action) end in `generated`, so they land
  in the same place. If the run closed
  somewhere else (another tab, an old link), the view goes to the run's
  product page instead; a run the visitor can't see goes to Products. The
  chat route keeps the turn running on the server (`consumeStream`), so
  leaving as soon as the run turns `generated` doesn't cut the agent off.

## The Ads tab and the ad drawer (R10 D1, D2, D12)
**Ads tab** (`?view=ads`, `ads/ads-tab.tsx`): every ad of the brand, newest
first, from the workspace's live copy (Realtime), so cards change as jobs run.
- Status pills Approved · To review · Rejected · All (default Approved when
  anything is approved, else To review; kept in `?filter`), and menus for
  Product, Angle and Artifact ("Custom" is a run with no artifact). Product
  titles and artifact names come from `loadAdsTabNames`, read again when an
  ad shows up whose product or artifact isn't known yet.
- Each card is the usual card (§1.6) with Approve and Reject, plus the
  product name and "v<n> · <artifact>" (the angle is already the card's
  badge; the artifact only when the run used one). Deciding, Undo toasts,
  Retry and Dismiss are one hook (`ads/use-decide.ts`) shared with the product
  page and the drawer. Reject's toast offers **Make another**: a 1-variation
  run on that product (angles used excluded), then its run view opens with
  "← Ads".
- **In progress** above the filters: the same rows as the product page's
  (`in-progress.tsx`) for the whole brand, each with the product's packshot
  and title (`loadRunRows`, read again when a run shows up that isn't known
  yet). At most 5 show, then **Show all (N)**. **Open** goes to
  `?view=ads&run=<id>` (back link "← Ads"). It shows on the empty Ads tab too,
  so drafts are reachable before any ad exists. Drafts are
  runs, so they never count in the status pills.
- **Select** turns clicks into selection. **Download (.zip)** takes the
  selection, else the approved ads shown; with no filter narrowing the list it
  sends no ids, which means every approved ad of the brand.
- **Create ad** opens the pick-a-product sheet.

**Ad drawer** (`?ad=<id>`, `ads/ad-drawer-host.tsx` around the v1
`ads/ad-drawer.tsx`): over whatever screen opened it, so iterating from the
Ads tab never leaves it. From `lg` (a `matchMedia` check, `useWide`) it is a
~920 px studio in two columns: the preview pinned left (the image sized to
the column with a CSS size container, the overlay options, Versions) and on
the right the top bar, compact Headline/CTA rows, the chat filling the rest
and the footer. Narrower, the same pieces stack in one scrolling column:
about 500 px at `md`, full screen on a phone.
- **Hold to compare** (`AdImage`): with an earlier version, pressing the
  button swaps the image for the version just before the one shown, and
  releasing swaps back; overlays hide while it's held.
- **Quick prompts** over "Agent" send on click (Shift-click fills the input
  instead): Fix text placement first when the ad has a text warning, Warmer
  light, Cleaner background, Make the product larger, and one for the angle
  (`ANGLE_PROMPTS`). One the user already sent in this chat is dropped.
- **Edit lines link to versions**: `loadAdDetail` reads `jobs.result_version_id`
  for the ad, so each `AdVersionItem` carries its `job_id`. The drawer hands
  the chat its versions and a view callback (`DrawerChat`); an `editAd` /
  `regenerateAd` line whose `jobId` matches a version shows "→ vN", which
  previews it in the big image (scrolling it into view in one column).
- **While drawing**, the chat ends with "Drawing vN… usually about X s",
  X being the median `latency_ms` of this ad's versions ("about a minute"
  with none). The elapsed clock stays on the image.
- **A newer version while previewing**: the drawer remembers the current
  version when a preview opened; if it changes, the pill offers "vN is ready · View".
- **Change photo** (#267), under Headline and CTA: the brief's photo and a
  button that opens `PhotoPicker` with the product's photos
  (`AdDetail.photos`). `changeAdPhoto` → `startPhotoSwap` (`regenerate.ts`)
  runs the same checks as a regenerate (`loadForRedraw`: the brand's ad,
  not approved or rejected, no job running, under today's limit), checks the
  URL is one of the product's photos, refits the scene (`refitScene`), then
  claims the ad and starts a `regenerate` job whose snapshot has the new
  photo and scene. The job's `instruction` is "New photo": a regenerate
  doesn't send it to the image model, it only labels the version in the
  strip. When the image is saved, `runAdJob` copies the snapshot's scene and
  photo onto the brief, as for any regenerate, so a failed job leaves the
  brief matching the old image. Restore copies the restored version's photo
  back too. A missed refit still draws, with the old scene, and the drawer
  says so.
- The v1 controls stay: Off · Safe area · Story preview, Headline and CTA
  with Apply, Versions with Restore, Approve / Unapprove, Reject / Restore,
  Download PNG. Their server actions read a run ad's brief context from its
  run and its brand from `ads.brand_id`.
- **Keys**: E or / focus the chat's input (`textarea[data-chat-input]`). A, X, U and ← / → move through the grid it was opened from (the
  grid passes its order when it opens the drawer); from a pasted link, every
  ad of the brand, newest first. After Approve or Reject the drawer moves to
  the next ready ad in that order still to review, wrapping around past the
  end (running and failed ads are skipped); when none is left it closes.
- **Open product** shows only when opened from the Ads tab.
- **Agent** is always there (there is no separate feedback box or
  "Iterate in chat"): the ad's saved chat
  (`loadAdSession`), then the session (`SessionPanel`), which posts
  `{ adId, message }` so the chat is created on the first message. Approved or
  rejected: no input, and the panel folds to its header with "Show chat · N"
  (`collapsed`; nothing when the chat is empty). The footer's **Edit again**
  unapproves, then bumps `focusKey` so the input takes the cursor once
  Realtime unlocks it.

## Briefs
**Writing them.** The run session's `writeBriefs` tool calls `writeBriefs`
(`src/lib/briefs/write.ts`) with `{ runId }`. `loadBriefContext` reads the
run (its settings snapshot, artifact name, preferred and excluded angles,
reference photo), its one product, the brand kit and the brand's active
notes. `BriefContext.run` carries the run's id, brand, name, goal, offer and
ideas count. For the run's product:
1. **Product facts** (`product-facts.ts`): the product page is scraped once
   with Firecrawl for its description and benefits, and Shopify's
   `/products/<handle>.js` adds the photos' alt text and tells us which image
   belongs to the first in-stock variant. That image becomes the brief's
   reference packshot, unless the run has its own reference photo. All of
   this is saved in `products.page_copy`, so the next run skips the scrape.
   If Firecrawl fails, the Shopify description stands in and the model is
   told the copy is thin (and the next run tries Firecrawl again).
2. **The briefs model** (`MODELS.briefs`, Claude Sonnet 5.5, falling back
   to GPT-6.2 Astra on a timeout, a schema failure or a Gateway error) gets the
   brand kit, proof points, an AD SET block (the run's artifact name if any,
   goal and offer), the product facts and the price line formatted in code
   (`$27.99 (was $39.99)`), plus the avoid list and the rules as hard rules
   (`prompt.ts`). The rules are the brand's rule notes, then the run's own
   rules. The run's preferred angles come first, in order, and the user's
   words from the session go in as "direction". Those words are saved on
   the run (`ad_runs.direction`, #226), so a later set (Retry, Add angle),
   every rewrite of the run's briefs and the ad chat still see them; a
   call without words uses the saved ones. The instructions (`briefs@3`, plus the photo rule of `briefs@4`)
   come from what won the owner's blind labels: a witty, concrete headline
   a shopper reads in half a second, often two beats (a setup and a
   payoff); proof points, numbers, ingredients or materials stated plainly;
   a relatable problem as a question when the payoff is clear; no AI
   clichés ("X, meet Y", "a sweet deal on") and no mood poetry ("in
   shades of"), with three invented good-and-bad examples. CTAs vary
   across a set, the colorway is exact and a kit is shown as exactly its
   items. The scene is three or four short sentences: the real product
   acting out the headline, a relatable setting in the brand's look (each
   brief its own shot and light), and a calm upper and middle frame for
   the text, which the image prompt places itself. It must return exactly the
   asked number of briefs, each with an angle from the allowed list:
   `offer` only if the run has an offer, `social-proof` only if the kit has
   proof points, minus the run's excluded angles. The number is the run's
   ideas count (1–6, default 3), unless the call asks for a count.

   **The photo (#255).** The model also *sees* the reference photo the
   image model will draw from (the run's photo, else the packshot from
   step 1), so its scenes don't contradict it. Before #255 it only read the
   photos' alt text, so a scene could describe a man when the photo showed
   a woman. `loadBriefPhoto` (`photo.ts`) fetches the photo at 1024 px,
   re-encodes it as JPEG, and `draftBriefs` sends it as an image part
   before the text, with a line saying it is the PHOTO (the primary and
   the fallback model both get it; so does the one repair). The scene
   rules (`briefs@4`) say: keep the same people (how many, gender,
   apparent age, skin tone, hair), the same variant and colour, and the
   same worn or held state; change only the setting, light and action. A
   packshot with no person may get one, as long as the product matches.
   If there is no photo, the fetch fails, or the model refuses the request
   with the image (a 4xx), the call runs text-only, as before: a photo
   never fails brief writing. The photo adds about 1,000-1,200 input
   tokens per call (well under a cent) and no wall time the eval could
   tell apart from noise.

   **No prompt cache (#234).** The brief call has no Anthropic cache
   marker, on purpose. Anthropic puts the answer's schema in front of the
   system text, so the only reusable part is schema + instructions (about
   1,950 tokens), and a call can reuse it only when its schema is
   identical: the same allowed angles and the same count. Writing a set
   starts every product at once, so on a cold cache they all miss. Each
   rewrite gets its own angle list (and the next set excludes the angles
   already used), so rewrites rarely match either. In a measured session
   (3 products, then 4 rewrites) only the one repair hit, and caching cost
   3 % more than no cache. It would only pay back if over about 21 % of
   calls hit. The numbers are in decisions.md (2026-12-09).
3. **Code checks** (`rules.ts`): different angles, allowed angles, the
   preferred angles present, headline ≤ 40 characters, CTA ≤ 20 characters
   and 4 words, scene ≤ 700, no avoid term (whole word, any case), the copy lint (prices, discounts,
   codes, hype, the clichés above, copied site lines), and no
   two scenes nearly the same (`scenesTooSimilar`: 65 % or more of the
   shorter scene's words, minus small words, appear in the other; R9 D5).
   A copy lint (`lint.ts`, #226) also checks the headline and CTA: no
   price, currency amount, discount or promo code (the price line and the
   offer are drawn by code), no stock hype ("game-changer"), no brand
   sample line copied word for word, and a CTA with at least one word. If
   anything fails, the model gets one rewrite with the problems listed. A
   brief that still repeats an angle is dropped; one that is still too long
   is kept and shows red in the editor.
4. **Save**: the run's older `proposed` briefs for the product are discarded
   and the new ones saved as `proposed`, with `brand_id` and `run_id`. The
   set number counts per product across runs. If both models fail, the tool
   comes back with "Couldn't write briefs for …".

**Pause 2.** The agent says how many briefs are ready and calls
`generateAds`. That tool needs the user's approval (`toolApproval` in
`sessionTurn`, signed with `AI_APPROVAL_SECRET` so a browser can't fake
one), so the agent's turn stops there. The session shows "Waiting for you:
check the briefs, then Generate.", and the run view shows the brief editor
(`src/components/workspace/briefs/`) next to the session (see "The run
view").

**The editor** (`BriefEditor` with `{ runId }`, server actions in
`brief-actions.ts`). It is only used inside a run's review; it has no page
of its own. The run's briefs, each with its angle, headline, CTA (with
counters), the price line with a Show price toggle, the scene and Remove
(down to one brief per product). Every edit is saved about half a second
after the user stops typing (as the visitor, so RLS applies). **Add angle**
lists the allowed angles the product hasn't used yet (up to 6 briefs) and
asks the briefs model for one brief with that angle. A product whose briefs
failed shows "Couldn't write briefs for …" with **Retry**
(`retryProductBriefs`), which runs the same writer again.

Per brief (R9 D2, D5):
- **Photo** (#267): each card shows the product photo the image model will
  get (`briefs.reference_image_url`, which the job snapshots), large at the
  top. With two or more photos, clicking it opens `PhotoPicker`
  (`photo-picker.tsx`), a grid of the product's own photos, packshots first
  (`productPhotoUrls`, `photo.ts`). Picking one saves pending edits, then
  calls `setBriefPhoto`, which refuses any URL that isn't one of them, saves
  the photo, and runs `refitScene` (`rewrite.ts`): `rewriteBrief` in `photo`
  mode, so the briefs model sees the new photo and rewrites only the scene.
  The card shows "Fitting the scene to this photo…" over the photo
  meanwhile. If the refit misses, the new photo stays with the old scene and
  the card says so.
- **Rewrite**: `rewriteOneBrief` saves pending edits first, then runs
  `rewriteBrief` in `fresh` mode: a new headline, CTA and scene for the
  same angle, unlike the product's other briefs. The row is updated in
  place; the photo stays.
- **Write my own** (next to Add angle, same angle list): `writeOwnBrief`
  adds an empty brief with that angle, the kit's default CTA and the photo
  most of its siblings use. It shows red until headline, CTA and scene are
  filled, so Generate waits.
- A card whose scene reads like a sibling's says so, with "Edit one, or
  Rewrite". It's a warning; Generate isn't blocked.

The bar at the bottom shows "9 ads · about 30 s · about $0.53" (per-image
price × 1.2). Generate is disabled while a field is red, an edit didn't
save, or none of today's 60 demo images are left.

**Big batches and the daily limit** (R9 D4, `generate-confirm.tsx`). Above
12 ads (`LIMITS.confirmAdsAbove`), or when the batch is bigger than what's
left today, a dialog asks first: "This makes 30 ads, about $1.80, and uses
30 of the 41 left today." Over the limit it offers **Generate the N that
fit**: the first briefs in editor order (`fitIds` in the editor's status).
That subset can't ride on the tool approval, so it goes through
`generateRunFromEditor` with `onlyBriefIds`, which closes the approval in
the saved chat and adds a note that the rest are still waiting. The other
briefs stay `proposed`.

**Generate** first saves any pending edits, then answers the approval if it
is the session's newest message, else calls `generateRunFromEditor` (see
"The run view"). Either way `startGeneration` (`generate.ts`) reads the
run's `proposed` briefs as they are now (not what the agent first proposed),
checks them and the daily limit again, marks them `approved`, creates one
`ads` row per brief with status `queued` (with `brand_id` and `run_id`),
sets the run to `generated` and starts one image job per ad (next section).
The agent then says how many ads started. To change the briefs instead,
the user just keeps chatting; the run stays in review until Generate or
**Discard run**.

**Rewriting one brief** (`rewriteBrief`, `rewrite.ts` → `draftRewrite` in
`draft.ts`, #226). Three callers, each with its mode and task text:
- `revise`, the run chat's `reviseBriefs` ("shorter headline", "a beach
  scene"): change only what the instruction asks, copy the other fields
  word for word. The angle is locked unless the instruction asks for a
  different message ("lead with the gift idea"); then only angles none of
  the run's other briefs use are allowed (the schema's enum).
- `regenerate`, the ad chat's `regenerateAd`: a new visual concept for the
  same message; headline and CTA stay unless the feedback is about them.
- `fresh`, the editor's Rewrite: a new execution of the same angle.
- `photo`, a photo change (brief card or ad drawer, #267): only the scene,
  refit to the new photo. `draftRewrite` hands it to `photoRefit`, which
  copies angle, headline, CTA and show price from the current brief over
  whatever the model returns and checks only the scene (limits, avoid,
  siblings): the user's own over-long headline is not the refit's problem.
  If the model couldn't see the photo (a GIF, a failed fetch), the refit
  counts as a miss, since it can't fit a photo it hasn't seen.
Every mode gets the run's saved direction and the product's other briefs
(angle and scene). Inside the one repair, code checks the new scene against
theirs (`scenesTooSimilar`), a changed angle against theirs, and, for
`fresh`, that the headline is new. After the repair, only the hard checks
(limits, avoid terms, allowed angle) make the rewrite fail, as before.
Every mode also sends the brief's own photo (`briefs.reference_image_url`,
which may differ from the run's if the user changed it) as above (#255).

**More briefs for a product.** There is no "More" in a run. The product
page's **More angles** and Reject's **Make another** start a new run from
an earlier run's settings, with the angles the product has used excluded,
and open the new run's view (see "The product page").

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
1. **Prepare**: first a stale sweep for this visitor (below). Then
   `loadJobContext` loads the product, the brand (from `ads.brand_id`) and
   its kit (colours, fonts, imagery style, voice), the rules and the price
   line (formatted in code). The rules are the brand's active `rule` notes,
   then the ad's run's own rules. The reference photo is the brief's
   packshot, fetched from Shopify's CDN at 2048 px wide and turned into a
   JPEG (GIFs are skipped).
2. **Image** (`image.ts`, prompt in `prompt.ts`): the prompt holds the scene,
   studio art direction (one focal point, soft directional light, natural
   contact shadows), a product-fidelity line (reproduce the packshot's exact
   shape, colours, print and details, unobstructed), the exact headline and
   button text in quotes, the price line if shown, the brand's colours and
   style, and the rules. The layout follows the run's **placement**
   (`ad_runs.placement`, picked with the Website / Instagram toggle in the
   composer; the job copies it into the brief snapshot so edits keep it).
   A **website** ad gets a three-band editorial layout inside a clean 6%
   margin: the headline at 8–28% of the height, the hero product at 26–70%,
   then the price line and a rounded pill button at 70–84%, with the
   button's bottom edge above 86%. The model tends to draw the button a
   little lower than asked, so buttons end at about 87–92%. (At 74–92% they
   landed at 91–95%, so whether they passed the 94% margin check came down
   to a point or two of how the text reader drew the box, #232.) An
   **Instagram** ad keeps the Stories/Reels zones: headline at 15–35%,
   button at 45–63%, nothing in the top 14% or bottom 35%, and nothing low
   and far right where the Reels buttons sit. Both are given in pixels of
   that model's own canvas (e.g. "between x=70 and x=1018" on Sunburst's 1088 px). Sunburst is called with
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
   structured output. Code then compares (`ocr-compare.ts`): headline and
   button must match exactly (curly and straight apostrophes count as
   equal); when the brief shows the price, so must the price line, as code
   formatted it ("$27.99 (was $39.99)"); no other text may appear (text
   printed on the product is read apart and doesn't count, and neither does
   a piece of an expected line, like a headline the reader split in two);
   and every box must sit inside the placement's band (`src/lib/placement.ts`): for a
   website ad a 6% margin on every side; for an Instagram ad Meta's band (top
   14%, bottom 35%, 6% each side, and below 60% of the height nothing past
   79% of the width, where the Reels side buttons sit); one point of
   tolerance either way. On a miss, the job draws once more with the problem
   named in the prompt ("the headline read … instead of …", "the price line
   read … instead of …", "some text was above the top margin", "extra text
   … appeared") and keeps whichever of the two scores better, in this
   order: the headline, then the price, then the button, then placement,
   then no extra text. If both miss, the ad is still shown, with a warning
   for the first miss in that order: "The price may not read exactly as
   written.", "Some text may sit too close to the edge." for a website ad
   (or one naming Instagram's chrome for an Instagram ad, such as "The
   headline may sit under Instagram's top bar."), or "The image may show
   text that isn't in the brief." Generate, regenerate and edit all run the
   same check.
   If the OCR models fail, the ad is shown with "Text not checked".
5. **Finalize**: an `ad_versions` row (model, exact prompt, brief snapshot,
   OCR result, cost from the Gateway, time taken), then the ad points at it
   and becomes `ready`. The image that lost the comparison is deleted.

A failure anywhere ends the job as `failed` with a plain reason on the card.

**When a job is lost.** `after()` is best effort: a crash or a new deploy
kills the work silently. So `sweepStaleJobs` (`sweep.ts`) marks any job with
no heartbeat for 330 s as failed and its card as "This took too long."
(with Retry). It runs in `loadBrandLive` (`workspace-actions.ts`), so
whenever the workspace connects and loads the brand's ads (the product page
and the Ads tab read that copy), and at the start of every job of that visitor.

**The daily cap.** A visitor can start 60 image jobs a day (counted from
`jobs`). Generate and Retry check it before starting anything.

**Cards.** Each card follows its ad's status: "Waiting to start" (queued), a shimmer
with "Drawing · 0:14", "Checking text", then the image with its angle and
headline, plus a warning badge when the text check had a concern. A failed
first draw shows the reason with **Retry** (a fresh job with a fresh time
budget) and **Rewrite brief**, which opens the ad's drawer so the user can
ask its session for a new brief. A failed edit keeps the old image with an
"Edit didn't work" strip, Retry and Dismiss (`ad-card.tsx`).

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
- **The ad session** puts the review state (waiting, approved, rejected) in
  its instructions; a rejected ad's drawer has no input.

### Deciding from the grid
The product page and the Ads tab share the filters To review · Approved ·
Rejected · All (`matches` in `products/product-ads.tsx`, R8 D2):
- **To review** is every ad without a decision, including ones still drawing
  or failed, since they still need you.
- **All** leaves out rejected ads. Rejected ads only show under Rejected.

Each card has ✕ Reject and ✓ Approve in its bottom corner (`ad-card.tsx`).
On a phone they're always there. With a mouse they appear on hover or when
the card has keyboard focus. A failed ad only gets ✕, in the top corner. A
rejected card is dimmed and shows Restore.

A decided card leaves To review, so each decision shows a toast (sonner,
mounted in the root layout; `ads/use-decide.ts`):
- **Approved**, with Undo (unapproves).
- **Rejected**, with Undo (restores) and **Make another**: a new run from the
  rejected ad's run with 1 variation and the product's used angles excluded
  (R8 D8). Its briefs wait for Generate like any other.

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
as text.

### Reject the rest
On the product page, once one of its ads is approved, **Reject the rest**
appears above the ads (R8 D4, `product-ads.tsx`). It rejects every ad of the
product with no decision yet that isn't running, in one `rejectAds` call.
The toast's Undo restores exactly those ads.

### Deciding in the drawer
The drawer's footer has **Reject** and **Approve**, with their keys shown on
the buttons (R8 D3):
- **A** approves, **X** rejects, **U** undoes the last decision, **←/→**
  move through the grid the drawer was opened from ("3 of 9" in the header).
- Keys are ignored while you type in a field, or with Cmd, Ctrl or Alt held.
- After a decision, the drawer opens the next ad in that order still to
  review, or stays where it is when none is left (`ad-drawer-host.tsx`).
- A rejected ad shows Restore, and its edits are locked.

## Editing and versions
Clicking an ad opens its drawer (`src/components/workspace/ads/ad-drawer.tsx`,
see "The Ads tab and the ad drawer"): a two-column studio from `lg`, one
column narrower. It shows the image large,
with options under it that follow the ad's placement. A website ad has
**Off** and **Margins** (shades the clean 6% frame text must stay inside).
An Instagram ad has **Off**, **Safe area** (shades what Instagram's top bar,
bottom buttons, side margins and side-button rail cover) and **Story
preview** (a rough sketch of a Stories ad's top bar, side buttons and CTA
over the image). Margins / Safe area turns on by itself when the ad has a
placement warning. Its server actions are in
`src/app/brands/[brandId]/ad-detail-actions.ts`; they read the ad's brief
context from its run. None of them goes through the agent.

**Headline and CTA.** Changing a field and clicking **Apply** checks the same
limits as the brief editor (length, CTA words, avoid list), then starts an
edit (`startEdit`, `src/lib/jobs/edit.ts`, which the session's `editAd`
reuses). `startEdit` refuses an approved ad, an ad with a job running, and the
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
result must show and the placement's band (on a website ad, also "the
button's bottom edge stays above 86%", so an edit doesn't push it back into
the margin, #232). An edit never switches models, so the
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
Storage link with `?download=`, so the browser saves it). Approved ads leave
as a zip from the product page or the Ads tab (see "The handoff zip").

**Asking for changes.** Anything else goes through the drawer's "Agent" session (next section).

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
change another ad. One change per turn (`adGate` in
`src/lib/chat/gating.ts`): once `editAd` or `regenerateAd` has started a
job, both are off for the rest of the turn. Before that they stay on even
for an approved, rejected or updating ad, so the tool's own refusal
("Unapprove it to make changes") reaches the user. Hiding them made Haiku
call them anyway and answer "try again in a moment" (agent eval, #192).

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
ad belongs to a run and to this brand (`ads.brand_id`). If the edit changes the headline or button, the agent
also passes the new text. If the instruction quotes new text ('Change only
the headline to "Summer ready"') and `headline` / `cta` doesn't carry it,
the call is refused with "pass headline: "Summer ready" as well"
(`quotedTextProblem`, `src/lib/chat/edit-text.ts`, #89): otherwise the edit's
brief keeps the old words, the text check calls the new image a miss, and
the retry puts the old headline back. Quoting the current text ("keep the
headline …") is fine. The new text is checked like the drawer fields (length,
words, avoid list) and goes into the edit's brief, so the text check expects
it. Then it is E7's `startEdit`: refused if approved or a job is running,
daily cap, a `feedback` row (`source: 'chat'`, `route: 'edit'`, the user's
words, `brand_id`), and one `edit` job on the model that made the current image.

**`regenerateAd`** (`startRegenerate`, `src/lib/jobs/regenerate.ts`) makes the
same checks, then asks the briefs model (with the text fallback) to rewrite
the ad's brief (`src/lib/briefs/rewrite.ts`, with the ad's run as context).
The model gets everything brief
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

**Where it shows.** The chat shows "Edit: …" or "New brief: "…"" with the
new scene, or the reason a tool refused. The card shows "Updating…" and then
the new image. Every new version points at its `feedback` row, so the
drawer's Versions strip labels it with the user's words.

## Standing notes
Notes are brand-wide only (R10 D6); there is no scope. Code in
`src/lib/notes/notes.ts`.

**Proposing one.** When the user states a rule for every later ad ("never
say grip", "no dark backgrounds"), the agent in a run session or an ad
session calls `proposeStandingNote` (`run-session.ts`, `ad-session.ts`)
with the text and a kind (`noteInputSchema`):
- **kind** `avoid` for a word or claim never to use in the copy (the text is
  just the word, "grip"), `rule` for anything else (one short sentence, "No
  dark backgrounds"). An `avoid` text of more than 4 words or with sentence
  punctuation fails the schema (`avoidTextProblem`,
  `src/lib/notes/note-text.ts`) before any card shows, with an error that
  asks for the bare term or `kind: "rule"`: a sentence would never match
  copy word for word. The agent retries; the failed call shows nothing.
- A note on its own doesn't touch the run's current briefs; the run agent
  revises them only when the user asks for that too, and then calls
  `reviseBriefs` in the same step as the note (the note's card pauses the
  turn).

Direction for one run only ("for these ads, more playful") is not a note;
the run session revises the briefs instead.

The tool needs the user's approval (`toolApproval` in `sessionTurn`, signed
like Generate), so nothing is saved yet. The session shows a card: "Save
this for all future ads? Never say "grip" · Brand-wide" with **Save** and
**Don't save** (`ApprovalCard` in `session/session-panel.tsx`). A rule
note shows its text in quotes. Only a card in the session's newest message
takes a click; an older one that was never answered reads "Not answered.",
and the model gets a placeholder result for it.

**Saving.** Save answers the approval, which resumes the agent, and the tool
runs `saveStandingNote` as the visitor:
1. If an active note of the same kind and text (any case) exists, it
   returns that one.
2. The user's message is stored in `feedback` with route `standing_note`,
   the brand's `brand_id` and, in an ad session, the ad; the note's
   `feedback_id` points to it.
3. The note is saved as `active` in `standing_notes`.
4. An `avoid` note is also added to the kit's `voice.avoid`, so it shows in
   the kit's "Words and claims to avoid".

The card then shows "Saved: … · Brand-wide" and "Applies to new briefs and
images. Existing ads stay as they are; regenerate one to apply it." The
agent says the same in a sentence. **Don't save** denies the approval and
the agent asks what to change.

**How notes change later generations.** Nothing reads notes at save time;
every later run reads the brand's active ones:
- **Briefs** (`loadBriefContext`, `src/lib/briefs/write.ts`): the prompt
  lists the avoid terms (the kit's `voice.avoid` plus active avoid notes)
  under AVOID and the rule notes, then the run's own rules, under RULES; the
  instructions say never to use an AVOID word and to follow every RULE. Code
  then rejects a headline or CTA with an avoid term (whole word, any case)
  and asks for one rewrite; a brief that still has one is flagged red in the
  editor and Generate refuses it. The same list checks Add angle, regenerate
  rewrites, the drawer's text fields and the agent's text edits.
- **Images** (`loadJobContext`, `src/lib/jobs/run.ts`): every active `rule`
  note of the brand, then the run's own rules, go into the image prompt
  under "Rules (always follow)". Edits use their own prompt and don't
  include rules: an edit changes only what it names.

**What the agent knows.** Both sessions list the brand's active notes under
"Brand notes" in their per-turn state, so the agent doesn't propose one
twice and can answer "what notes do I have?".

**The Notes list** (`notes-list.tsx`): Brand kit tab → Brand notes. Each
active note shows its text ("Never say …" for an avoid note) and "Avoid
word" or "Rule", with **Archive**. Archived notes sit below in a collapsed
"Archived (N)", struck through. Archiving an avoid note
(`archiveStandingNote`) also removes the word from the kit's `voice.avoid`,
unless another active avoid note has it. Archived notes stop applying to new
briefs and images; ads already made don't change.

## Evals: the agent trajectory eval (#192)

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
