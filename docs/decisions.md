# Decisions: append-only log of decisions (date, decision, why, alternatives rejected).

- Explainer for the D1 decision review (#10): [Ads Manager Decisions](https://claude.ai/artifact/D7a835jPr8Uj8BWzvjuPhj) (Claude artifact, 2026-12-05; needs claude.ai sign-in)

## 2026-12-04: Supabase env var names follow current Supabase conventions (#5)
- Decision: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (was `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and `SUPABASE_SECRET_KEY` (was `SUPABASE_SERVICE_ROLE_KEY`). Updated in `.env.example`, code, Vercel and CLAUDE.md.
- Why: Supabase now issues publishable and secret API keys in place of the legacy anon and service_role JWTs; naming the vars after what we actually hold avoids confusion.
- Rejected: keeping the legacy names (they no longer match the dashboard).

## 2026-12-04: Scaffold choices (#5)
- **Next.js 16 from `create-next-app` defaults**: App Router, TypeScript, `src/` dir, Turbopack, pnpm, ESLint, and its defaults `cacheComponents` + `partialPrefetching`. Why: closest to "current Next.js" and what Vercel expects. Consequence: uncached data reads must sit inside `<Suspense>` (see `/storage-check`). Rejected: turning `cacheComponents` off to get the older rendering model; no reason yet.
- **shadcn/ui (radix base, "nova" preset)**: required by AI Elements, whose components are copied into `src/components/ai-elements/` and import shadcn primitives from `src/components/ui/`. Comes with `radix-ui`, `lucide-react`, `class-variance-authority`, `tw-animate-css` and `cn` (shadcn's own clsx + tailwind-merge replacement, re-exported from `src/lib/utils.ts`). Rejected: the "base" (Base UI) flavour, since AI Elements is built and documented against radix.
- **AI Elements installed so far**: conversation, message, prompt-input, image (plus their shadcn deps and `streamdown` for markdown rendering). Only what the chat + image UI will obviously need; more get added by the eng issue that uses them.
- **AI SDK**: `ai` and `@ai-sdk/react`. No provider packages: models are reached through AI Gateway by `"provider/model"` strings with `AI_GATEWAY_API_KEY`.
- **Supabase helpers in `src/lib/supabase/`**: `client.ts` (browser, publishable key), `server.ts` (Server Components/Actions, publishable key + request cookies via `@supabase/ssr`, ready for auth), `admin.ts` (secret key, bypasses RLS, guarded by `server-only`). `env.ts` throws on missing vars. Rejected: a `proxy.ts` session-refresh step, since there is no auth yet; add it with auth.
- **Migrations with the Supabase CLI** (dev dependency `supabase`), SQL files in `supabase/migrations/`, applied to the hosted project with `pnpm db:push` (`supabase db push --remote`). Why: versioned, reviewable SQL in the repo. Rejected: clicking schema changes in the dashboard (not reproducible); a local Docker stack (not needed for one hosted demo project).
- **Storage: one public bucket `ad-images`** (10 MB limit, png/jpeg/webp), created by migration. Images are rendered from public URLs. Why: ad images are not sensitive, there is one demo user, and stable URLs work directly in `<img>`, can be cached, and can be passed to image-editing models as inputs without re-signing. Rejected: private bucket + signed URLs (expiry breaks caching and stored URLs; extra round trip per image, no benefit for a single-user demo). Writes go through the server with the secret key; anon has no insert/select policies on `storage.objects`, so listing objects is server-only too.
- **Storage check page `/storage-check`**: uploads a fixed, inlined 9:16 PNG to a fixed path (upsert) and renders it from its public URL. Fixed payload so the publicly reachable Server Action cannot store arbitrary files. Remove or replace once real uploads exist.
- **Vercel**: project `ploy-ads-manager`, env vars set for Production, Preview and Development via `vercel env add`.

## 2026-12-05: Text models, split by job (#10 decision 8)
- Decision: a different Gateway model per text job, each set in one config constant so it can be swapped with a one-line change:
  - **Brand research**: `anthropic/claude-fable-5.2`.
  - **Brief writing**: `openai/gpt-6.2-astra`.
  - **Chat / agent loop**: `anthropic/claude-haiku-5.5`.
  - **Fallback** when a primary returns a Gateway 429 or errors: `openai/gpt-6-luna`.
- Why (evidence: S3, #17, `docs/research/text-model.md`):
  - All six models tested passed the checks that are hard to fix later: 54/54 valid structured outputs, both chat pause mechanisms (askUser and approval) in every run, and no invented claims in 18 brand kits. So the choice comes down to judgment, copy variety, latency and cost.
  - Research runs once per brand and becomes the input to everything else. Fable was the only model that marked the Loopy holiday campaign as time-limited in every run. Its cost (about $0.27 per brand) doesn't matter for a one-off job.
  - Briefs run per product and get regenerated often. Astra wrote the most varied copy: it never reused the kit's sample line as a headline and never used "Shop now". It costs about $0.03 per product.
  - Chat needs a fast first token. Haiku took about 0.9 s and passed every tool-use check.
  - In S3 the pricier models hit Gateway 429s on this account. A fallback from a different provider keeps the demo running.
- Taken without the blind scores: the user judged that copy quality will be re-tested once the app's real prompts exist. We will re-test then, and may split further, for example by ad angle.
- Consequences for eng:
  - The research prompt says to set aside time-limited promotions, discounts and seasonal campaigns. This is cheap insurance, and it matters if the research model is ever swapped to a faster tier.
  - Brief counts and the price format get checked in code; S3 found slips that the schema didn't catch.
  - Anthropic prompt caching needs to be set explicitly; S3 didn't set it.
- Rejected:
  - **One model for all three jobs** (Astra was the strongest single option): fewer moving parts, but slower chat than Haiku and weaker at telling brand from promotion than Fable.
  - **Fast tiers for research**: they let the holiday campaign into the kit in 7 of 9 runs.
  - **Gemini Carbon for chat**: about 13 s to first token.

## 2026-12-05: Text in the image is drawn by the model, then checked in code (#10 decision 1)
- Decision: the image model renders the headline and CTA (S2 arm A). After each generation, a vision-model OCR check confirms the text is exact and inside Meta's safe band (top 14%, bottom 35%, sides 6% kept clear). On a miss, retry once, then show the ad with a warning. A headline change is a model edit ("change only the headline"), not a fresh generation. The code compositor from the spike is not in v1.
- Why (evidence: S2, #2, `docs/research/image-gen.md`):
  - Text was exact in 60/60 images across six models, and headline edits were exact in 18/18. The hybrid's main argument, that models misspell, didn't hold.
  - The hybrid depends on the model leaving a clean, empty zone. That happened in 26 of 105 images (63 usable). 38 of 105 faked it with a pasted band or a seam.
  - The model-drawn version follows the brief's wording ("rendered inside the image") and, side by side, reads as a designed ad.
  - Placement is A's real weakness (42/60 inside the safe band), and a cheap check plus a retry covers it.
- Taken without the blind scores: the user judged that taste will change once the app's real prompts and more reference images exist, and will be re-tested then (#22).
- Rejected:
  - **Hybrid (text-free image + code composite)** as the default: instant, free, exact edits and the real brand font, but it needs clean space the models often don't leave, and it looks templated with a v1 compositor. Kept in reserve if model text fails on longer copy, prices or other languages, which S2 didn't test.
  - **Overlay with no reserved space**: never landed on clean space (0/72) and often covered the product.

## 2026-12-05: Image models by role, set in config (#10 decision 2)
- Decision: a different Gateway image model per role, each set in one config constant:
  - **Generate (default)**: `openai/gpt-image-2.6-sunburst`.
  - **Edit** (headline change, "make it warmer"): `google/gemini-nano-banana-2.1`.
  - **Fast drafts / variations**: `bfl/flux-3.1-image`, with `size: '1088x1920'`.
  - **Kept for the re-test only**: `openai/gpt-image-2`, as a quality benchmark. Not used in the app.
- Why (evidence: S2, #2):
  - Sunburst: exact text and inside the safe band 10/10, never judged the wrong product, $0.049 and about 26 s per image.
  - Nano Banana: never judged the wrong product, never faked empty space, and its edits kept the composition while changing what was asked. $0.062, about 28 s.
  - Flux: 5 s and $0.021. But it put text outside the safe band in 7/10 and the content filter refused 4 Leopard jobs, so it is never the only model.
- Not decided here: whether the user ever sees a model choice.
- Consequences for eng:
  - Per-model size settings from S2 go in the config. Flux's default aspect ratio returns 750x1333 at 7x the price.
  - Budget about 20% above per-image price; S2's concurrent run billed that much more than it logged.
  - Products with a dark base and light print (Sienna Sketches) are the fidelity risk: half the models inverted the palette.
- Rejected:
  - **gpt-image-2 as default**: good results, but 60 s and $0.169 per image.
  - **Gemini 3 Pro**: $0.139; faked empty space 12/18; Sienna wrong 8/13.
  - **Seedream 5.5**: Sienna wrong 13/13; watermark on by default.

## 2026-12-05: Extraction: Shopify endpoints + Firecrawl, Shopify stores only (#10 decision 3)
- Decision: research uses both sources, each for what it does reliably, and v1 supports Shopify stores only.
  - **Shopify public endpoints** for catalog facts: `/meta.json` to detect the store, `/products.json` for titles, prices, sale prices, variants, availability and images with sizes, `/products/<handle>.js` for alt text on the products the user picks.
  - **Firecrawl** for brand and copy: `branding` for colours and fonts, `json` with a schema for voice, value prop, audience and proof points, and a scrape of each chosen product page for product copy (Shopify `body_html` is usually empty). Homepage `images` for high-res banners.
  - A URL that isn't a Shopify store gets a clear "Shopify stores only for now" message, not a degraded run.
- Why (evidence: S1, #1, `docs/research/extraction.md`):
  - Shopify returned all 238 Loopy products in about 1 s, free and exact. Firecrawl's `product` format returned 56 variants with sale prices in one run and 1 variant with no sale price in the next.
  - Firecrawl saw the colours the site actually uses (mint `#8FE8B3`). Shopify's theme variables pointed at an unused dark green.
  - Wrong prices or missing sale prices would show up directly in ad copy. Exact catalog data matters more than covering every store.
  - The brief allows Shopify-only if the note says so.
- Consequences for eng: keep store detection behind one interface (`detectStore`, `fetchCatalog`), so a Firecrawl-only fallback can be added later without touching the rest of the pipeline.
- Rejected:
  - **Both, with a Firecrawl-only fallback for other stores**: wider reach, but it brings back the run-to-run instability on prices and is a second path to polish. Follow-up: #24.
  - **Firecrawl only**: one path, but unreliable variants and prices and one scrape per product.

## 2026-12-05: Brand kit fields and the confirm step (#10 decision 4)
- Decision: adopt the R3 minimum schema (`docs/research/brand-kits.md` §3) with S1's corrections:
  - **Scraped**: `name`, `domain`, `logo` (og:image first, since the header logo can be seasonal; both shown to the user), `colors` (Firecrawl `branding`, plus the logo's own colours; Shopify theme variables are not used), `fonts`, `proof_points` (concrete claims only).
  - **Inferred, then shown for confirmation**: `one_liner`, `audience`, `voice` (3 adjectives, real sample lines), `imagery_style`, `default_cta`.
  - **Asked**: `offer` (empty by default), `voice.avoid` (banned words or claims), and a logo upload if none is found or it is under about 200 px wide.
  - **`provenance`** per field (scraped, inferred, user), so the UI flags what to check and a re-scrape never overwrites a user edit.
  - **Confirm step is blocking**: one prefilled screen with inferred fields flagged and `offer` empty. Generation starts only after the user confirms. This is the brief's required pause for user input.
  - **No logo in v1 ad images.** The logo is stored in the kit. The product, brand colours and voice carry the brand, and Meta shows the page name and avatar above every ad.
- Why:
  - R3: scrape what is verifiable, infer interpretation (editing a draft is faster than writing from scratch), ask only what the site can't tell us or where a wrong guess costs trust (offers, banned claims).
  - S1 and S3: the holiday campaign leaked into voice, audience and value prop, so the inferred fields must be shown before anything is generated.
  - S2 didn't test logos, and decision 1 has the model draw the text, so a composited logo would sit on a layout we don't control.
- Rejected:
  - **Trimming imagery style and fonts**: both are free from the research step and cheap to keep. Imagery style steers scenes.
  - **Skippable confirm step**: faster start, but a wrong kit then spoils every ad in the first batch.
  - **Composited logo in v1**: cheap, but placing it on model-drawn layouts risks looking pasted on. Follow-up: #23.
  - **Logo as a model reference**: untested, and the model may redraw it wrong.

## 2026-12-05: Regeneration: agent routes edit vs regenerate; edits use the ad's own model (#10 decision 5)
- Decision:
  - The chat agent routes each piece of feedback on an ad:
    - **Local change** (headline or CTA text, "warmer", "less busy background"): edit the current image.
    - **Concept change** ("lifestyle instead of studio", "lead with the sale"): update that ad's brief and generate fresh.
  - Headline and CTA are also direct fields on the ad. Changing one runs the edit path without going through chat.
  - **Edits use the model that created the ad** (Sunburst for normal ads), so an edit never changes the look.
  - **Storage**: every ad version is a row with its parent version, the feedback text, the brief, the model, and whether it was an edit or a regeneration. That gives version history and lets the user go back.
  - **Standing notes**: when feedback is general ("never say 'grip'", "no dark backgrounds"), the agent proposes saving it as a campaign note or a kit `voice.avoid` entry. The user confirms, and every later brief and image prompt includes it. This is how user feedback changes the next generation, not just the current ad.
- Why (evidence: S2, #2; R2, #7):
  - S2's edits stayed edits: Sunburst editing its own ads changed 4.2–8.5% of pixels outside the headline, and its "warmer" edit 4–7%. Re-prompts changed 10–28% (a new composition). Headline edits were exact 3/3.
  - S2 only had each model edit its own output. Nano Banana never edited a Sunburst ad, so a cross-model edit might shift the look. The user's rule: an edit must feel like an edit.
  - R2: separate editable text fields, version history per ad, and direct controls alongside chat.
- **Amends decision 2**: Nano Banana's "Edit" role becomes a candidate. It is switched on only if a cross-model test (Nano Banana editing Sunburst ads) shows it keeps the look. That test is added to #22.
- Rejected:
  - **Always edit**: can't change the concept, and repeated edits build up artifacts.
  - **Always regenerate**: a one-word fix gives a different picture.
  - **Per-ad versions only**: feedback would never reach ads that don't exist yet.

## 2026-12-05: Generation runs in the background, one job per ad (#10 decision 6)
- Decision:
  - The agent's generate tool first creates ad rows with status `queued`, then starts one server job per ad, and returns straight away.
  - Each job moves its ad through `generating`, `checking_text` and `ready` or `failed`, writing each step to Supabase.
  - The ad grid updates from Supabase Realtime.
  - A failed ad shows a retry on its own card. The rest of the batch is unaffected.
  - Edits and regenerations use the same path.
  - Image bytes go to Storage. Only URLs reach the chat.
- Why (evidence: S2 latency; R4, #9):
  - Sunburst takes 26 s median and up to 71 s, plus the OCR check and maybe one retry. One ad can take 2 minutes or more.
  - In one chat request, every ad shares one function time limit, the slowest ad holds up the turn, and a reload mid-run shows nothing. Resumable streams would need Redis.
  - Writing the status to the database gives progress, reload safety and per-ad failure handling without new infrastructure, which covers the brief's "tool failures degrade gracefully".
- Consequences for eng: how each job is started (a per-ad route call, or `after()`) and its `maxDuration` are settled in the eng issue, against the Next.js 16 and Vercel docs.
- Rejected:
  - **Synchronous inside the chat stream**: simplest, but a shared time limit, nothing to see on reload, and one slow ad blocks the turn.
  - **A durable workflow or queue product** (Vercel Workflow, Inngest): the most robust, but new infrastructure for a 3-ad batch.

## 2026-12-05: Three ads per product per run, one per selling angle, briefs approved first (#10 decision 7)
- Decision:
  - Each run makes **3 ads per product**, each with a different angle from the brief schema's enum (offer, problem-solution, social-proof, lifestyle, gift, feature).
  - The agent picks angles that fit the kit: `offer` only if the user entered an offer, `social-proof` only if there are proof points.
  - **The briefs are an approval step** (AI SDK `toolApproval`). The user sees each brief's angle, headline, CTA and scene, can edit any of them or change the count (1 to 6), then clicks Generate.
  - "More" makes another set using angles not tried yet.
  - Ads differ by message and scene, not visual style. Style comes from the kit's `imagery_style`, so a set reads as one campaign.
- Why (evidence: R2, #7; S2; S3):
  - R2 lists unlimited volume as an anti-pattern ("triage, not human-in-the-loop"). It recommends varying ads by message, and showing the count before a batch runs.
  - With decision 6's parallel jobs, 3 ads take about as long as one (about 30 s). At about $0.06 per ad the cost is minor. Review effort is the real limit.
  - Approving the briefs catches a wrong angle before paying for images. It is also the place where standing notes (decision 5) visibly change the next run.
- Rejected:
  - **6 per product, every angle**: twice the review work, and some angles are weak for some products.
  - **Large batches (up to 20)**: the R2 anti-pattern.
  - **Generating without approving the briefs**: faster, but fixes then cost an image each.

## 2026-12-05: No model choice in the UI (#10 decision 2, open part)
- Decision: the user never picks a model in v1. Models live in config. Every new ad uses Sunburst. Flux stays configured with no v1 flow using it.
- Why:
  - The marketer judges ads, not models.
  - Sunburst was right on text, product and safe band 10/10 in S2.
  - Flux's speed comes with the failures the OCR check exists to catch: text outside the safe band 7/10, and 4 Leopard jobs refused by its filter.
  - With same-model edits (decision 5), a Flux draft could not be upgraded in place, only regenerated.
- Rejected:
  - **A Draft / Final switch**: can be added later as one switch, since each role is a config constant.
  - **A full model picker**: exposes internals and multiplies testing.

## 2026-12-05: Products for a run: the agent suggests 3, the user edits them at pause 1 (#4, D2.1)
- Decision: research picks 3 products, each with a one-line reason (on sale, bestseller or new tag, newest). They appear in the "This campaign" section of the setup screen, where the user can swap, add (up to 5) or remove (down to 1) products from a searchable catalog picker. Confirming the screen confirms the products.
- Why: the agent does the work and the user steers (brief). Loopy has 238 products, so an empty picker is a chore. A wrong product would waste a whole batch, so the pick is confirmed at the pause that already exists.
- Rejected: **user picks from the full catalog** (starts with an empty choice); **agent picks with no confirm** (a wrong product costs a batch).

## 2026-12-05: A campaign is a named run with an optional goal and offer (#4, D2.2)
- Decision: a campaign = name + optional goal + optional offer + its chosen products, plus the briefs and ads made for them. A brand can have many campaigns. The offer lives on the campaign, empty by default, and the `offer` angle is allowed only when it is set. Standing notes are scoped to the brand or to one campaign.
- Why: offers and goals are time-bound like campaigns, and the brief asks us to persist campaigns, so they should mean something. This also gives campaign-scoped notes a home.
- Amends D1.4: the `offer` field is asked on the same setup screen, but it is stored on the campaign instead of the brand kit.
- Rejected: **one implicit campaign per brand**: simpler, but campaign notes and offers lose their meaning.

## 2026-12-05: Approve = lock the version + download (#4, D2.3)
- Decision: Approve sets `ads.approved_version_id` to the current version and locks the edit controls until Unapprove. Approved ads appear under an Approved filter and can be downloaded as a PNG, alone or as a zip of the campaign's approved ads. No push to Meta. Approval is a direct UI action, not an agent tool.
- Why: R2 found no tool with an approval state. A status plus a file the marketer can take to Ads Manager is what makes it a manager, not just a generator. Approval is a human decision, so the agent can't do it.
- Rejected: **status only** (the user can't take the ads anywhere); **pushing to Meta** (out of scope, needs OAuth and an ad account).
- Consequence for eng: the zip needs a small library, chosen and logged in the eng issue.

## 2026-12-05: Anonymous Supabase sign-in, one workspace per visitor (#4, D2.4)
- Decision: on the first visit the app calls `signInAnonymously()`. Every table has `owner_id = auth.uid()` and RLS policies for select, insert, update and delete on that. `proxy.ts` refreshes the session. Background jobs use the secret key and act only on their job's `owner_id`. There is a spend guard of 60 images per visitor per day.
- Why: reviewers open the same deployed URL, and with one shared user they would see and change each other's brands. Anonymous auth gives each visitor a private workspace with no login screen. Realtime respects RLS, so the browser can subscribe directly.
- Rejected: **one shared demo user with anon read policies**: simplest, but reviewers collide and every brand is public.
- Accepted risk: clearing cookies loses the workspace; anyone can spend Gateway credit up to the cap.

## 2026-12-05: Background jobs: one internal route call per ad, work in `after()`, plus a stale sweep (#4, D2.5)
- Decision (settles the open part of D1.6):
  - The caller inserts a `jobs` row and `POST`s `/api/jobs/run` with `{ jobId }` and a `JOB_SECRET` header.
  - The route claims the job with a conditional update (`queued → running`), schedules the work with `after()` and returns 202.
  - The route sets `maxDuration = 300`, so each ad gets its own invocation and its own 300 s budget.
  - The job keeps a 280 s deadline and needs 125 s left to start any image call.
  - `sweepStaleJobs` marks jobs with no heartbeat for 330 s as failed, so lost work becomes a failed card with Retry.
- Why:
  - The Next.js 16 docs (`node_modules/next/dist/docs/app/guides/background-jobs.md`, `functions/after.md`, `route-segment-config/maxDuration.md`): `after()` runs for up to the route's `maxDuration` and is best-effort.
  - One route call per ad keeps D1.6's point that ads must not share one time limit or wait on each other.
  - 300 s is the Fluid compute default on every Vercel plan and covers generate + OCR + one retry (about 260 s worst case). The S2 typical case is about 40 s.
  - The stale sweep turns `after()`'s failure mode (work lost on crash or deploy) into a visible, retryable state.
- Rejected:
  - **`after()` inside the chat route for the whole batch**: every ad would share the chat request's single time limit, which is what D1.6 set out to avoid.
  - **Workflow SDK / Vercel Workflow**: the Next docs recommend it for work that must finish, and on Vercel it needs no setup. But D1.6 rejected a durable workflow product for a 3-ad batch. `runAdJob` is written as idempotent phases so it can move to `'use step'` later if the sweep fires often.
  - **Fire-and-forget `fetch` without awaiting the 202**: on serverless the request may never be sent.

## 2026-12-05: Image fallback: Nano Banana, once, for new images only (#4, D2.6)
- Decision: if Sunburst refuses a generate/regenerate job or still returns 429/5xx/timeout after the SDK's 2 retries, the job runs the same prompt once on `google/gemini-nano-banana-2.1`. The version records that model, so later edits of that ad use Nano Banana too (D1.5). Edits never fall back. If both fail, the ad fails with a plain reason, plus Retry and Rewrite brief.
- Why: in S2, Nano Banana was never judged the wrong product and never faked empty space. Its weaker safe-band rate (7/10) is what the OCR check catches. A fallback means fewer dead-end cards.
- Rejected: **no fallback** (more failed cards); **Flux as fallback** (text outside the safe band 7/10 and refused 4 Leopard jobs in S2).

## 2026-12-05: OCR check model: Claude Sonnet 5.5 (#4, D2.7)
- Decision: the OCR / safe-band check (D1.1) uses `anthropic/claude-sonnet-5.5`, with `openai/gpt-6-luna` as the text fallback. If both fail, the ad is shown with the warning "Text not checked".
- Why: S2 ran this exact check with Sonnet 5.5 (60/60 strict matches and usable bounding boxes), so it is proven in our pipeline.
- Rejected: **Haiku 5.5** (one fewer model and cheaper, but its OCR and box accuracy weren't tested).

## 2026-12-05: Smaller spec choices (#4, D2.8)
- **Research runs inside the chat tool, not as a background job.** It takes about 60-90 s, within the chat route's 300 s. It streams progress into the chat (preliminary tool results) and writes each step to `brands.research_step`, so a reload still shows progress. `consumeStream()` finishes it if the tab closes. Rejected: a research job (less "streaming done right", and one more moving part).
- **One chat per brand**, stored as `UIMessage` parts in a `json` column (key order kept for prompt caching, R4). Rejected: one chat per campaign (research happens before any campaign exists).
- **No crop step and no image library in v1.** Images are stored at the size the model returns (Sunburst 1088x1920, Nano Banana 1536x2752: both 9:16 within 0.4%). The safe band is computed in fractions. Rejected: adding `sharp` just to trim 8 px.
- **Price text is formatted in code** from Shopify data. The brief model only chooses `show_price` (S3: Carbon corrupted price strings).
- **Each pause uses the AI SDK mechanism it fits** (R4): setup is a no-`execute` tool (the user supplies data), and briefs and standing notes use `toolApproval` (the user approves an action). Brief edits are saved to the database, and `generateAds` reads them after approval.

## 2026-12-05: Session proxy, browser-side anonymous sign-in, typed clients (#28, E1)
- Decision:
  - **`src/proxy.ts`** (deferred in #5 until auth existed) runs on every request except static assets and calls `supabase.auth.getClaims()`, which refreshes an expiring session and writes the new cookies to the request and response. It is the `@supabase/ssr` pattern for Next.js; it signs nobody in.
  - **The browser signs in.** `AnonymousSignIn` (a client component in the root layout) calls `signInAnonymously()` when there is no session, then `router.refresh()`. A module-level promise stops React Strict Mode from creating two users.
  - **Generated DB types are committed** at `src/lib/supabase/database.types.ts`, regenerated with `pnpm db:types` after each migration. All three Supabase clients take the `Database` generic.
  - **`LIMITS` lives in `src/lib/limits.ts`** and `src/lib/config.ts` (server-only) re-exports it, because spec §6 says config is server-only "except the limits the UI shows".
  - **Anonymous sign-ins were switched on with `supabase config push`** from a config file holding only `auth.enable_anonymous_sign_ins` (so no other hosted auth setting changed), and set in `supabase/config.jsonc` for local runs.
- Why:
  - Signing in inside the proxy would make every Supabase sign-in come from a Vercel server IP, so the per-IP rate limit on anonymous sign-ins (§3.5) would be shared by all visitors. It would also create a user for every crawler hit. The browser call keeps the real IP and skips non-JS bots.
  - Committed types make every later slice's queries type-checked with no login or network at build time.
- Rejected: **sign-in in the proxy** (above); **hand-written row types** (drift from the schema); **putting `LIMITS` in a server-only file** (the UI can't import it).

## 2026-12-05: Schema details the spec leaves open (#28, E1)
- `brand_kits` (key `brand_id`) and `campaign_products` (key `campaign_id, product_id`) have no separate `id`; their primary keys are the ones §3.2 gives.
- `ad_versions` and `feedback` are append-only, so they have no `updated_at`. Every other table has one, kept by a `set_updated_at` trigger.
- A trigger sets `ads.status_changed_at` whenever `status` changes, so no writer can forget it.
- Text limits (headline 40, CTA 20, scene 700, …) are enforced in code from `LIMITS`, not as database checks, so there is one source of truth.
- Pointers between rows that may outlive each other (`current_version_id`, `approved_version_id`, `parent_version_id`, `feedback_id`, `result_version_id`) are `on delete set null`; everything under a brand cascades.
- Tables grant select/insert/update/delete to `authenticated` and nothing to `anon` (explicit, not relying on project defaults).
- Indexes: `owner_id` on every table (RLS filters on it), each foreign key the app looks rows up by, and `jobs (status, heartbeat_at)` for the stale sweep.
- Accepted risk: RLS checks a row's own `owner_id`, not that its parent (say `brand_id`) belongs to the same owner. Attaching a row to someone else's brand needs that brand's random UUID, and the row stays invisible to its owner. Rejected: composite `(id, owner_id)` foreign keys on every table (much more schema for a demo).
- Added a scaffold page, `/auth-check`, like `/storage-check`: it shows the visitor's `auth.uid()` and the brands RLS lets them see, to check isolation by hand in two browsers.

## 2026-12-05: Store detection and brand creation details (#29, E2)
- **Detection fetches `/meta.json` and `/products.json?limit=1` in parallel** under one 5 s `AbortSignal.timeout` (spec §1.2, §4.3 step 1). A store counts as Shopify if `meta.json` has `myshopify_domain`, or if `products.json` items have `variants`. Neither request answering at all (DNS, refused, timeout) is "unreachable"; an HTML page or 404 is "not Shopify".
- **A Shopify store whose `/products.json` is empty or closed off** (for example password-protected) shows the empty-catalog message, since the catalog is what we read.
- **`brands.domain` is the host lowercased without `www.`**, so `loopycases.com`, `https://WWW.loopycases.com/collections/all` and a redirect to `www.` are one brand. The duplicate check runs on the typed domain before detection (no network) and again on the post-redirect domain. `store_url` is the https origin after redirects, so later fetches skip the redirect.
- **The URL parser rejects IP literals, `localhost`, single-label and reserved-TLD hosts, ports and credentials.** The server fetches whatever host the user types, so this keeps it off private addresses typed directly. Accepted risk: a public name that resolves or redirects to a private address (no DNS pinning in a demo).
- **`startBrand` also writes the `brand_kits` row with `name` from `/meta.json`** (provenance `scraped`) and the raw `meta.json` in `sources.meta`. Without it the brand card has no name until research finishes. Research (E3) fills in the rest of the kit.
- **The form waits for anonymous sign-in before submitting** (`whenSignedIn()` exported from `anonymous-sign-in.tsx`), so a very fast first-visit submit doesn't reach the server with no session.
- **`fetchCatalog(domain)` is built here, used by E3.** It maps `/products.json` to `products` rows (spec §3.2 rules: first available variant's price, `compare_at_price` only when higher, GIFs dropped, packshot if the image is linked to a variant) but doesn't write them; the research tool upserts.
- **`/brands/[brandId]` is a placeholder** (name, domain, back link) so a new brand has somewhere to land. E3 (#30) replaces it.
- **Brand card counts**: "ready" is `status = ready` and not approved; "approved" is `approved_version_id` set. Last activity is the latest of the brand's `updated_at` and its ads' `status_changed_at`.
- Rejected: **sequential detection** (`meta.json` then `products.json`): up to twice as slow for no gain. **A `brands.name` column**: the spec keeps the name in the kit, with provenance.

## 2026-12-05: Chat shell and research details (#30, E3)
- **AI Elements: keep the copied-in components, add new UI by hand (R4 §6).** The repo already has the (now deprecated) AI Elements `conversation`, `message` and `prompt-input` copied into `src/components/ai-elements/`. Both the old project and the shadcn "AI Elements" patterns are copy-in source that we own, with the same parts, so there is nothing to migrate. Tool cards (research progress) are small hand-written components in `src/components/workspace/`. Rejected: **re-installing from the shadcn patterns now** (churn, same code); **adding the old `Tool` component** (built for a generic input/output dump, not one line per step).
- **`zod` added as a direct dependency** (4.6.7, the version the AI SDK already pulls in). Tool input schemas and the research model's structured output are zod schemas, as in every AI SDK example. Rejected: hand-written JSON Schema via `jsonSchema()` (no inferred types).
- **Firecrawl is called with `fetch`, not its SDK.** One endpoint (`POST /v2/scrape`), one request shape; the S1 spike did the same. The request asks for `markdown` as well as `branding`, `json` and `images`: the markdown is the merchant text that voice sample lines and proof points are quoted from (S3 used it), and costs no extra credits.
- **Text fallback helper** (`src/lib/ai/text.ts`): the primary call runs with `maxRetries: 0`, then the fallback once with `maxRetries: 1`. S3 saw the Gateway answer 429 "No access to this model at this time" for minutes, so the SDK's quick retries would only delay the fallback. It falls back on 429, 5xx, a timeout, no HTTP status at all (dropped connection), and structured output that doesn't match the schema. It does not fall back on other 4xx (bad request, auth): a different model wouldn't fix those. Research uses a 140 s timeout for the primary and 60 s for the fallback, which fits the chat route's 300 s with the catalog and Firecrawl steps.
- **String length limits are not in the research schema.** One over-long one-liner shouldn't throw away the whole kit. Code clips the one-liner at a word boundary (≤ 120) and drops a default CTA over 20 characters or 4 words (it becomes `missing`). Array counts are in the schema (3 adjectives, 3 product picks), per S3. Both models accepted this schema in a test call.
- **Quote check**: proof points and voice sample lines are kept only if their quote (after S3's normalization: case, ®/™, curly quotes, markdown) is in the merchant's own text: the `/meta.json` description or the homepage title, description and markdown. Firecrawl's LLM `json` extraction is given to the model as a hint but is not quotable. A proof point's `source_url` is `<store>/meta.json` or the homepage, whichever text holds the quote.
- **Research's product picks are kept in `brand_kits.sources.suggested_products`** (`[{ product_id, reason }]`) until the setup screen (E4) creates the campaign, along with the model's raw output (`sources.research_output`) and step times (`sources.research_timings`). `sources` already holds raw research inputs. Rejected: a campaign row at research time (spec: Confirm creates it); a new column (a migration for a value that lives until pause 1).
- **Logo candidates**: og:image from our own fetch of the homepage HTML (fallback: Firecrawl's `branding.images.ogImage`), and Firecrawl's `branding.logo` as the header logo. Each is measured from its first 64 KB (PNG, GIF, WebP, JPEG headers; the S1 reader, reimplemented), so E4 can show the "narrower than 200 px" notice. Not done: the logo's own colours (spec §3.2 "plus the logo's own colours"), which needs pixel decoding: #41.
- **How research starts**: a brand is "research pending" when `research_status = researching` and `research_step = detect`. The workspace sends the first chat message ("Research my store, …") when the chat is empty and the brand is pending; the route saves that message before streaming, so a reload doesn't send it again. While the brand is pending, the route forces `researchStore` on step 0 (`prepareStep` → `toolChoice`), so research starts whatever the message says. The tool claims the brand with a conditional update (`detect → catalog`), so two requests can't run it twice. **Retry** (a server action) puts a failed or stale brand back to pending and the chat sends "Please try the research again."; **Fill it in myself** sets `needs_confirmation` with the inferred fields emptied.
- **`researchStore` takes `{ brandId }` as the spec says, but only researches the chat's own brand**: a different id gets a failure result telling the model the right one.
- **Saving the chat when the tab closes**: `result.consumeStream()` (spec §4.1) keeps the model stream going, but the save runs in `toUIMessageStream`'s `onEnd`, which only fires when that UI stream is read to the end. The route tees the UI stream: one copy goes to the browser, the other is drained inside `after()`, so `onEnd` runs even after the browser disconnects. The client sends only its newest message; the server appends it to the stored chat (or replaces a stored message with the same id).
- **A tab that reloads mid-research** shows the stored user message, the live checklist, and a "Research is still running" line in the chat. When the brand row leaves `researching`, the chat fetches the saved messages a few times (1.5 s to 12 s) until the agent's reply is there. Rejected: adding `chat_messages` to Realtime (a spec change and a migration for one edge case).
- **Step times**: a running step shows time since `brands.updated_at` (the trigger moves it on every step change); finished steps show times measured live from Realtime updates, or after a reload the times the tool saved in `sources.research_timings`.
- **Accepted risk**: research fetches the og:image and header logo URLs the store's HTML names, which could point anywhere. Same stance as E2's redirect risk.

## 2026-12-05: Setup screen details (#31, E4)
- **The work panel shows the setup screen from the brand's status, not only from the tool call.** It opens while the brand is `needs_confirmation`, or while a `confirmSetup` call waits for its output (campaign-only). The status changes a moment before the agent's call arrives, and "Fill it in myself" never involves the agent, so keying on the call alone would leave both cases with no screen. The screen isn't remounted when the call arrives, so early edits survive. Rejected: showing it only for a waiting call (Fill it in myself would need an extra agent turn first).
- **The chat state is shared by the chat and the work panel** (`useWorkspaceChat`, called once in `Workspace`), so the panel can find the waiting call and answer it with `addToolOutput`. `useChat` resumes with `sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls` (spec §2.1). Rejected: a second `useChat` with the same id (separate state in `@ai-sdk/react` unless a `Chat` instance is passed around, which is what lifting the hook does more plainly).
- **The Confirm server action also writes `{ campaignId }` into every waiting `confirmSetup` call in the saved chat.** If the user chatted while the screen was open, the waiting call isn't in the newest message: `sendAutomaticallyWhen` only looks at the newest one, and the client sends only its newest message to the server. So the server closes the old calls itself, the browser patches its copy, and sends "I've confirmed the setup." to resume the agent. When the call is in the newest message, `addToolOutput` resumes it as the spec says.
- **For the model only, a waiting `confirmSetup` call followed by later messages gets a placeholder result** ("still open") in the chat route. A tool call with no result before a user message is rejected by the provider. The saved chat is unchanged.
- **Confirm is idempotent and cleans up after itself.** The campaign id is a UUID made when the screen loads, so Retry upserts the same campaign. Writes run campaign → `campaign_products` → kit → brand status; a failure deletes the campaign (cascades to its products), so no half-saved campaign is left. Rejected: a Postgres function for one transaction (a migration and plpgsql for what four writes and one delete cover).
- **Edits are not saved before Confirm; "leaving and coming back" reopens from the saved state** (spec §1.4: "Saving fails: the form keeps the user's edits" implies one save). The logo upload is the exception: it's stored at once and added to `logo.candidates`, so the file isn't lost. Rejected: autosaving drafts (a draft table or kit columns that aren't the confirmed kit).
- **Edited fields are tracked in the browser and sent with Confirm**; their provenance becomes `user`. `voice.avoid` is "Asked" and editing it doesn't flip the voice's badge. Fonts are shown read-only and the action doesn't write them.
- **Logo upload is a server action with `experimental.serverActions.bodySizeLimit: "4mb"`**, files up to 3 MB (PNG, JPEG, WebP, the bucket's types), measured with research's header reader (`imageSize`) and written with the secret key to `{owner_id}/brands/{brand_id}/logo.{ext}` (spec §3.5). The public URL gets `?v=<time>` because a new upload reuses the path. Rejected: a route handler (same limits on Vercel, more code); direct browser upload to Storage (needs an insert policy on `storage.objects`, which #5 kept server-only).
- **Sold-out check**: when the screen opens, `/products/<handle>.js` is fetched for each picked product (5 s each, in parallel); `available: false` or a 404 marks it sold out and is saved to `products.available`. A failed request keeps the stored value. The swap suggestion is the best product in research's ranking (`rankCandidates`) that's in stock and not already picked.
- **The picker can't pick** a product already in the campaign, one that's sold out (by the stored flag), or one with no image (nothing to build an ad from). Products with only lifestyle photos can be picked.
- **"Fill it in myself" starts the campaign from the top 3 of research's ranking**, since research left no picks.
- **A missing or narrow logo**: "narrower than 200 px" uses the measured width; a logo research couldn't measure (often SVG) gets no notice.
- **Campaign-only mode** shows the kit as a summary with "Edit brand", which opens the full brand form; the kit is saved only then. Products start from research's picks; E10 (#37) gives it fresh picks and the New campaign button. The agent opens it when asked for a new campaign on a ready brand.
- **After Confirm the panel shows the campaign** (name, goal, offer, products) with a line that briefs come next. E5 (#32) replaces it with the brief editor.
- **The agent's per-turn brand state lists the saved campaigns** (name, products, goal, offer; newest 5) and the default CTA, and the instructions say to name a confirmed campaign's products from there. In testing, Haiku named research's 3 picks after the user had swapped one, because the tool output is only `{ campaignId }` (spec §4.2). Rejected: returning product titles in the tool output (a spec change for what the state block already gives).

## 2026-12-05: Brief writing and the brief editor details (#32, E5)
- **Generate approves the campaign's saved `proposed` briefs, not a list of ids.** The editor can remove briefs (they become `discarded`), add one (Add angle) and rewrite a failed product (Retry), so what the user approves is "every proposed brief of this campaign" at that moment. A new `writeBriefs` run for a product discards that product's older proposed briefs first, so the proposed set is always what the editor shows.
- **`generateAds` takes `{ campaignId }` only; `briefIds` dropped (spec §4.2 changed).** Approval never used them (spec: "reads the briefs from the database after approval"), and in testing Haiku compared the ids it passed with what was generated after a Retry in the editor and told the user a product had failed when it hadn't. Its output adds `perProduct` (ads per product title) and a one-line `summary` for the same reason. Rejected: keeping `briefIds` and explaining the difference in the instructions (tried twice; the model kept comparing).
- **When a Retry succeeds, the product's entry in the saved `writeBriefs` result is rewritten** (server action for the saved chat, `markProductRetried` for the browser's copy, which is sent back on Generate). Otherwise the history keeps saying the product failed and the agent repeats it.
- **Generate or Cancel on an approval that isn't in the newest chat message** (the user chatted while the editor was open) goes through server actions, `generateFromEditor` / `cancelFromEditor`, that do the same work and close the call in the saved chat, then a short chat message tells the agent. Same reason and shape as E4's Confirm: `sendAutomaticallyWhen` and the newest-message-only transport can't resume an older approval. For the model only, a waiting approval followed by later messages gets a placeholder result, as E4 does for `confirmSetup`. Rejected: blocking the chat while the editor is open (the user should be able to ask for changes there).
- **Add angle: the briefs model writes one brief for the chosen angle (user's decision).** Same prompt, code checks and fallback as the first set, with `angle` set; it takes about 5-10 s and shows as a "Writing…" card. Why: the user picked "Model writes it", so the new brief matches the others in quality and passes the same checks. Rejected: an empty card the user fills in (option B).
- **Brief schema**: `angle` is a `z.enum` of the angles allowed for that call, and the array has `min`/`max` of the count (S3). String lengths are not in the schema (one long headline shouldn't fail the call); code checks them with avoid terms and distinct angles, and asks for one rewrite with the problems listed. After the rewrite, a brief with a repeated or disallowed angle is dropped (the editor can't fix an angle); length and avoid-term misses stay and are flagged red on the card.
- **The brief prompt is S3's, changed for v1**: the image model draws the headline, CTA and price line (spec §4.4), so the scene asks for calm space at the top and lower-middle instead of S3's code-composited bands, and the model only picks `show_price` (the price line is formatted in code and given to it as a fact). Rules from active `rule` notes and avoid terms from `voice.avoid` plus active `avoid` notes (brand-wide or this campaign) are listed as hard rules.
- **Product facts**: one Firecrawl `json` scrape of the product page (description, up to 8 benefits) plus Shopify's `/products/<handle>.js` for image alt text, the `body_html` fallback and the first available variant's image (matched to our packshots by path, for `reference_image_url`). Stored in `products.page_copy` with `source`; a `shopify` copy (Firecrawl failed) is retried on the next run. Timeouts: briefs model 60 s, fallback 45 s.
- **Edits save as the user types**: one debounced (600 ms) server action per brief; Show price saves at once. The server saves over-long text as typed (the user's words are never lost) and Generate checks again on the server. Generate first flushes pending saves and stops if any failed.
- **Daily limit** counts the visitor's `ads` rows created since midnight UTC, until E6 adds image jobs (one queued ad = one image to draw). Over the limit, Generate is disabled with the spec's message, and `generateAds` refuses before creating anything.
- **Totals bar**: "N ads · about 30 s · about $X", cost = N × `pricePerImage` of `MODELS.imageGenerate` × `COST_BUFFER`; time is a flat 30 s because ads render in parallel (D1.6, S2 p50 26 s).
- **"More for <product>" lives on the campaign panel until the ads library (E7, #34)**: it sends "More ads for <product>" to the chat, and the agent calls `writeBriefs` with that product's used angles (from its per-turn state, which now lists each campaign's products with ids, approved and proposed angles, and ad count) as `excludeAngles`.
- **Starting image jobs is a stub** (`startAdJobs` in `src/lib/briefs/generate.ts`): ads stay `queued` until E6 (#33).

## 2026-12-05: One Confirm always resumes from a tool result (#48)
- **When no `confirmSetup` call is waiting in the newest message, the browser adds an answered `confirmSetup` call at the end of the chat** (an assistant message whose id and call id come from the campaign id) instead of sending "I've confirmed the setup." Then `addToolOutput` resumes the agent exactly as on the normal path. Why: after "Fill it in myself", on a brand researched before E4, or when the user chatted while the screen was open, the agent only saw a user message. In testing (loopycases.com, call removed from the saved chat) it then followed its "after researchStore succeeds, call confirmSetup" rule, reopened the screen, and the second Confirm created a second campaign (`loadSetup` makes a new campaign id each time). With a tool result to resume from, it calls `writeBriefs`. This replaces E4's chat-message fallback; the server action still closes older waiting calls in the saved chat. Rejected: only rewording the instructions (the model's choice stays a guess, and it already varied between runs); forcing `writeBriefs` with `toolChoice` on that turn (skips the agent's sentence naming the campaign, and needs a marker on the message for the route to recognise it); having the server action append the call to the saved chat (the browser still needs a message to send to resume the agent).
- **The instructions also say never to call `confirmSetup` with mode `brand_and_campaign` once the brand is `ready`**, a second guard against a duplicate campaign.

## 2026-12-06: Ad generation jobs and the ads library details (#33, E6)
- **`sharp` added as a direct dependency** (0.35.6, the version Next.js already installs for image optimisation, so nothing new is downloaded or bundled). It reads the size and format of what the image model returns (stored as PNG, spec §3.2), turns the Shopify packshot into a JPEG reference (as S2 did), and makes the 720 px JPEG the OCR model reads (S2's setup, 60/60). Without it the OCR call would send a full-size PNG, which for Nano Banana (1536x2752) can pass the vision model's per-image size limit. D2.8 rejected sharp only for a crop step, which v1 still doesn't have. Rejected: sending the raw PNG to OCR (size limit, slower); Supabase image transformations (paid plan feature, one more network hop).
- **Fallback on any Sunburst failure, not only 429/5xx/timeout/refusal.** The spec's rows cover almost every case; the rest (an unexpected 4xx, an empty response) also leave the user with nothing, and the fallback is cheap and runs only if 125 s are left. The card's message is picked from the last error: a refusal gives "The image model declined this brief.", anything else "The image model is busy. Try again in a minute." Refusal = `NoImageGeneratedError` without a 429/5xx cause, a 4xx whose message names moderation or safety, or Nano Banana answering with text only.
- **The image prompt** is S2's arm A prompt made generic (any product, not phone cases), with spec §4.4's contents. Placement is in pixels of the model's own canvas (Sunburst 1088x1920: y 270-1245, 65 px sides; Nano Banana 1536x2752 gets its own numbers), split into a headline area above and a button/price area below, as S2 did in percentages. It also names the kit's heading font ("a bold typeface like Exo 2") as S2 did; the spec's list didn't mention fonts, and models pick their own typeface anyway.
- **OCR is structured output** (`Output.object`, zod schema with per-block boxes in percent) through `generateTextWithFallback("ocr")`, 45 s primary, 30 s fallback. S2's prompt and compare rules (strict match, curly = straight apostrophes, 1-point band tolerance). "Better result" score: exact headline > exact CTA > inside the band. The losing image's file is deleted; only the kept one becomes an `ad_versions` row (spec: one row per image that became visible).
- **`ad_versions.cost_usd` is the job's whole cost** (every image call plus the OCR calls, from `providerMetadata.gateway.cost`), so a retry or fallback shows up in the number. Per-call costs are in `jobs.attempts`. `generateTextWithFallback` now returns `costUsd` for this.
- **`checking_text` on a first draw shows the shimmer with "Checking the text", not the dimmed image (spec §1.6 changed).** The image only becomes visible through an `ad_versions` row, which is written after the check, and the card has no other way to learn the uploaded file's URL. When the ad already has an image (a retry or, later, an edit), it is shown dimmed as the spec says. Rejected: an `ads.preview_url` column (a migration and a second "current image" concept for a few seconds of preview); writing the version before the check (a version that may be replaced by the retry a moment later).
- **The daily cap now counts `jobs`** started since midnight UTC (E5 counted `ads` until jobs existed). Each generate, retry or edit is one job. A job can draw up to 3 images (retry, fallback), so 60 jobs is at most 180 calls, about $10 at Sunburst prices: still a spend guard.
- **Retry** on a failed first draw starts a new `generate` job from the brief as it is now, after the daily-cap check; the card goes back to "Waiting…". On a failed later job (an edit, E7) it reruns that job's kind and input. **Dismiss** (failed with a previous image) puts the ad back to `ready`.
- **Rewrite brief puts a suggested message in the chat box** (unsent), naming the product, angle, headline and failure reason. Spec §4.4 says it "opens the drawer feedback with a suggestion"; the drawer is E7 (#34) and the agent's `regenerateAd` is E8 (#35). Until then the agent can answer it with `writeBriefs` for that product. E7 should point the button at the drawer.
- **Realtime**: one channel for `ads` (`campaign_id=eq.…`, INSERT and UPDATE) and one for `ad_versions` INSERT (`ad_id=in.(…)`, resubscribed when the ad list changes). Each time the `ads` channel reaches SUBSCRIBED the library reloads in full, which covers events missed between the server load and the subscription, and reconnects. A card whose new current version arrived without its INSERT event fetches that one ad.
- **The job route sets the ad to `generating` at the claim**, so the card leaves "Waiting…" as soon as its invocation starts. The ad also moves back from `checking_text` to `generating` for the retry draw, so the timer restarts for the second image.
- **The internal call** uses the incoming request's host (`x-forwarded-host`/`host` and `x-forwarded-proto`), falling back to `VERCEL_URL`. On a protected preview it adds `x-vercel-protection-bypass: $VERCEL_AUTOMATION_BYPASS_SECRET` when that variable is set (spec §5.1, §6.5).
- **The campaign panel became the ads library.** Before any ad exists it shows the campaign's products and what comes next, as the E4/E5 panel did. `loadLatestCampaign` in `setup-actions.ts` is now unused; it is left for #48's session to remove, since that file is theirs right now.

## 2026-12-06: Vercel Protection Bypass for Automation on (#33, E6)

- **Decision**: Protection Bypass for Automation is enabled on the `ploy-ads-manager` Vercel project. Vercel then sets the system env var `VERCEL_AUTOMATION_BYPASS_SECRET` on every deployment, and `src/lib/jobs/start.ts` sends it as `x-vercel-protection-bypass` when a preview calls its own `/api/jobs/run`. It is not in `.env.local` or `.env.example`: Vercel provides it, and locally there is no protection to bypass.
- **Why**: Deployment Protection answers the preview's server-to-server call with a 302 to the Vercel login, so no job could start on a preview. Production is not protected and doesn't need it.
- **Rejected**: turning Deployment Protection off for previews (opens every preview to the public); a hand-made env var holding a copy of the secret (Vercel's own variable stays in step if the secret is regenerated).

## 2026-12-06: Later campaigns and the campaign switcher (#37, E10)
- **The open campaign is a query parameter, `/brands/<id>?campaign=<id>`, set with `history.pushState` and read with `useSearchParams`.** Next.js 16 folds `pushState` into the router (docs: "Native History API"), so the switch is instant, nothing is fetched from the server, and Back returns to the previous campaign. No `campaign` means the newest. An id that isn't this brand's falls back to the newest, in the library and in the agent's state. Rejected: a route segment `/brands/[brandId]/campaigns/[campaignId]` (a second page that renders the same workspace, and a server render per switch for no gain); keeping it in React state only (the issue asks for the URL, and a reload would lose it).
- **Fresh picks for a later campaign are chosen in code, not by a model**: research's picks not in the last campaign first (they keep the research model's reason), then research's code ranking (`rankCandidates`: available, with a packshot, bestseller or new tags, on sale, newest) minus the last campaign's products, with `fallbackReason` as the reason. Only if that runs out do the last campaign's products come back ("where possible"). "Last campaign" is the newest one. Why: instant and free, uses the same ranking research gave the model, and the user swaps anything on the screen anyway. Rejected: asking the research model again (10-30 s and a model call to open a form); excluding every earlier campaign's products (the issue says the last one; a brand with many campaigns would drift to weak products).
- **A later campaign's default name gets a number when taken** ("Loopy · December 2"), so the switcher never shows two campaigns with the same name.
- **New campaign is in the workspace's top header** (the issue's "workspace header") and sends "Start a new campaign." to the chat; the agent calls `confirmSetup` with `campaign_only`, as spec §2.4 says. It is shown once the brand is `ready` and disabled while the agent answers or a pause is open. Rejected: opening the setup screen straight from the button without the agent (spec §2.4 has the agent call it, and the pause must be a tool call to resume from).
- **The switcher is its own small component above the work panel's content** (`campaign-switcher.tsx`), not part of the ads library, so it also shows (disabled) over the brief editor and the "writing briefs" state, and the library file (shared with E7) changes little. The library's "Campaign / name" heading became screen-reader-only, since the switcher shows the name.
- **Switcher counts follow Realtime**: one more `ads` channel, filtered to the open campaign, reloads the list (debounced 500 ms) on any change and on (re)subscribe. In testing, counts read only on chat changes stayed at "9 rendering" after every card was ready, and after switching back they missed what happened meanwhile. Rejected: lifting the library's data up to the workspace to derive counts (moves E6/E7's hook out of the library for one line of text); polling.
- **The agent learns the open campaign from each chat request** (`campaignId` in the body, read from the URL at send time). The route adds "Open campaign" with its ads (id, product, angle, headline, status or approved) to the per-turn state (spec §4.1), and the instructions say "this campaign", "these ads" and "More for X" mean the open one. The saved-campaigns list (newest 5) stays for naming campaigns and products after Confirm.
- **A pause for another campaign opens it**: when a `generateAds` approval waits for a campaign other than the open one, the URL switches to it (`replaceState`), so its ads show when the editor closes. Confirm opens the new campaign (`pushState`).
- **Campaign-scoped notes needed no change here**: `loadBriefContext` (briefs) and `loadJobContext` (images) already take brand-wide notes plus only those whose `campaign_id` is the campaign being worked on. E9 (#36) must save a campaign note with the open campaign's id (it is in the agent's state as "Open campaign").
- **Removed `loadLatestCampaign`** from `setup-actions.ts`, unused since E6 (E6's decision left it for later).

## 2026-12-06: Ad drawer, edits, versions, approve and download details (#34, E7)
- **Zip library: `fflate`** (0.8.3). The "Download approved (.zip)" route (`GET /api/campaigns/[campaignId]/approved`) builds the zip in memory with `zipSync`, storing the PNGs uncompressed (level 0; they are already compressed). fflate has no dependencies, is small, and ships its own TypeScript types. Rejected: `jszip` (larger, and its async API buys nothing for one in-memory zip); `archiver` (streams and Node-only native-ish deps; a campaign zip is a few MB at most, so streaming buys nothing).
- **An edit's brief snapshot is the current version's, with the change applied**, not the brief row. So the text check expects what the edited image should show, even if the brief was rewritten since (E8 regenerate). The job's input also carries `feedback_id` (spec §3.2's `jobs.input` listed `instruction`, `brief_snapshot`, `source_version_id`), so the new version points back to its feedback row.
- **The brief follows the version the ad shows.** A successful edit writes the snapshot's headline and CTA back to the brief; Restore writes the restored version's headline, CTA, scene and price switch back. Without this, the card's headline, the drawer fields and the agent would read text the image no longer has. Rejected: reading the card's headline from the current version's snapshot (two sources of "the headline" and a bigger library query).
- **Restore recomputes `ads.warning` from that version's stored OCR result** ("Text not checked" if it wasn't checked), so a restored version shows its own warning, not the last one's.
- **Edit instruction wording.** The stored instruction (also `feedback.text` for a field edit) is `Change only the headline to "…"` (CTA: `Change only the button text to "…"`), with double quotes instead of the spec's single ones because headlines often hold an apostrophe. The prompt sent is S2's text-edit prompt made generic: the instruction, "same font, colour, size and style", "keep the product, scene, lighting, colours, layout and everything else exactly the same", the full text the image must show after the edit, and the safe band in that model's pixels.
- **Edits run on the stored PNG of the current version**, sent as `image/png` (the generate reference stays a JPEG). Model = that version's `model` (`imageEditCrossModel` stays null), no fallback; a refusal says "The image model declined this edit." The OCR check and its one retry run as for generation, the retry editing the same source image.
- **An edit can start from `ready` or from `failed` with an image**, and claims the ad by moving it to `generating` with a conditional update (not approved, same current version), so two clicks can't start two jobs. Approve needs `ready`: on a failed edit the user first Retries or Dismisses.
- **"Fix text placement" builds its instruction from the current version's OCR result**: "make the headline read exactly …", "make the button read exactly …" and/or "move the text into the safe area…", whichever missed. With "Text not checked" there is nothing specific to fix, so the banner shows without the button.
- **Clicking a card opens the drawer.** E8 makes the drawer's feedback box attach the ad as a chip with `metadata.adId` (spec §2.2). Until then the box sends a plain chat message that names the product, angle and headline. **Rewrite brief now opens the drawer with that box prefilled** ("…Rewrite the brief with a different scene: "), as spec §4.4 says; E6's put-it-in-the-chat-box path is gone.
- **The drawer is the existing Radix `Dialog` styled as a right-hand sheet** (full screen under the `sm` breakpoint), not a new Sheet component.
- **The safe-band toggle** shades what Meta's top bar, bottom buttons and side margins cover and draws a dashed outline of the band, with the fractions from `SAFE_BAND` sent by the server (config.ts is server-only).
- **PNG download** uses Supabase Storage's `?download=<name>` parameter on the public URL, which makes Storage send `Content-Disposition: attachment` (the `download` attribute alone is ignored for cross-origin links).

## 2026-12-06: Feedback routing details (#35, E8)
- **Clicking a card both opens its drawer (E7) and attaches it as a chip** in the chat input ("Loopy Leopard · Problem-solution", with × to detach). Spec §1.7 says a click opens the drawer and §2.2 says a click attaches the ad; doing both satisfies each, and the chip makes it visible which ad the next message is about. The chip clears once a message is sent. The drawer's Feedback box sends its text with the ad attached and switches phones to the chat tab. Rejected: a separate "Ask about this" button (one more control for the same intent); attaching only from the drawer (spec says a card click attaches).
- **Message metadata is `{ adId, adLabel }`**, validated on the server with a zod `metadataSchema`. `adLabel` only redraws the chip on the sent message; the server reads the ad itself by `adId` (RLS, plus a check that it belongs to this brand) and adds its brief and current version to that turn's instructions. A resumed turn (an `askUser` answer) uses the latest user message's ad.
- **`editAd` takes optional `headline` and `cta`** (spec §4.2 listed `{ adId, instruction, feedbackText? }`). An edit that changes the text must put the new text in the job's brief snapshot, or the OCR check expects the old words and "fixes" the edit back. They are checked like the drawer's fields (limits, avoid list) before anything starts. Spec §4.2 updated.
- **`editAd.feedbackText` is required** (spec had it optional). In testing the agent left it out every time, so the `feedback` row and the version label held the model's instruction ("Change only the light to…") instead of what the user said ("make them all warmer"). E9's standing notes read these rows, so they should hold the user's words.
- **A regenerate's rewritten brief is written to the brief row when its image is saved**, not when the job starts (the issue said "the brief is updated, then a regenerate job runs"). Same rule as E7: the brief follows the version the ad shows. A failed regenerate leaves the old image with the old brief; Retry reruns the job with the rewritten brief, because Retry now reruns any non-`generate` last job (it used to rerun only when the ad had an image). Rejected: updating the row first (a failed job then shows a headline the image doesn't have).
- **The brief rewrite** (`src/lib/briefs/rewrite.ts`) reuses brief writing's prompt and checks with a different closing task: the current brief plus the feedback, "change what the feedback asks for, keep the rest". Any allowed angle is accepted, so "lead with the sale" can move an ad to `offer`. One rewrite on a failed check; if it still fails (over a limit, an avoid term) no job starts, the ad is unchanged, and the agent says the rewrite failed.
- **Regenerate works on a failed first draw too** (no image yet), which is what "Rewrite brief" on a failed card leads to. Such an ad goes back to "Waiting…"; one with an image keeps it under "Updating…".
- **`clarify` rows**: when the user's message has an attached ad and the agent answers with `askUser`, the message is stored in `feedback` with route `clarify`. The edit or regenerate that follows the answer gets its own row (`edit`/`regenerate`) that its version links to. Feedback without an attached ad that ends in a question is not stored (no ad to attach it to).
- **Multi-ad feedback** is prompt-driven: the agent confirms the count with `askUser`, then calls `editAd` once per ad in one step; each call stores its own `feedback` row. Approved and updating ads are skipped (the tools refuse them anyway).
- **Rules ("never…") wait for E9**: until `proposeStandingNote` exists, the agent says saving rules isn't available yet and offers to fix the current ads.
- **No new libraries.**

## 2026-12-06: Standing notes details (#36, E9)
- **`proposeStandingNote` takes `campaignId` and no `feedbackId` (spec §4.2 changed).** The agent never sees feedback ids (no tool returns one), so it couldn't fill `feedbackId`. Instead, when the note is saved, the server stores the user's message that led to it in `feedback` with route `standing_note` (the enum already had it) and sets the note's `feedback_id`; `feedback.campaign_id` is required, so this happens when a campaign is known (the note's, the attached ad's, or the open one). `campaignId` is the open campaign's id from the agent's state (E10's hand-over); if the agent leaves it out on a campaign note, the open campaign from the request is used. Rejected: having the agent pass the user's words (E8 found it drops optional text fields); returning feedback ids from editAd/regenerateAd (a rule usually arrives without an edit).
- **Output `{ ok, noteId, scopeLabel, appliesTo }`** (spec had `{ noteId }`): the card shows the scope with the campaign's name and the spec's "Applies to new briefs and images…" line from the result, and a failed save says why. A note that is already active (same kind, scope and text in any case) isn't saved twice; its id comes back.
- **A campaign `avoid` note is the campaign's avoid list by itself** (spec §3.2: "applied as a campaign-level avoid"). Brief writing already reads active avoid notes for the campaign (E5), so no column was added to `campaigns`. Brand-wide avoid notes are also copied into `brand_kits.voice.avoid`, as the spec says.
- **Archiving a brand-wide avoid note removes the word from `voice.avoid`** (unless another active brand-wide avoid note has it). Otherwise Archive would do nothing, because brief writing reads `voice.avoid` too. If the user had typed the same word into the setup screen's avoid list before, archiving removes it as well; they can add it back there. Rejected: leaving `voice.avoid` alone (archive has no effect).
- **The Notes list is a work-panel view opened by a Notes button in the workspace header**, titled "Brand → Notes", and the same list sits under Brand in the setup screen once any note exists. The setup screen itself can't be reopened after Confirm without starting a campaign (it is pause 1, a tool call), so "reachable from the workspace header" is the list on its own. Rejected: a header button that reopens the whole setup screen (a new mode of pause 1 with its own save, out of scope).
- **The card's buttons also work after the user typed past it**, through a server action (`answerNoteFromChat`) that saves the note and closes the call in the saved chat, then a short chat message tells the agent. Same reason and shape as E5's Generate path. Only cards in the newest message holding a note call take a click, so a proposal the agent replaced (after "only this campaign") can't be saved by mistake.
- **The agent's per-turn state lists the active notes**, so it doesn't propose a note twice and can answer "what notes do I have?".
- **Edits don't get the rule notes**: E7's edit prompt changes only what the instruction names, and a rule like "no dark backgrounds" would invite the model to repaint the scene. Generate and regenerate draws get them under "Rules (always follow)" (E6).
- **No new libraries.**


## 2026-12-06: Bug bash v1 (drawer and safe area)
- **The text-placement warning holds its own fix and check.** "Fix text placement" and a "Show / Hide safe area" link sit inside the warning, replacing the sentence that pointed at the toggle. The toggle under the image stays, so any ad can be checked (spec §1.7). Rejected: showing the check only with the warning (OCR can miss text, and a reviewer may want to check a clean ad).
- **A `/safe-area` explainer page for marketers**, linked from the drawer ("What's the safe area?", opens in a new tab so the drawer keeps its state). It explains the band with two drawn examples (inside vs covered, Instagram Reels controls on top, toggleable), the numbers read from `SAFE_BAND`, copy and CTA placement tips, other platforms (YouTube Shorts, TikTok) and source links. Evidence: `docs/research/safe-zones.md`. A page in the app rather than an external doc so it ships with the product and can't drift from the band the OCR check uses. The phone mock is drawn with divs and lucide icons, no screenshots of Instagram. No new libraries.
- **New campaign opens the setup screen in the browser, not through the agent (spec §2.4 changed).** Before, the button sent "Start a new campaign." and waited for the agent to call `confirmSetup`: about 8 seconds of "Thinking…" with nothing on the right, and nothing at all if the reply went wrong (reported as "New campaign doesn't open"; a saved chat showed the call arriving, so the click itself wasn't lost). Now the screen opens on click and has Cancel. Confirm opens the new campaign and sends a user message naming it, and the agent writes its briefs. Rejected: injecting a `confirmSetup` call and its result (the #48 path). In testing the agent read it as a call it made unasked ("I made a mistake: I opened a new campaign setup without you asking"). Also rejected: a message without the campaign's name. With an older campaign still waiting in the chat, the agent wrote briefs for the wrong one.
- **Download PNG moved next to Approve; the safe-area toggle under the image became quiet text.** They had equal weight as outline buttons under the image, though one is a review aid and the other is the "done" action. Download sits beside Approve / Unapprove (available before approval too, for sharing drafts), mirroring the library's "Download approved (.zip)". Rejected: download only in the Approved banner (blocks drafts), an icon in the drawer header (easy to miss), per-version download (harder for the common case), the safe-area toggle on the image corner (covers the top strip it reveals).

## 2026-12-06: Ploy-native look and the safe-area preview (#57, R6)
Naman's answers to the four open questions in `docs/research/ui-craft.md` §6. Nothing is built yet: each lands through its own eng issue, and the safe-band change updates `spec.md` §6.3 in that PR.
- **A condensed heavy display face, Archivo at `wdth` 62 and weight 800, uppercase, for the home hero and empty states only.** It loads through `next/font/google`, which is already in use, so there's no new npm package. A heavy condensed display face is what makes Ploy's pages read as Ploy (R1), and Archivo gives that feel without using Ploy's own font, FK Screamer. Pause titles and working headings stay Geist semibold with tight tracking, as in Ploy's own working UI. Rejected: Geist only (clean but generic); also using it for the pause titles (too loud for a working screen); Anton (one weight only); Geist 900 (not condensed, reads as Vercel).
- **Grey canvas: `--background` ≈ `#f4f4f4`, with white cards and a white chat pane.** These are Ploy's own page and surface colours. The grey separates the chat from the work panel without a heavy line, and white ad edges stand out against it. With it come `#212121` ink, a black offset focus ring, and pastel status pills with dark text: check (yellow), missing (pink), approved (green), you (blue). The pastel hues are our own, close to Ploy's but not copied, and the chrome stays monochrome so the ads carry the colour. Rejected: all-white (today's stock shadcn theme, generic).
- **Story preview next to the safe area.** The control under the drawer's image becomes three quiet text options: Off · Safe area · Story preview. Story preview is a schematic Stories/Reels mock-up drawn with divs and lucide icons: progress bars, the brand's logo and name with "Sponsored", a CTA pill with the brand's default CTA, and the Reels side buttons. It uses no Instagram logos or screenshots, like `/safe-area`. Safe area still turns on by itself when an ad has a placement warning. Why: the dashed band explains *why* an ad is flagged, and the mock-up shows *what the customer will see*, which a marketer reads at a glance. We found no evidence either way, and it is cheap to build. Rejected: dashed band only.
- **`SAFE_BAND` keeps text out of the Reels side buttons.** On Reels the like, comment and share buttons cover x ≥ 853 from y = 1152 on 1080×1920 ([Adkit](https://adkit.so/tools/safe-zones/meta)). That overlaps the lower-right corner of today's band (x 65-1015, y 269-1248). So the band gains a rail exclusion: no text in x ≥ 0.79 for y ≥ 0.60. The image prompt, the OCR placement check, the drawer overlay and `/safe-area` all read the same config. Rejected: drawing the rail in Story preview without enforcing it (an ad could pass the check and still be covered); ignoring it for v1.

## 2026-12-06: Ploy-native theme (#62)
- **Tokens live in `globals.css` only.** The grey canvas, `#212121` ink, `#555` secondary text, ink focus ring, and four status pairs (`--status-check|missing|ok|info` plus `-foreground`) are mapped in `@theme inline` as `bg-status-*` / `text-status-*`. A `--shadow-card` token gives `shadow-card`. White surfaces (cards, chat pane, header, sticky footers, inputs) use `bg-card`; the work panel sits on the grey `bg-background`. `--muted`/`--secondary`/`--accent` darken to `oklch(0.94 0 0)` so hover and skeleton fills still show on the grey canvas. Rejected: per-component colour overrides (they drift).
- **Two `@utility` classes for type roles**: `eyebrow` (11 px semibold caps at 64% ink, which passes 4.5:1 on the grey) and `font-display` (Archivo at `font-stretch: 62%`, weight 800, caps, `leading-[0.9]`). Archivo loads with `next/font/google` and its `wdth` axis; no npm package.
- **Badge gets status variants** (`check`, `missing`, `ok`, `info`, `quiet`), and **Button gets a `pill` size** for the one primary action per pause (Confirm, Generate, Approve) and the home "Make ads".
- **shadcn copy-in components added for the R6 series** (#62–#70): `badge`, `tabs`, `skeleton`, `toggle-group` (+ `toggle`), `scroll-area`, `progress`, `collapsible`, `switch`, `kbd`. All build on the `radix-ui` package we already have; `package.json` is unchanged. Rejected: `sonner` and `resizable`, which each add a package (R6 §4).

## 2026-12-06: Ad drawer is a non-modal panel over the work panel (#64)
- **Decision:** The drawer is a plain `role="dialog" aria-modal="false"` panel fixed over the work panel only (below the header, right of the 400 px chat; full screen on phones). It is not a Radix Dialog.
  - Esc or × closes it. Approve and Download sit in a footer that doesn't scroll.
  - An approved ad shows "✓ Approved vN" and locked fields, with "Unapprove to edit".
  - The attached ad gets a thumbnail in the chat chip and an ink ring in the grid. Esc in the chat box detaches it.
- **Why:** Spec §1.1 and §1.7 already say the drawer covers the work panel. The modal blocked the chat, so the agent's reply to "Send to the agent" couldn't be watched (R6 §2.4).
- **Rejected:** Radix Dialog with `modal={false}`. It still portals to the body and fights the pane layout, and it adds nothing a fixed panel and an Esc handler don't.

## 2026-12-06: Ads grid and version strip (#65)
- **Decision:**
  - The ads grid is `repeat(auto-fill, minmax(168px, 1fr))`, so a card never gets too narrow for its state pill.
  - Product headers are sticky, with counts ("2 ready · 1 approved") and More.
  - Under each card go the angle pill and one status pill. The headline is already on the image, so it moves to the card's accessible name only.
  - Drawing cards get a CSS `sweep` utility (named so it doesn't merge with shadcn's own text `shimmer`, which clips text) (a diagonal sweep, still under reduced motion) and a centred no-wrap pill ("Drawing · 0:14", "usually about 30 s"). Queued cards use `Skeleton`.
  - The filters are a `ToggleGroup` that scrolls sideways on phones.
  - The drawer's versions are a horizontal `ScrollArea` of 56×100 thumbnails, each with a kind icon and a tooltip with the change. Clicking one shows it in the big image first ("Viewing v1 · Restore · Back to current"). Restore is no longer a button on every thumbnail.
- **Why:** R6 §3.4 and §3.5. The old pills wrapped on narrow cards, the headline was printed twice, and Restore was one click with no look first.
- **Rejected:** a JS animation library for the shimmer. A CSS keyframe does it.

## 2026-12-06: Setup screen reads at a glance (#66)
- **Decision:**
  - A summary bar, "6 to check · 1 missing". Each count jumps to the next field with that badge, scrolling the work panel only.
  - Inferred and missing fields get a 2 px status rule plus their badge, in place of full amber and pink tints.
  - The brand fields go two-up (look on the left, words on the right) through a container query on the setup panel (`@container`, `@4xl:`), not a viewport breakpoint, because the chat takes 400 px of the window.
  - Logo candidates show on a checkerboard and on the brand background, with a "small" note under 200 px.
  - Font names are set in their own face.
  - "Left out of your brand" shows two items, with the rest behind a `Collapsible`.
  - Campaign products are compact rows, not tall cards.
- **Why:** R6 §3.2. Tints on half the fields made everything look urgent, and the form was one long column even on wide screens.
- **Rejected:** a viewport `lg:` split. At 1024 px the work panel is only about 620 px wide.

## 2026-12-06: Brief cards read like the ad (#67)
- **Decision:**
  - Each brief card reads top to bottom like the ad. The angle pill, then the headline edited in place in the title style (a borderless one-row `Textarea` that shows its border on hover and focus), then the CTA as an ink pill input sized to its text (`field-sizing: content`).
  - The price is a shadcn `Switch`. The scene is a two-line preview behind "Edit scene", and a scene error opens it.
  - A field's problem replaces its counter instead of adding a line.
  - One product's briefs sit in a `minmax(260px, 1fr)` grid.
  - Generate shows a `⌘↵` `Kbd`, and ⌘↵ or Ctrl+Enter anywhere in the editor generates.
- **Why:** R6 §3.3. Three stacked labelled inputs per brief read like a form, not an ad, and three angles took three screens.
- **Rejected:** a rendered mock ad as the editor. It is too close to the real render and would set the wrong expectations.

## 2026-12-06: Research wait shows progress and results (#68)
- **Decision:**
  - The research panel shows the total elapsed time against "usually about 1:10", with a determinate `Progress` bar for steps done out of 5.
  - Finished steps show what they found: product photos after the catalog, swatches and font names (in their own faces) once the kit is saved, and the one-liner. These are plain reads when a step passes, not Realtime, because the tables aren't published and one read per step is enough.
  - A skipped branding step is a yellow "Skipped" pill, not error grey.
  - The tab title reads "Researching… · domain" while research runs.
- **Why:** R6 §3.1. A minute of spinners with no sense of "how long" or "what did it find" is the slowest-feeling part of the app.
- **Rejected:** writing colours and fonts to the kit at the branding step so they could show mid-run. That changes the research pipeline's save order for a cosmetic gain.

## 2026-12-06: Story preview and the rail, as built (#69)
- **Decision:** This implements the 2026-12-06 R6 decision above.
  - `SAFE_BAND.rail = { x: 0.79, y: 0.6 }`. `safeBandPx` returns `railX` and `railY`, and one sentence of prompt text covers both generate and edit.
  - The OCR check adds an `out_of_band: "rail"` value with its own warning.
  - The drawer's overlay is one of Off, Safe area and Story preview. Story preview's brand name, logo and default CTA come from `loadAdDetail`.
- **Why:** As decided. Each place reads the same config, so they can't drift.
- **Rejected:** a separate `RAIL` constant. Keeping it inside `SAFE_BAND` means every reader of the band sees it.

## 2026-12-06: Pauses pull the eye to the panel; phone tabs are shadcn Tabs (#70)
- **Decision:**
  - When a pause opens (setup or briefs), the work panel scrolls to its top and its edge pulses once. This is one Web Animations `animate()` call on an inset box-shadow, skipped under `prefers-reduced-motion`.
  - The panels carry a "Step n of 3 · Your input" eyebrow.
  - The chat placeholder becomes "Or tell the agent what to change…".
  - The chat cards' **Review →** shows on every width and runs the same focus.
  - On phones, shadcn `Tabs` replace the hand-rolled buttons. Both `TabsContent` panes use `forceMount`, so the chat keeps streaming while hidden. A dot marks Ads while a pause waits there.
  - The header stays on one line: the back link is an icon, the name truncates, and New campaign is a + icon.
- **Why:** R6 §2.3. When the agent paused, nothing moved on screen, and on phones the Ads tab gave no hint that it was waiting.
- **Rejected:** a CSS class toggled for the pulse. Replaying it needs a remount or a class dance; `animate()` replays on every call and needs no stylesheet.

## 2026-12-06: R7 D1, navigation: brand-level tabs and New campaign on Home (docs/research/organization-ux.md)
- **Decision:**
  - Each brand card on Home gets a **New campaign** button and links to its 3 latest campaigns.
  - In the brand workspace, the work panel gets three tabs: **Campaigns** (today's switcher), **Approved** (approved ads from every campaign) and **Brand kit** (view and edit).
  - The chat stays on the left, and there is still one chat per brand.
  - No new routes: the tab goes in the URL (`?view=approved|kit`), the way `?campaign=` does.
  - A returning user lands on Home, and one click opens the newest campaign.
- **Why:** R7 §1.4. Today approved ads can only be found campaign by campaign, and the kit can only be opened from inside a new campaign. Comparable tools put the kit and the outputs inside the brand (Pencil, AdCreative.ai).
- **Rejected:**
  - Approved ads and the kit as header buttons, like Notes. That would mean fewer layers, but two more toggles that each hide the campaign.
  - Separate routes per view. They would lose the chat beside the work.

## 2026-12-06: R7 D2, new-campaign flow skips the brand once the kit is approved (docs/research/organization-ux.md)
- **Decision:**
  - **First-ever brand:** URL → research → brand check and first campaign together, as today. Confirm approves the kit.
  - **Approved kit:** New campaign (on the Home card or in the workspace header) opens a screen with **no Brand section**. It shows a "New campaign" heading, one line "Using <name> kit · approved <date> · Edit", then name, goal, offer and products.
    - There is no "Step 1 of 3" eyebrow on this screen.
    - Edit opens the Brand kit tab.
  - **Kit never approved:** the Home card shows **Finish setup**, which opens the brand check and first campaign without re-running research. New campaign leads there too, with "Approve your brand kit first. You'll only do this once."
  - Which screen opens is decided on the server from the kit's state, never from the mode the agent passes to `confirmSetup`.
- **Why:** R7 §1.3. The campaign-only screen reused the first-run eyebrow and put the Brand section first, so it read as the brand step again. Separately, the agent's chosen mode could open the full kit editor on a ready brand.
- **Rejected:** keeping the read-only summary card at the top of the new-campaign screen. It is the main reason the screen looks like the brand step. The header chip (D3) keeps the kit visible instead.

## 2026-12-06: R7 D3, the kit is a header chip and a Brand kit tab (docs/research/organization-ux.md)
- **Decision:**
  - The workspace header always shows a kit chip: logo, name and 3 swatches. On phones it is just the logo.
  - Clicking the chip opens the Brand kit tab (D1), where the kit is viewed and edited.
  - The new-campaign screen carries only the one "Using <name> kit · approved <date> · Edit" line (D2).
  - In chat, the agent doesn't bring up the kit unless the user asks.
- **Why:** R7 Step 2. Tools that apply the kit automatically show that it is on, without making people re-pick or re-read it (Pencil). A chip keeps the kit one click away on every screen.
- **Rejected:**
  - The collapsed summary card at the top of the setup screen: it reads as a step (R7 §1.3 cause 1).
  - A persistent third column: it doesn't fit next to the 400 px chat at 1280 px, or on phones.

## 2026-12-06: R7 D4, kit edits apply to future work, a timestamp instead of versions (docs/research/organization-ux.md)
- **Decision:**
  - A saved kit edit applies to future briefs, renders, edits and regenerations. The kit is already read live, so no generation code changes for this.
  - Approved ads never change. They stay locked, and `ad_versions.prompt` records exactly what made them.
  - After a save, one line offers "N ready ads were made with the old kit. Regenerate them?" as an explicit button. It skips approved ads.
  - Ready ad cards made before the edit get a small "older kit" label.
  - New column `brand_kits.kit_updated_at`. An ad version is "older kit" when its `created_at` is before that time. There is no kit versioning table.
- **Why:** R7 Step 2. Old work stays as made, and the user decides whether to bring it up to date. Canva's manual re-apply and Adobe's partial auto-apply are the patterns to avoid. The stored prompt already answers "what made this ad".
- **Rejected:**
  - Regenerating existing ads automatically. It spends image calls without asking and changes ads the user may have liked.
  - A `kit_snapshot jsonb` per version, or a versions table. It would allow a "what changed" diff and kit rollback, but neither is needed now.

## 2026-12-06: R7 D5, no campaign-level kit overrides for now (docs/research/organization-ux.md)
- **Decision:**
  - No per-campaign tone or colour override.
  - A campaign that needs a different tone uses a campaign-scoped standing note (spec §2.3). The kit stays as it is.
- **Why:**
  - Notes already change every brief and image in one campaign without touching the kit.
  - Kit colours are guidance to the image model, not exact paint, so a per-campaign accent wouldn't reliably show.
  - Override fields would put brand fields back on the new-campaign screen, which D2 removed.
- **Rejected:** `campaigns.overrides jsonb`, merged into brief writing and the image job. It is the usual seasonal-campaign need; reconsider if notes prove too hidden.

## 2026-12-06: R7 D6, staleness: auto catalog sync, brand refresh only on request (docs/research/organization-ux.md)
- **Decision:**
  - **Catalog** (Shopify `products.json`, no Firecrawl, no model):
    - When the new-campaign screen opens and `brands.catalog_synced_at` is over 24 h old, the catalog is re-read in the background.
    - The products section shows "Catalog checked <time>". New products join the picker.
    - Products already picked stay picked. A price change or sell-out is flagged, not swapped.
  - **Brand details** (Firecrawl plus the research model) are never refreshed automatically.
    - They refresh only from Brand kit → **Refresh from site**, which shows a per-field diff to accept.
    - Fields with provenance `user` are never overwritten.
- **Why:** R7 §1.5. Today the catalog is read once and only the 3 picks get a stock check, so prices and new products go stale. Brand research is expensive and rarely changes. Silent overwrite on re-scan is a pattern to avoid (Canva's Brand Kit Builder).
- **Rejected:**
  - A manual-only catalog refresh. It is more predictable but easy to forget, and the sync is free.
  - Re-running full research per campaign. It costs Firecrawl and the flagship model for details that rarely change.

## 2026-12-06: R7 D7, approved ads: per-campaign filter plus a brand-wide Approved tab (docs/research/organization-ux.md)
- **Decision:**
  - The per-campaign Approved filter and the per-campaign zip stay.
  - A new brand-wide **Approved** tab (D1):
    - filters by campaign, product and angle
    - cards show ✓, the campaign and the approved version
    - downloads one ad, a selection, or all as a zip
    - clicking a card opens the existing drawer
    - **Iterate in chat** opens the ad's campaign with the ad attached to the chat box
  - Approved ads stay locked. Iterating means "Make a variation" (a new ad from the same brief) or Unapprove first.
  - There is no library across brands.
- **Why:** R7 §1.4. Today an approved ad can only be found by knowing its campaign. Approval lives on the asset, and one library with filters beats copying into folders (Pencil, Canva stars).
- **Rejected:**
  - Brand-wide only, with the per-campaign filter dropped. It is simpler, but it removes a filter used mid-review and the natural per-campaign export.
  - A library across brands. Ads from different brands are almost never wanted together.

## 2026-12-06: R7 D8, status model: an explicit kit state and a campaign archive (docs/research/organization-ux.md)
- **Decision:**
  - **Brand kit:** new enum `kit_status` (`draft`, `approved`).
    - draft → approved on the first Confirm.
    - An edit keeps it approved and bumps `kit_updated_at`.
    - It never returns to draft. `confirmed_at` stays as the time of first approval.
  - **Campaign:** `archived_at` (null = active), active ↔ archived. Archiving only hides it from the switcher and the Home links; its ads stay in the Approved tab.
  - **Brand research status, brief, ad, ad approval and versions:** unchanged. `research_status` now means only "where research is".
- **Why:** R7 §1.1 and §1.3 cause 4. "Kit approved" was inferred from a research status, and `confirmed_at` was never read. One explicit state lets the server, the Home card and the agent all ask the same question.
- **Rejected:** treating `confirmed_at is not null` as approved. It means one column fewer, but an enum leaves room for a later `needs_review` (after Refresh from site) without reusing a timestamp as a flag.

## 2026-12-06: R7 D9, the server decides the setup mode; the agent sees the kit's status (docs/research/organization-ux.md)
- **Decision:**
  - The brand state block gets one line: "Brand kit: <approved|draft> <date>, last edited <date>".
  - `confirmSetup` drops its `mode` input. The server and the work panel open the brand check while `kit_status = 'draft'`, and the campaign-only screen once it is `approved`. The prompt rule about modes is removed.
  - No extra kit text goes into the chat prompt. `writeBriefs` and the jobs read the kit from the database.
  - Pauses stay:
    - campaign setup (products, offer), without a brand section
    - briefs (pause 2)
    - standing-note approval
  - The agent never edits the kit. Kit change requests in chat point to the Brand kit tab.
- **Why:** R7 §1.3 cause 3. The rule was only in the prompt, and the client trusted the model's mode, so the full kit editor could reopen on a ready brand.
- **Rejected:** a compact kit summary (voice, CTA, colours) in every turn's state. It costs about 80 tokens a turn. It is a cheap add-on if the agent needs to answer kit questions later.

## 2026-12-06: R7 D10, multiple brands stay; "Save your work" email linking replaces the research cache (docs/research/organization-ux.md)
- **Decision:**
  - **Multiple brands per user stay** (already supported: unique owner plus domain). Home is the brand switcher. Cut: a switcher inside the workspace, teams, shared workspaces.
  - **"Save your work":** the anonymous user can link an email address, so the same workspace opens on any browser.
    - Linking uses Supabase `updateUser({ email })` on the anonymous user, then the confirmation link. The `auth.uid()` doesn't change, so every row and RLS policy keeps working with no data migration.
    - Signing in on another browser uses a magic link (`signInWithOtp`, `shouldCreateUser: false`). The anonymous session that browser had is replaced. If it owns brands, the user is warned first.
    - This moves "linking an email to the anonymous user" out of spec §7.
  - **No shared research cache now.** A new user for the same store still runs research. A follow-up issue holds the idea.
- **Why:** R7 §1.3 cause 2. With anonymous auth, "set up once" lasted only as long as the cookie. A new browser meant a new user, so research and the brand check ran again. Only a lasting identity fixes the repeated step; a cache only fixes the spend.
- **Rejected:**
  - A 7-day research cache by domain shared across users. It saves Firecrawl and model spend but not the repeated approval, and it would be the app's first data path between users.
  - Password accounts. Magic links need no password UI and fit "no login screen".
- **Needs:** email delivery. Supabase's built-in SMTP is rate-limited and meant for testing, so production needs a custom SMTP provider set in Supabase Auth. The eng issue picks the provider and logs it here.

## 2026-12-06: R7-1 schema, as built (#96)
- **Decision:** Migration `20261206225126_r7_organization.sql`, applied to production on 2026-12-06 with the user's OK. It only adds:
  - the `kit_status` enum (`draft`, `approved`)
  - `brand_kits.kit_status` (default `draft`) and `brand_kits.kit_updated_at`
  - `brands.catalog_synced_at` and `campaigns.archived_at`
  - a partial index `ads_approved_idx (owner_id, approved_at desc) where approved_version_id is not null`
- **Backfill:**
  - Kits of `ready` brands become `approved`, with `confirmed_at = coalesce(confirmed_at, brands.updated_at)` and `kit_updated_at = confirmed_at`.
  - `catalog_synced_at = max(products.updated_at)` per brand.
  - The brands `set_updated_at` trigger is switched off for that one statement, so the backfill doesn't change Home's "last activity".
- **Writers:**
  - `confirmSetup` sets `kit_status = 'approved'` and `kit_updated_at` with `confirmed_at`.
  - Research stamps `catalog_synced_at` when the catalog step finishes.
- **Why:** R7 D4, D6, D8. Additive columns with defaults keep the code from before this change working while the later R7 issues land.
- **Rejected:** renaming `confirmed_at`. Every reader would have to change at once for no gain.

## 2026-12-06: R7-2 the brand step never comes back, as built (#97)
- **Decision:**
  - **The kit's state decides the screen.** `Workspace` holds the kit summary (`src/lib/kit-summary.ts`) loaded with the page. The setup screen's mode is `campaign_only` whenever `kit_status = 'approved'` (or this tab just confirmed), else `brand_and_campaign`.
  - **`confirmSetup` has no `mode`.** Calls saved before this still carry it; the `z.object` schema strips it when the history is validated.
  - **The server enforces it too.** The `confirmSetup` server action reads `brand_kits.kit_status` and saves kit fields only while `draft`. The `mode` field is gone from `ConfirmInput`.
  - **The new-campaign screen:**
    - eyebrow "New campaign", title "What's this campaign for?"
    - one kit line: logo, 3 swatches, "Using <name> kit · approved <date>"
    - then the campaign fields; the button reads "Write briefs"
    - the kit line's **View** opens a read-only dialog with the kit summary and notes until the Brand kit tab (#98) replaces it with Edit
  - The brand check gains "You only do this once: later campaigns reuse this brand kit."
  - The chat setup card's eyebrow follows the kit state: "New campaign · Your input" or "Step 1 of 3 · Your input".
  - The agent's brand state has "Brand kit: approved <date>, last edited <date>". Its instructions drop the mode rules and add: the kit is checked once; kit changes live under Brand kit, which the agent can't edit.
  - After the first Confirm, `loadKitSummary` (new `kit-actions.ts`) reloads the kit, so the line shows the logo and colours research found.
- **Why:** R7 §1.3 causes 1, 3 and 4. Checked in the browser on a fresh loopycases.com brand:
  - the first run shows the full brand check
  - the header's New campaign shows only the campaign
  - "Start a new campaign, and let me redo the whole brand setup from scratch too" in chat also opens only the campaign
- **Rejected:** keeping `mode` in the tool and overriding it in the client. The model would still be asked to choose something that has no effect.

## 2026-12-06: R7-3 tabs, kit chip and Brand kit tab, as built (#98)
- **Decision:**
  - **Tabs.** Campaigns | Approved | Brand kit sit at the top of the work panel once the kit is approved. The tab lives in `?view=` and is switched with `pushState` like `?campaign=`. Pauses and agent steps always win over the tab. Opening a campaign clears `view`.
  - **Kit chip.** It replaces the brand name in the header: logo, name and 3 swatches (swatches hidden under `sm`). It opens the Brand kit tab; on the new-campaign screen it opens the kit over the screen instead.
  - **Brand kit tab.** The same `BrandSection` as setup, inside a disabled `fieldset` until Edit.
    - Save goes through a new `saveKit` server action. It validates with `SaveKitInput`, refuses draft kits, sets provenance `user` on edited fields and bumps `kit_updated_at`.
    - The brand's Notes sit below.
  - **Shared kit code.** The badge, validation and clean-up logic moved out of `setup-panel.tsx` into `useKitForm`. Row ↔ draft mapping moved to `lib/setup/kit-draft.ts`. `confirmSetup` and `saveKit` both write through `kitUpdate`.
  - **New-campaign Edit.** The kit line's Edit shows the kit over the setup screen, which stays mounted and hidden, so campaign edits survive. "Back to the new campaign" returns.
  - The read-only `BrandSummary` and the interim kit dialog from #97 are gone.
- **Why:** R7 D1 and D3. Checked in the browser:
  - A goal typed on the new-campaign screen survived Edit → Save → Back.
  - The default CTA saved and reloaded.
  - `?view=kit` survived Back.
  - The header fits one line at 375 px.
  - The agent, asked to redo the brand, said the kit is approved and lives under Brand kit.
- **Rejected:**
  - A separate read-only rendering of every kit field. That is a second copy of the form to keep in sync; the disabled fieldset shows the same fields.
  - Unmounting the setup screen while the kit is open. It would lose the campaign edits.

## 2026-12-06: R7-4 older-kit label and the Regenerate offer, as built (#99)
- **Decision:**
  - **Label.** `LibraryAd` gains `version_created_at`, read from the current version. `AdsLibrary` takes the kit's `kit_updated_at`. A card is "Older kit" when it is ready, not approved, and its version predates the edit. Times are compared with `Date.parse`, because the database and the browser format ISO strings differently. A version seen live over Realtime has `version_created_at = null` and never counts as older.
  - **Offer.** Only after a save in the Brand kit tab, which then calls `listOlderKitAds`, brand-wide across campaigns. If the count is above 0, one line offers "Regenerate N" or "Not now".
  - **Regenerate.** `regenerateOlderKitAds` calls the existing `startRegenerate` once per ad, in parallel, with fixed feedback: "The brand kit was updated. Bring this ad in line with it (voice, default button text, colours) and keep the same concept and scene." Approved, updating and over-limit ads are refused per ad and reported.
- **Why:** R7 D4. Reusing the agent's regenerate path means the brief is rewritten against the new kit (`rewriteBrief` reads the kit) with the same guards.
- **Known gaps:**
  - The feedback row is stored with `source = 'chat'`. `startRegenerate` hard-codes it, and the check constraint allows only chat or field.
  - Not exercised with rendered ads in testing: image generation was blocked in this session. The save path and the zero-ads case were checked in the browser.
- **Rejected:**
  - Showing the offer every time the tab opens. It nags; the card label already marks the ads.
  - An `edit` job per ad. Kit changes such as voice or the CTA need the brief rewritten, not a pixel edit.

## 2026-12-06: R7-5 Refresh from site, as built (#100)
- **Decision:**
  - **Shared reading.** The look and voice steps of research moved from `run.ts` into `lib/research/brand-read.ts` (`readBrandLook`, `inferBrandVoice`), so first research and Refresh read the site the same way. `runResearch` behaves as before.
  - **Proposal.** `refreshKitFromSite` returns per-field changes and saves nothing. Only an approved kit can be refreshed. Fields the site gave nothing for are left out. The avoid list is never proposed. Logos compare by URL only.
  - **Apply.** The accepted fields go through `saveKit` as a new `refreshed` list. They get provenance `scraped` or `inferred` again, not `user`, so a later refresh can still offer changes to them. `kitUpdate` writes fonts only when they were refreshed, since the form can't edit them.
  - **Guard.** `saveKit` rejects a `refreshed` field whose saved provenance is `user`, so the rule holds even if the client is wrong.
  - **Duration.** `/brands/[brandId]` exports `maxDuration = 300`: server actions run on the page's route, and research's worst case (Firecrawl 30 s, model 140 s, fallback 60 s) is past the default.
  - **Short hex fix.** `colorsFrom` now expands `#abc` to `#AABBCC`. The kit form and `KitInput` accept six-digit hex only, so a short code from Firecrawl couldn't be saved. This also changes first research.
- **Why:** R7 D6. Checked in the browser on loopycases.com: the diff showed 4 changed fields (audience, voice, imagery style, proof points). Accepting only imagery style and applying saved that field alone, with the "Inferred" badge.
- **Known gap:** the "Kept (you edited this)" row wasn't seen in testing, because the test kit had no user-edited field that the site changed. The server guard covers it.
- **Rejected:**
  - Marking accepted fields `user`. The user only chose the site's text; calling it their edit would block every later refresh of that field.
  - Proposing an empty value when the site returns nothing. A Firecrawl or model failure would look like "delete this field".

## 2026-12-06: R7-6 Approved tab, as built (#101)
- **Decision:**
  - **List.** `loadApprovedAds` reads the brand's approved ads in one query, newest `approved_at` first. That uses the `ads_approved_idx` index from #96. Filters run in the browser, because a brand's approved ads are few.
  - **Cards.** The existing `AdCard` with the approved version's image, and a line under it: the campaign and `v<n>`. An archived campaign is in italics and "(archived)" in the filter.
  - **Download.** A new `/api/brands/[brandId]/approved` route takes optional `ids`. The client sends the selection, or what the filters show, or nothing for the whole brand. The zip has one folder per campaign. The zip code moved to `lib/approved-zip.ts` and the per-campaign route now uses it. Ids are capped at 300 per request to stay under URL limits; past that, the button asks to select fewer.
  - **Drawer.** `AdDrawer` gains an optional `onIterate`. When it is set, the Feedback box gives way to **Iterate in chat**, which opens the ad's campaign and attaches the ad. Sending feedback from the Approved tab isn't offered, because the chat would answer outside the ad's campaign.
  - **Live state.** Realtime on `ads` UPDATE for the shown ids, so Unapprove in the drawer shows at once. The list reloads when the drawer closes.
- **Why:** R7 D7.
- **Known gap:** not checked with real approved ads. The test brand has none, and image generation was blocked in this session. Checked: the empty state, the loader query running against the database, the zip route's 404 with nothing approved and its 400 on bad ids, plus typecheck and lint.
- **Rejected:**
  - Filtering on the server. It costs a round trip per change for lists this small.
  - POSTing the ids for the zip. A plain link keeps the browser's own download, which a POST from a script would lose.

## 2026-12-06: R7-7 Home cards and campaign archive, as built (#102)
- **Decision:**
  - **Home card.** It is now a `div` with a stretched link, so New campaign, Finish setup and the campaign links can sit inside the card without nesting links.
    - Kit `approved`: New campaign goes to `?new=1`, plus links to the 3 newest active campaigns.
    - Kit `draft` while research waits for confirmation: "Brand kit not approved yet" and Finish setup.
  - **`?new=1`.** The workspace starts with the new-campaign screen open, then removes `new` with `replaceState`, so Back or a reload doesn't reopen it.
  - **Archive.** A new `setCampaignArchived` action. The switcher menu lists active campaigns, then an "Archived (N)" submenu, then Archive or Unarchive for the open campaign. When the URL has no campaign, the open one is first written into it, so archiving doesn't swap the panel to another campaign.
  - **Default campaign.** With no `?campaign=`, `loadAdsLibrary` picks the newest active campaign (`archived_at` nulls first), and an archived one only if all are archived.
- **Why:** R7 D1 and D8. Checked in the browser:
  - Home → New campaign opened "What's this campaign for?", and the URL lost `new=1`.
  - Archive moved the campaign to "Archived (1)" and tagged it. Home stopped linking it. Unarchive restored it.
- **Known gap:** Finish setup wasn't seen; no brand in the test workspace has a draft kit.
- **Rejected:**
  - Archive and Unarchive buttons inside each menu row. A button inside a menu item is awkward with keyboard and screen readers. The action applies to the open campaign, so archiving another one means opening it first.
  - Hiding archived campaigns' ads from the Approved tab. R7 D8 keeps approved work findable.

## 2026-12-06: R7-8 catalog re-read on the new-campaign screen, as built (#103)
- **Decision:**
  - **Shared sync.** `lib/store/sync.ts` holds `upsertCatalog` (research's chunked upsert, moved out of `run.ts`) and `syncCatalog`. `syncCatalog` fetches the catalog, upserts it, marks products the store no longer lists as unavailable, and stamps `catalog_synced_at`. Reads page through PostgREST's 1000-row limit.
  - **When.** `syncCatalogIfStale` runs from the campaign-only screen after it renders, never on the brand check. It does nothing if the last read is under 24 h old (`CATALOG_STALE_MS`).
  - **What changes on screen.** The products map is replaced, so new products join the picker. For the picks, the action compares price and stock before and after:
    - A price change shows "was …" on the card.
    - Sold out uses the existing badge and Swap suggestion.
    - Nothing is swapped automatically.
  - **Failure.** The old rows stay, and the hint says "Couldn't check the catalog".
  - `relativeTime` moved from the Home card to `lib/relative-time.ts`, so the screen can use it too.
- **Why:** R7 D6. Checked in the browser with the window set to 0 for one run (then restored): the screen showed at once with "Checking the catalog…". The Shopify read took about 3 to 5 s in dev, and the hint then said "Catalog checked just now". No Firecrawl or model call; the action only calls `products.json`.
- **Known gaps:**
  - The stamp also bumps `brands.updated_at` through its trigger, so Home's "last activity" moves after a sync. The R7 backfill avoided this by disabling the trigger, which a request can't do.
  - A price change wasn't seen, because the store's prices hadn't moved.
- **Rejected:**
  - Syncing inside `loadSetup`. A large catalog (up to 10 Shopify pages) would delay the screen.
  - Deleting products the store dropped. Old campaigns, briefs and ads reference them.

## 2026-12-06: R7-9 Save your work, code as built (#104, part)
- **Decision:**
  - **Link.** Home's "Save your work" calls `updateUser({ email })` on the anonymous user, so `auth.uid()` stays the same and no data moves (R7 D10).
  - **Sign in elsewhere.** "Get a sign-in link" calls `signInWithOtp` with `shouldCreateUser: false`. Unknown emails get the same "Check your inbox" message. If this browser owns brands, a dialog names them before sending.
  - **Signed in.** Linked users see "Signed in as <email>" and Sign out. Sign out starts a fresh anonymous session at once, as on a first visit.
  - **Shown on the empty Home too**, because a new browser with no brands is where "Get a sign-in link" is needed.
  - **`/auth/confirm`** accepts both `token_hash` and `type`, and a PKCE `code`. The code works with today's default templates in the same browser. The token-hash form works in any browser once the templates point at the route. A failed link goes to `/?auth=failed`, which Home explains. `next` is limited to same-site paths.
- **Why:** R7 D10. Checked in the browser:
  - Home shows both links for an anonymous user.
  - `/auth/confirm` with no token lands on Home with the failure line.
  - With brands in this browser, "Send link" first opens the warning naming them. Cancelled; no email was sent.
- **Not done yet; needs the owner:**
  - Choose the SMTP provider. Supabase's built-in sender only delivers to the project team's addresses and is rate-limited.
  - Set Supabase Auth's Site URL and Redirect URLs for localhost, production and previews.
  - Point the confirm-email-change and magic-link templates at `/auth/confirm?token_hash={{ .TokenHash }}&type=…`.
  - Check that "Secure email change" fits an anonymous user who has no current email.
  - So the cross-browser "done when" in #104 isn't verified, and this PR doesn't close it.
- **Rejected:**
  - A server action for the email calls. The browser client already holds the session and the PKCE verifier the link needs.
  - Revealing "no workspace for this email". It would let anyone test which emails have used the app.

## 2026-12-06: Resend as Supabase Auth's SMTP sender (#104)
- **Decision:** Supabase Auth sends its confirmation and sign-in emails through Resend's SMTP:
  - host `smtp.resend.com`, port 465, user `resend`, password a Resend API key
  - the key goes into the Supabase dashboard only, never into the repo
- **Why:**
  - Chosen by the owner.
  - Resend has a free tier that covers a demo.
  - It works as plain SMTP, so Supabase needs no code or hook.
- **Constraint:** Resend sends to anyone only from a domain verified with DNS records. The app runs on `ploy-ads-manager-three.vercel.app`, which we can't add records to. So the sender needs a domain the owner controls. Until then, Resend's test sender (`onboarding@resend.dev`) only reaches the Resend account's own email.
- **Rejected:**
  - Supabase's built-in sender. It only reaches the project team's addresses and is rate-limited.
  - Postmark. It was the other option offered; it needs an account approval step before sending to outside addresses.

## 2026-12-06: Save your work uses email and password, not a magic link (#104; revises R7 D10)
- **Decision:**
  - "Save your work" calls `updateUser({ email, password })` on the anonymous user.
  - "Sign in" calls `signInWithPassword`.
  - Supabase Auth's "Confirm email" is off, so no email is ever sent and no SMTP provider is needed.
  - `auth.uid()` still doesn't change, so R7 D10's core holds: one identity follows the user across browsers.
- **Why:**
  - The owner has no Resend account or sending domain.
  - Supabase's built-in sender only reaches the project team, so a reviewer could never get a magic link.
  - Email and password is the smallest change that makes the brand kit persist across browsers in the demo.
  - This replaces the "Resend as SMTP sender" entry above, which was logged by mistake and isn't in effect.
- **Accepted for the demo:**
  - The email isn't verified, so anyone can save under any address.
  - There's no password reset.
  - Turning on SMTP and email confirmation later changes no data. `/auth/confirm` already handles token-hash and PKCE links for that.
- **Rejected:**
  - A magic link through the built-in sender. It doesn't reach outside addresses.
  - A secret "restore link" without an account. It means custom token handling, with weaker security than a password.

## 2026-12-07: Save your work checked across browsers (#104)
- **Decision:** #104 is done. Email and password with "Confirm email" off is how the demo keeps a workspace across browsers.
- **Why:** the owner checked it by hand on localhost:
  1. Saved an email and password in one browser.
  2. Started research on loopycases.com.
  3. Signed in from an incognito window: the brand appeared there (still "Researching").
  4. Once research finished and the brand kit was confirmed in the first browser, New campaign in the incognito window went straight to "What's this campaign for?", with no brand step and no new research.
  This closes R7 audit cause 2 (a new browser meant a new anonymous user).
- **Still open:** what was accepted in the switch to email and password: the email isn't verified, and there's no password reset.

## 2026-12-07: R8 D1, every ready ad gets a decision: Approve, Reject or not yet (docs/research/campaign-flow-ux.md)
- **Decision:**
  - New column `ads.rejected_at` (timestamptz null). Reject sets it and Restore clears it. Nothing is deleted.
  - Reject is allowed on a ready or failed ad that isn't approved and has no job running. To reject an approved ad, unapprove it first.
  - Rejected ads leave the default grid, the counts, the "done" check and every zip, and appear only under a "Rejected (n)" filter with **Restore**.
  - Reject shows an Undo toast, with no confirm dialog.
  - There is no "needs changes" state: feedback, edit and regenerate already cover it.
  - Editing or regenerating a rejected ad is refused until it's restored. The agent sees rejected ads marked as such.
- **Why:** R8 §1.1. "Not looked at", "fine but not the one" and "don't want it" were the same row, so a campaign never got smaller or finished. Review tools keep "no" as its own decision (Ziflow, Filestage, Lightroom), hide it first and delete later. NN/g: confirm only what can't be undone.
- **Rejected:**
  - Deleting ads. They can't be undone, and versions and feedback hang off them.
  - A "needs changes" status. For one user, it duplicates editing the ad.

## 2026-12-07: R8 D2, the campaign opens on "To review", with progress (docs/research/campaign-flow-ux.md)
- **Decision:**
  - The library's filters become **To review · Approved · Rejected · All**. To review is the default.
  - To review holds ready ads with no decision, plus running and failed ads, because those still need the user.
  - The campaign bar says "4 of 9 reviewed · 3 approved". Rejected ads count as reviewed but not in the total shown. Each product header says "1 approved · 2 to review".
- **Why:** R8 §2.3. Lightroom's Unflagged filter works as the queue. NN/g: a percent-done cue tells people how much remains.
- **Rejected:** kanban columns. With many 9:16 cards, a grid with filters fits better.

## 2026-12-07: R8 D3, triage from the card and the drawer (docs/research/campaign-flow-ux.md)
- **Decision:**
  - Each ready card has ✓ Approve and ✕ Reject buttons: always visible on touch, shown on hover and focus on desktop.
  - In the drawer, **A** approves, **X** rejects, **U** undoes the last decision, and **← / →** move between ads in the current filter. After a decision, the drawer moves to the next ad still to review.
  - The keys are printed beside the buttons. Shortcuts are ignored while typing in a field.
- **Why:** R8 §1.2: approving took opening each card. Lightroom's flag-and-advance (Shift+P/X) is the fastest known pattern for many images. Shortcuts stay visible because hidden auto-advance surprises people (R8 §2.7).

## 2026-12-07: R8 D4, "Reject the rest" (docs/research/campaign-flow-ux.md)
- **Decision:**
  - On the campaign bar, and in each product header's menu, **Reject the rest** rejects every ad still to review there: ready or failed, not approved, nothing running. It shows an Undo toast that restores exactly those ads.
  - It's offered only when at least one ad is approved in that scope.
- **Why:** it answers "what do I do with the others?" in one click, like Lightroom's Refine Photos sweep, with NN/g's undo instead of a confirm.

## 2026-12-07: R8 D5, remove a product from a campaign (docs/research/campaign-flow-ux.md)
- **Decision:**
  - The product header menu gets **Remove from campaign**. It sets a new `campaign_products.removed_at`.
  - Its proposed briefs are discarded and its unapproved ads rejected. Jobs already running finish and land rejected.
  - Its **approved ads are kept**: they still count, appear in the zip and in the Approved tab. Its section stays visible while it has approved ads, marked "Removed from this campaign".
  - A confirm dialog names what happens ("2 approved ads stay approved. 4 others will be rejected."), because it changes several ads at once. **Undo** (on the removed section) clears `removed_at` and restores the ads it rejected.
  - The last product can't be removed. **More** isn't offered for a removed product, and the agent leaves it out.
  - **Add product** to an existing campaign is deferred to its own issue.
- **Why:** R8 §1.3: products were fixed at Confirm. Unlinking rather than deleting follows Performance Max asset groups (remove vs pause). Approved work is never lost by tidying.
- **Rejected:**
  - Deleting the product's ads. That's not undoable, and it would remove approved work.
  - Blocking removal when a product has approved ads. Keeping them is what people expect.

## 2026-12-07: R8 D6, a campaign can be done (docs/research/campaign-flow-ux.md)
- **Decision:**
  - "Done" is derived, not stored: nothing running, nothing to review, and at least one approved ad.
  - The switcher shows "Done · 4 approved" or "3 to review".
  - A done campaign shows a summary card above the grid: the approved ads per product, **Download (4)**, **Open in Approved** and **New campaign**.
  - Generating more (More, Make another) simply makes it not done again.
- **Why:** R8 §2.6. Air's Final, Filestage closing the round and GenStudio's approved-only library all give the work an end. Derived, it can't drift from the ads.
- **Rejected:** a stored campaign status. It would need keeping in sync with every ad change.

## 2026-12-07: R8 D7, a handoff package (docs/research/campaign-flow-ux.md)
- **Decision:**
  - Approved zips (the campaign's, and the Approved tab's) put one folder per product, with files named `angle-v<n>.png`, plus `ads.csv`.
  - The CSV has one row per ad: file, product, product URL (`<store>/products/<handle>`), angle, headline, CTA, offer text, offer code, approved at.
  - The brand zip keeps one folder per campaign, with product folders inside.
- **Why:** R8 §1.2: the zip was images only. Someone uploading to Meta needs the copy and the link next to each image. Pencil and GenStudio sell export-ready output after sign-off.

## 2026-12-07: R8 D8, rejecting offers a replacement (docs/research/campaign-flow-ux.md)
- **Decision:**
  - The reject toast offers **Make another** next to Undo. It sends the agent "Make one more ad for <product> with an angle not tried yet." The agent writes one brief, which goes through pause 2 like More. Nothing generates without the usual Generate click.
  - Not offered for a product removed from the campaign.
- **Why:** Google's advice is to replace weak assets, not just remove them. Going through pause 2 keeps the one place where images are paid for.
- **Rejected:** generating the replacement straight away. It spends money on a click meant to say "no".

## 2026-12-07: R8 scope (docs/research/campaign-flow-ux.md)
- **Out for now:** kanban view, ratings or good/poor feedback, multi-reviewer approval, permanent deletion, an agent tool that rejects ads, and Add product to an existing campaign (own issue).

## 2026-12-06: One shared demo workspace, for now (#133)
- **Decision:**
  - When `DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` are set, `src/proxy.ts` signs every visitor in as that one Supabase user, on the server. A visitor whose session belongs to another email (an old anonymous one) is switched over. `/api/jobs` is skipped: it is called server to server with no cookies.
  - The password lives only in server env vars (no `NEXT_PUBLIC_` prefix), so it never reaches the browser.
  - While those are set, `AnonymousSignIn` isn't mounted and Home hides Save your work / Sign in. The code stays, so unsetting the two vars brings back per-browser anonymous workspaces (R7 D10) unchanged.
  - RLS stays `owner_id = auth.uid()`. Every row is the demo user's.
  - Existing brands move to the demo user with a one-off script, `scripts/claim-demo-workspace.mjs` (dry run by default, `--apply` to write). Where two owners have the same domain (`brands` is unique on owner and domain), the most recently updated brand moves and the others stay with their old anonymous owner. `--apply` refuses while a moving ad has a queued or running job. Ran 2026-12-06: loopycases.com, allbirds.com and fiadh.ie moved; 26 older duplicate brands stay hidden.
- **Why:** each browser was its own anonymous user, so a second browser, such as another session's test browser, got a 404 on a brand made in the owner's browser. The owner wants every browser to see the same brands until sign-in comes back.
- **Accepted:**
  - Anyone with the URL can see and change everything.
  - The 60 images a day cap (`imagesPerOwnerPerDay`) is now one cap shared by every visitor.
  - Each fresh browser costs one Supabase password sign-in, which counts against Auth's sign-in rate limit for the server's IP.
- **Rejected:**
  - RLS opened to every signed-in user (`using (true)`), keeping anonymous users. New rows would still get each browser's own `owner_id`, so one campaign would mix owners. Background jobs act only on rows with the job's `owner_id`, so ads started in one browser and edited in another would break.
  - The secret key in server code for all reads and writes. It bypasses RLS everywhere and touches every query, where this touches one file.
  - Sharing one session (one refresh token) between browsers. Supabase revokes a refresh token family when a used token comes back, so browsers would sign each other out.
  - Signing in from the browser. The password would ship to the client.

## 2026-12-07: R8-1 schema and Reject/Restore actions, as built (#118)
- **Decision:**
  - **Migration** `20261207025200_r8_review` adds:
    - `ads.rejected_at`
    - `campaign_products.removed_at`
    - the check `ads_not_rejected_and_approved`
    It was applied to production with the owner's OK.
  - **Actions.** `rejectAds` and `restoreAds` take arrays (up to 200 ids) and return the ids they changed.
  - **Guards.** Every path that changes an ad refuses a rejected one: approve, edit, regenerate, restore version and retry. The job claims also filter on `rejected_at is null`.
  - The older-kit offer skips rejected ads.
  - **The agent** is told which ads are rejected, and to point to Restore rather than edit them. Removed products leave its campaign summary.
- **Why:** R8 D1, D5. Batch actions keep "Reject the rest" and its Undo to one request. Guarding in the claim, not only the pre-check, avoids a race with a running edit.
- **Not tested end to end:** the test workspace has no rendered ads, so reject and restore were only typechecked. They're tested through the UI in #119.

## 2026-12-07: R8-2 To review and deciding from the card, as built (#119)
- **Decision:**
  - **Filters** are To review · Approved · Rejected · All. To review is the default. It holds every ad with no decision, including running and failed ones. All leaves out rejected ads.
  - **Progress:** the campaign header says "4 of 9 reviewed · 3 approved". Reviewed means approved or rejected. Product headers say "1 approved · 2 to review · 1 drawing · 1 rejected".
  - **Card buttons:** ✕ and ✓ in the card's bottom corner. They're always shown on a touch screen. With a mouse they show on hover or keyboard focus (Tailwind's `pointer-fine:` variant). A failed ad gets only ✕, top right, clear of its Retry bar. A rejected card is dimmed and shows Restore.
  - **Toasts:** Approve and Reject each show a toast with Undo, since the card leaves To review. The reject toast also has Make another (D8).
  - **Library: sonner** for toasts, through a themed wrapper in `src/components/ui/sonner.tsx` (the shadcn pattern), mounted once in the root layout.
- **Why:**
  - R8 D1–D3, D8.
  - Sonner is what shadcn/ui ships for toasts. It has an action and a cancel button per toast, which fit Undo and Make another. It's small and has no other dependencies.
  - An approve toast wasn't in D1. It was added because the approved card disappears from the default view, and Undo makes that safe.
- **Rejected:** writing our own toast (focus, stacking and timers are fiddly); Radix Toast (no shadcn wrapper in this repo, more setup).
- **Not tested in the browser:** the test workspace has no rendered ads, and image generation wasn't run. Only the empty campaign page was checked.

## 2026-12-07: R8-3 deciding in the drawer, as built (#120)
- **Decision:**
  - **Footer buttons:** the campaign drawer's footer has Reject and Approve, with their keys (X, A) printed on the buttons. A rejected ad shows a Rejected badge and Restore, and its headline, CTA, feedback and Retry are locked or hidden.
  - **Keys:** A approves, X rejects, U undoes the last decision made, and ←/→ move within the current filter. The header shows "3 of 9" with ‹ › buttons.
  - **When keys are ignored:** while typing in a field, with Cmd, Ctrl or Alt held, while an action for the ad is pending, and when the ad can't take that decision.
  - **Auto-advance:** after a decision, the drawer opens the next ready ad still to review, in grid order and wrapping around. When none is left, it closes, and the grid shows "Nothing left to review".
  - **Approved tab:** its drawer gets none of this. It keeps its own Approve and Unapprove.
- **Why:** R8 D3, following Lightroom's flag-and-advance. The keys are printed rather than hidden, per the research's caution about surprising shortcuts.
- **Not tested in the browser:** there are no rendered ads in the test workspace.

## 2026-12-07: R8-4 Reject the rest, as built (#121)
- **Decision:**
  - **Where it shows:** "Reject the rest (n)" sits on the campaign bar, and in a new ⋯ menu on each product header. It only shows when that scope has an approved ad and something left to reject.
  - **What it rejects:** ready or failed ads in the scope that have no decision. Running ads are left alone.
  - **One call, one toast:** a single `rejectAds` call. The toast's Undo restores exactly the ids it returned.
  - **No confirm dialog:** the action can be undone (NN/g).
  - **The menu:** the ⋯ menu is hidden when it has nothing in it. #122 adds Remove from campaign to it.
- **Why:** R8 D4. The count on the button says how many ads will move before you click.

## 2026-12-07: R8-5 Remove product from campaign, as built (#122)
- **Decision:**
  - **Where:** the product header's ⋯ menu has **Remove from campaign**. It's disabled for the last product. A confirm dialog gives the counts: approved ads that stay, other ads that will be rejected, and that waiting briefs are discarded.
  - **What it does** (`removeProductFromCampaign`): sets `removed_at`, discards the product's proposed briefs, and rejects its unapproved ads. Running ads are included: their job still finishes and the ad lands rejected. This needed no change to the job runner.
  - **Undo** (toast, or **Put back** on the removed section later) clears `removed_at`. It restores the ads whose `rejected_at` equals `removed_at`, since both are written with the same timestamp, so Put back still works after a reload. Briefs only come back from the toast, which holds their ids.
  - **Removed products get no new briefs.** `loadBriefContext` leaves them out, so More, the agent and the brief editor skip them. Their section says "Removed from this campaign" and has no More.
  - **No transaction:** three updates, not one. Each is safe to repeat, and `removed_at` goes first.
- **Why:** R8 D5. Matching on the timestamp avoids a column or table to remember what was rejected.
- **Rejected:** a Postgres function for one transaction (needs a migration and a hosted push, for little gain at demo scale).
- **Known gap:** an approved ad of a removed product, unapproved and then regenerated, fails with "product not found", because the brief context no longer lists the product. Put the product back first.

## 2026-12-07: R8-6 Done state and summary card, as built (#123)
- **Decision:**
  - **When a campaign is done:** nothing is left to review (running and failed ads count as left), no briefs are waiting for Generate, and at least one ad is approved. `isCampaignDone` in `library-types.ts` decides it for both the switcher and the campaign page.
  - **Waiting briefs count:** with them included, More makes a campaign not done as soon as its briefs are written, not only once they are generated.
  - **Switcher label:** "Done · 4 approved", or "3 to review · 2 approved · 1 rendering". "2 briefs waiting" shows before any ad exists.
  - **Done card:** sits above the filters. It shows the approved ads as thumbnails per product, with **Download (n)**, **Open in Approved** (switches to the brand's Approved tab) and **New campaign** (the same handler as the header's button, now `startNewCampaign` in `workspace.tsx`).
- **Why:** R8 D6. Deriving it means nothing has to be kept in sync, and Restore, More or a new failure reopen the campaign by themselves.

## 2026-12-07: R8-7 handoff zip, as built (#124)
- **Decision:**
  - **Layout:** `<product>/<angle>-v<n>.png` in a campaign's zip. The brand zip adds a campaign folder: `<campaign>/<product>/…`.
  - **`ads.csv`** at the top, one row per image: file (its path in the zip), campaign, product, product URL, angle, headline, CTA, offer, offer code, approved at.
  - **Text source:** headline, CTA and angle come from the approved version's `brief_snapshot`, so they match the image even if the brief changed later. The brief is the fallback.
  - **Shared code:** both routes share one select (`ZIP_AD_SELECT`) and one mapper (`zipAdFrom`) in `lib/approved-zip.ts`.
  - **CSV format:** RFC 4180 quoting, CRLF line ends and a UTF-8 BOM, so Excel opens it with the right characters.
  - **Formula guard:** a field starting with `=`, `+` or `@` gets a leading `'`, so a spreadsheet doesn't run it as a formula. `-` is left alone so "-20%" headlines stay as written.
  - **Columns:** campaign was added to the list in D7, so the brand zip's single CSV says which campaign each row is from.
- **Why:** R8 D7. The CSV is what someone uploading to Meta needs next to the images.
- **Not tested with a real download:** no approved ads in the test workspace. The CSV escaping was checked with a script (commas, quotes, line breaks, a formula, "-20% off").

## 2026-12-07: R8 review fixes after testing on real ads (#119, #123)
- **Decision:**
  - **Waiting briefs no longer block Done.** This replaces "waiting briefs count" in the R8-6 entry. Testing showed a campaign with every ad decided stuck at "0 to review · 2 approved", because a cancelled Generate had left 3 briefs proposed. Nothing on the page said why. Done is now "nothing to review and at least one approved", as D6 says, and the done card mentions waiting briefs.
  - **Toasts last 8 s** (sonner's default is 4 s). In testing, the Undo toast was gone before it could be clicked.
  - **Toasts sit 76 px up,** so they don't cover the ad drawer's footer (its key hints and Approve).
  - **Decisions wait for the reload** before clearing the pending state and showing a toast. Before, the toast appeared about a second before the card left To review, and U briefly reopened an ad showing its old state.
- **Why:** found by clicking through R8 on the owner's Fiadh Woven campaign in the browser pane.

## 2026-12-07: R9 D1, intent-first product selection (docs/research/campaign-products.md)
- **Decision:**
  - Products named in chat are passed to the setup screen and preselected, with no others added.
  - Otherwise the Products field **starts empty**, with two equal options:
    - **"What are you promoting?"**, a search box with focus already in it;
    - **"Suggest products for me"**, which fills 3 picks, each with a reason.
  - The suggestion keeps today's ranking (in stock, has a packshot, bestseller/new tags, on sale, newest) and the "not in the last campaign" rule. It adds **variety**: no two picks share a `product_type` when the store has more than one.
- **Why:** the owner pointed out that someone promoting a specific product had to undo our 3 picks. No research supports 3 over 1. The 3 came from D2.1's judgement, and tools either take what the user names (Meta, Google) or offer a best-sellers mode next to hand-picking (Klaviyo). Intent first serves the intentional user with no undo, and costs the "just make ads" user one click.
- **Supersedes:** D2.1's "research picks 3 products" as the default on the setup screen. Research still stores its picks; they now feed "Suggest products for me".
- **Rejected:**
  - 3 suggested with a search on top: the intentional user removes 3.
  - A choice screen first: an extra step for everyone.
  - 1 preselected: reads like a decision already made.

## 2026-12-07: R9 D2, picker: inline search plus a Browse sheet
- **Decision:**
  - The form's search adds products as rows.
  - **Browse all** opens a sheet over the work panel:
    - a grid of cards (packshot, title, price with compare-at, a badge: Bestseller, New, On sale or "In <campaign>");
    - search, and filter chips (Recommended, On sale, New, Bestsellers, plus a Type menu from `product_type`);
    - multi-select, with a footer "3 selected · 9 ad ideas" and the button "Add 3 products".
  - Chips hide when they'd match everything or nothing. Large catalogs page at 60.
  - **One card per product, not per variant.** The first packshot is the default reference image. Each brief can change its photo in the brief editor (`briefs.reference_image_url`).
- **Why:** search serves the user who knows what they want; the grid serves browsing a store you don't know well. Klaviyo, Shopify, Meta and Google all pick or group at product level.
- **Rejected:** search only (hard to browse); grid only (heavy for the intentional user); one entry per variant (near-duplicates); a collections filter (not stored, needs new store reads; cut for v1).

## 2026-12-07: R9 D3, unsuitable products
- **Decision:**
  - **Hidden:** gift cards (`product_type` or a tag matching "gift card"), and products the store no longer lists.
  - **Shown, disabled, with the reason:** sold out, no photo.
  - **Pickable, with a warning:** largest image under 800 px on its long side ("Small photo: the ad may look soft").
- **Why:** a missing sold-out product reads as a sync bug; a labelled one doesn't. Klaviyo and Meta drop unavailable items by rule.
- **Rejected:** hide everything unsuitable; warn only.

## 2026-12-07: R9 D4, fan-out and cost
- **Decision:**
  - Briefs stay text first (pause 2).
  - Max products per campaign goes from **5 to 10** (amends D2.1).
  - The existing Generate line ("9 ads · about 30 s · about $0.53") stays. Above **12 ads**, or when the batch would pass what's left of today's cap, Generate asks first: "This makes 30 ads, about $1.80, and uses 30 of 41 left today." Over the cap, it offers to generate what fits.
  - The progress line adds "N drawing" while a batch runs.
- **Why:** 10 products is 30 ads, about $1.80, and half the shared 60-a-day cap. Briefs cost about $0.03 per product, so the brief pause is a cheap gate before the costly step.
- **Rejected:** no product cap (the daily cap becomes the only limit, and one campaign can spend it all); rendering every brief automatically.

## 2026-12-07: R9 D5, briefs and hooks
- **Decision:**
  - 3 briefs per product by default, each on a different angle (unchanged).
  - **Ideas per product** (1–6) is set per campaign on the setup screen. Changes for one product happen in the brief editor.
  - New brief-editor controls:
    - **Rewrite** (one brief, the same path as the chat regenerate);
    - **Change photo**;
    - **Write my own** (an empty brief with an angle picker, checked by the same rules).
  - A new check: the scenes for one product must differ in setting (worn, in-hand, flat-lay; indoor or outdoor). `findProblems` flags near-identical scenes with a word-overlap test.
- **Why:** Shopify Magic uses 3 and Adobe 4. 3 keeps a 3-product campaign to one screen. Angle labels alone can still produce lookalike images.
- **Rejected:** no new controls; 4 by default (a third more cost per product).

## 2026-12-07: R9 D6, goal presets
- **Decision:**
  - Optional chips above the goal: **Launch · Sale · Seasonal · Evergreen**. A chip fills an editable goal line, and Sale opens the offer fields.
  - The goal stays optional. It is stored as `campaigns.goal_preset` plus the goal text.
  - Presets steering angle choice (Sale → offer first) is cut from v1.
- **Rejected:** free text only; a required goal.

## 2026-12-07: R9 D7, organisation inside a campaign
- **Decision:**
  - The R8 layout stays: product sections, with a brief and its ad as one card and versions in the drawer.
  - From 4 products up, a **jump bar** sits under the filters: product chips with a thumbnail and "approved/total", which scroll to that product.
- **Rejected:** no jump bar (a long scroll at 10 products); one product at a time (hides the whole campaign).

## 2026-12-07: R9 D8, changing products later (#125)
- **Decision:**
  - **Add products** on the campaign page opens the same search and Browse picker:
    - products already in the campaign are disabled;
    - removed products are offered as Put back.
  - The agent writes briefs only for the new products, and the brief editor opens with just those. Generate works as usual.
  - Removing a product stays as R8 D5.
  - Products can be reused across campaigns. The picker badges "In <campaign>", and suggestions prefer products not used last time.
- **Rejected:** generate straight away on add (skips the cost gate); chat only (hard to discover).

## 2026-12-07: R9 D9, data model
- **Decision:**
  - No new tables. One migration adds:
    - `campaigns.ideas_per_product smallint not null default 3` (1–6);
    - `campaigns.goal_preset text` (launch, sale, seasonal or evergreen; nullable);
    - `campaign_products.added_at timestamptz not null default now()`, backfilled from `created_at`.
  - `LIMITS.productsPerCampaign.max` becomes 10, and every hard-coded 3 reads `LIMITS`.
  - Gift card and small photo are derived, not stored.
  - Product reads page with `.range()`, so stores over 1000 products aren't truncated.
- **Rejected:** skipping `added_at` (Put back couldn't be told apart from the first add).

## 2026-12-07: R9 D10, agent behaviour
- **Decision:**
  - The picker lives in the work panel, not inline in the 400 px chat.
  - `confirmSetup` (new campaign) and a new `addProducts` tool (existing campaign) take product names. The server matches them to the catalog, and the screen preselects them for the user to confirm.
  - The agent never adds products without the screen.
  - Pauses stay at setup and at briefs.
  - "Apply this note to the other briefs" is cut from v1.
- **Why:** it keeps D1's "say it in chat" path, and the user always confirms the matched products.
- **Rejected:** the screen only, with no preselect from chat (it loses the intentional path from chat).

## 2026-12-07: R9-1 as built (#136)
- **Decision:**
  - Migration `20261207043601_r9_campaign_products.sql` applied to the hosted project as D9 described.
  - `LIMITS` gains `confirmAdsAbove: 12` and `smallPhotoPx: 800`; `productsPerCampaign.max` is 10. The four hard-coded 3s (setup suggestions, fresh picks, research fill-in, research schema) read `LIMITS.productsPerCampaign.suggested`.
  - `src/lib/products/suitability.ts` holds `isGiftCard`, `isSmallPhoto`, `largestImagePx` and `unpickableReason`, without `server-only` so the picker can use them. Research candidates now skip gift cards.
  - `writeBriefs` uses `campaigns.ideas_per_product` when the call gives no count; the `writeBriefs` tool's `perProduct` became optional instead of defaulting to 3.
  - `brand-read.ts` pages products with `.range()`.
- **Why:** later R9 issues build on these; one place for each number.
- **Rejected:** a stored `is_gift_card` column (derived from type and tags is enough).

## 2026-12-07: R9-2 as built (#137)
- **Decision:**
  - `loadSetup` returns `campaign.products` empty (or chat's `preselectIds`, for #142) and a separate `suggestions` list. `freshPicks` became `suggestPicks`, used by both screens, with a first pass of one per product type.
  - "What are you promoting?" is a cmdk `Command` inline in the form (`product-search.tsx`), with our own word match and 8 results, so a 1000-product catalog doesn't render in full.
  - The search is focused on open only on the new-campaign screen. On the first setup the Brand section comes first, and focusing a field halfway down would scroll past it.
  - "Pick at least one product" shows on the field only after the list changes; before that only the footer says it, so an empty start doesn't open with an error.
  - Ideas per product is a 1–6 toggle group, saved as `campaigns.ideas_per_product`. The agent calls `writeBriefs` without `perProduct`.
  - Remove can empty the list (it stopped at 1 before).
- **Why:** R9 D1 and D5.
- **Rejected:** autofocus on both screens (scroll jump on first setup).

## 2026-12-07: R9-3 as built (#138)
- **Decision:**
  - Chips are a single-select toggle group over the goal input. Each preset has one goal sentence in `src/lib/setup/goal-presets.ts`.
  - A chip replaces the goal line only while it's empty or still a preset sentence. Text the user wrote is never overwritten; the chip alone changes. Clicking the active chip clears it (and its sentence).
  - "Sale opens the offer fields" is done by focusing the offer input; the code and end date appear once the offer has text, as before.
  - Briefs read only the goal text; `goal_preset` is stored for later use (angle steering stays cut).
- **Why:** R9 D6. Overwriting a typed goal would lose the user's words.
- **Rejected:** a preset that also prefills an offer (we'd invent a discount).

## 2026-12-07: R9-4 as built (#139)
- **Decision:**
  - The "sheet" is the existing shadcn `Dialog`, sized up (max 4xl, 90vh, scrolling grid), not a new Sheet primitive: no new component to add, and it covers the work panel on a phone too.
  - It lives in `src/components/workspace/products/` so the campaign page's Add products (#125) reuses it, including its Put back slot for removed products.
  - Filtering and paging are in the browser over the catalog `loadSetup` already reads in full (in pages of 1000). 60 cards render at first.
  - Bestseller and new rules moved from `research/candidates.ts` to `src/lib/products/labels.ts`, so the picker's badges and research's ranking agree. "New" also counts products published in the last 30 days.
  - `SetupProduct` gains `tags`, `bestseller`, `isNew` and `usedIn`. The catalog re-read keeps `usedIn` from the first load.
  - Pickable products sort first; unpickable ones stay visible, disabled, with the reason.
- **Why:** R9 D2, D3. On Fiadh, sold-out products filled the first row in catalog order.
- **Rejected:** server-side search and paging (catalogs here are small enough; it'd add a round trip per keystroke).

## 2026-12-07: R9-5 as built (#140)
- **Decision:**
  - **Change photo** is a dialog with a scrolling grid, not a menu: Fiadh's headband has 40+ variant photos, which broke a dropdown. The server only accepts one of the product's own image URLs.
  - **Rewrite** reuses `rewriteBrief` with two new options: `lockAngle` (the other briefs hold the other angles) and `otherScenes` (so the rewrite moves to a new setting). It flushes pending edits first so a late save can't overwrite the rewrite.
  - **Write my own** inserts an empty `proposed` brief (`model` null) with the kit's default CTA and the most common sibling photo. The existing field checks block Generate until it's complete, on the client and in `startGeneration`.
  - **Distinct scenes:** `scenesTooSimilar` in `rules.ts` (shared with the browser) uses the overlap coefficient ≥ 0.65 over content words, with at least 5 words each. Measured on Fiadh: a reworded copy 0.86, a pasted near-copy 0.71, two different scenes 0.49. Jaccard was tried first and scored the reworded copy only 0.40. Brief writing treats it as a problem (one rewrite); the editor shows a warning but doesn't block.
- **Why:** R9 D2, D5.
- **Rejected:** blocking Generate on lookalike scenes (a word test can be wrong; the user decides).

## 2026-12-07: R9-6 as built (#141)
- **Decision:**
  - The confirm lives in `usePauseTwo`, so the editor bar and the chat card's Generate both get it. The dialog is a plain shadcn `Dialog` (`generate-confirm.tsx`).
  - Over today's limit no longer disables Generate while some images are left. The confirm offers the ones that fit; with none left Generate stays disabled as before.
  - "The ones that fit" are the first briefs in editor order. They go through `generateFromEditor(…, onlyBriefIds)`, even when the approval is in the newest message, because an approval can't carry arguments. `startGeneration` generates only those and tells the agent how many still wait.
  - "N drawing" joins the campaign progress line while any ad is queued, drawing or checking.
- **Why:** R9 D4.
- **Rejected:** asking the user to pick which briefs fit (one more screen; they can remove briefs in the editor first if order matters).
- **Tested** with temporary local edits (Generate only opened the confirm; "left" forced to 1 and 41), reverted before commit. Nothing was generated.

## 2026-12-07: R9-7 as built (#125)
- **Decision:**
  - The catalog helpers (`loadAllProducts`, `toSetupProduct`, `usedInMap`) moved from `setup-actions.ts` to `src/lib/products/catalog.ts`, shared by the setup screens and Add products.
  - Add products saves the rows itself (`addProductsToCampaign`), then sends a plain chat message so the agent writes the briefs. The agent stays the one writing briefs and opening pause 2, as on the New campaign button. The `addProducts` tool (#142) is the chat-first path to the same place.
  - `generateAds` gains optional `productIds`. Without it, an older waiting brief from another product (a cancelled Generate) showed up in the editor and would have been generated with the new ones. With it, the editor and `startGeneration` only see the added products. `startGeneration` now takes a `{ productIds, onlyBriefIds }` scope.
  - Put back in the sheet closes it and runs the R8 restore.
- **Why:** R9 D8: "briefs for the new products only".
- **Rejected:** discarding other products' waiting briefs on add (the user may still want them).

## 2026-12-07: R9-8 as built (#142)
- **Decision:**
  - Name matching is plain code (`src/lib/products/match.ts`), shared by both paths: small words dropped, a crude plural stem, a word may match the start or end of a title word from 4 letters, every word needed (all but one for 3+ words), shortest title wins a tie, exact title wins outright. Checked on Fiadh: "the merino band" → Silky Merino Headbands, "mittens" → Handwarmers/mittens, "tweedy jacket" → Tweedy weave - jacket, "cream scarf" → nothing (search starts with it).
  - `confirmSetup` takes optional `products` (the user's words); the screen matches them. The agent never passes ids, so it can't pick something the catalog doesn't have.
  - `addProducts` is a tool without `execute`, like `confirmSetup`: the screen is the only way products get added, and the call's output is what the user actually added.
  - Added along the way: Cancel on a new-campaign screen the agent opened (`confirmSetup` output `{ cancelled: true }`). Before, the only way out was Confirm, and named products make the agent open that screen more often. The first setup still has no Cancel.
- **Why:** R9 D10.
- **Rejected:** the model picking product ids from the brand state (it can pick a near miss silently; the screen shows the user what matched); fuzzy matching with a library (titles are short, a few rules cover it, and a miss just starts the search).

## 2026-12-07: R9-9 as built (#143)
- **Decision:**
  - The jump bar counts the product sections shown under the current filter, not the campaign's products, so it lists only places it can jump to. It shows from 4.
  - "approved/total" counts every ad of the product, rejected ones too. Leaving rejected out made a product whose only ad was rejected read "0/0".
  - It isn't sticky: the product headers already stick to the top, and two sticky rows would cover a quarter of a phone screen.
- **Why:** R9 D7.
- **Rejected:** a sticky bar (see above); a dropdown (two clicks, and it hides the progress counts).
- **Tested** with the threshold temporarily set to 2 on a 3-product campaign (no campaign here has ads on 4 products, and nothing was generated); reverted before commit.

## 2026-12-07: R10 D1, Brand → Product → Ad: campaigns leave the product
Design input: [research/brand-product-ad.md](research/brand-product-ad.md), mocks linked there.
- **Decision:**
  - After the kit is approved the workspace is **Products · Ads · Brand kit**. A product's page is where ads are made, reviewed and iterated. Nobody names, switches, archives or finishes a campaign.
  - Each Create ad is an internal **run** (`ad_runs`): one product, its settings snapshot (goal, offer, rules, count) and an optional saved artifact. Runs show only as a quiet "Run · <artifact> · <date>" label over that run's ads.
  - `campaigns` and `campaign_products` are dropped (R10 D11 says when). `briefs` and `ads` get `brand_id` and `run_id`.
  - The brief's "persist … campaigns" is met by saved artifacts (the reusable campaign recipe) plus `ad_runs` (every run with its settings). The note says so.
- **Why:** campaigns cluttered the core job (on-brand ads for a product). Users went brand → campaign → products → ads and the campaign carried nothing a run and a saved setup can't.
- **Rejected:** keeping campaigns as optional folders (still a concept to learn and a switcher to build); a "hidden campaign" per batch (keeps the multi-product machinery we're removing).

## 2026-12-07: R10 D2, scoped agent sessions instead of a global chat
- **Decision:**
  - No chat pane. The work panel takes the full width.
  - **Run session:** one chat per `ad_run`, shown beside the brief editor on the product page. The composer's "Tell the agent what you want" is its first message. The agent writes the briefs, takes changes in that thread, and Generate is still its approval pause.
  - **Ad session:** one chat per ad, in the ad drawer, replacing the feedback box. It routes feedback as today (edit, regenerate, standing note, ask). It works the same from the Ads tab, so iterating never needs the product page.
  - `chats` gets `run_id` and `ad_id` (exactly one set, each unique); `brand_id` stays for RLS and stops being unique.
- **Why:** the UI walks the user through every step, so the global chat was rarely used, and it forced one pause at a time per brand. The agent's real value (writing briefs, routing feedback) sits next to the thing it changes. The brief asks for an agent that does the work while the user steers, and a pause for input: both stay.
- **Rejected:** keeping the global chat (one Pause 2 per brand, a pane that tries to do everything); no chat at all (hollows out "as agentic as you can").
- **Lost on purpose:** one message about many ads ("make all of them warmer"). Standing notes still cover rules for every future ad; a bulk instruction from an Ads-tab selection is a possible follow-up.

## 2026-12-07: R10 D3, research runs outside the chat; the stepper is unchanged
- **Decision:**
  - `startBrand` creates the brand and calls `POST /api/brands/[brandId]/research`, which claims the run (`research_status` must be `researching` with no live run) and drains `runResearch` inside `after()`, with `maxDuration = 300`. Retry calls the same route after `retryResearch` resets the brand.
  - The checklist (§1.3) stays exactly as it is: same steps, states, times, copy and failure rows, driven by `brands.research_step` through Realtime. Only the chat's line per step goes.
- **Why:** with no global chat there's no turn to run it in, and the stepper never depended on the chat.
- **Rejected:** a run session for research (a chat with nothing to say back).

## 2026-12-07: R10 D4, one product per run; many products = many runs
- **Decision:**
  - Create ad targets one product, default 3 variations (1–6).
  - The Products grid has multi-select. **Create ads for N products** (with an optional saved artifact) makes N runs at once, each with its own session and its own brief review. Up to 10 at once (`LIMITS.runsAtOnce`).
  - Because each run has its own pause, several products can wait for review or draw at the same time. No "finish the other product first" rule.
- **Why:** one product per flow keeps the composer and brief editor simple; separate runs bring back the multi-product case without the campaign machinery (jump bar, add/remove products, cross-product fan-out).
- **Rejected:** one run holding several products (that's a campaign again).

## 2026-12-07: R10 D5, saved artifacts
- **Decision:**
  - A saved artifact (`ad_artifacts`) is a product-agnostic recipe: name, goal preset, goal, offer, variations count, preferred angles, rules.
  - Created from the composer, the brief editor header (saves the angles actually in the briefs and their count), Brand kit → Saved artifacts, a set-aside promotion on the kit screen, or by the agent with approval (`saveArtifact`).
  - Applying one fills the composer; edits change only that run. Runs snapshot the settings, so editing or archiving an artifact never changes past runs, briefs or ads. Archive is soft (`archived_at`).
  - UI name: "Saved artifact". The Brand kit tab lists them with "Used on N products".
- **Why:** the reusable part of a campaign is its offer and creative direction, not its product list, so it should apply to any product in one click.
- **Rejected:** saving the product set too (that's a campaign again); calling it a preset (Naman's call: "artifact").

## 2026-12-07: R10 D6, standing notes are brand-wide only
- **Decision:** `standing_notes.campaign_id` goes. Run-specific direction is the run's (or artifact's) `rules`, injected into brief and image prompts for that run. Existing campaign notes become `rules` on the runs backfilled from that campaign, then are archived.
- **Why:** with no campaigns there's no narrower scope a user can see; rules on the artifact are the same idea in the place users now look.

## 2026-12-07: R10 D7, Pause 1 is the brand kit only
- **Decision:** the setup screen loses "This campaign". Its button is **Confirm brand kit**; it saves the kit with a server action and lands on Products with "Suggested to start". `confirmSetup` and `addProducts` are removed. Each set-aside promotion offers **Save as artifact** (an artifact with that offer text).
- **Why:** the kit is the only thing that has to be right before any ad; product choice now happens per product.

## 2026-12-07: R10 D8, what's cut from R8 and R9
- **Decision:** cut the campaign switcher, Archive, the Done summary card, Remove from campaign, Add products, the jump bar, "In <campaign>" badges, `campaign_products.reason`, and "Iterate in chat" (the drawer is the chat). Kept: Approve/Reject/Restore with Undo, keys, Reject the rest (per product), More angles (a new run on the same product excluding its angles), Make another (a new 1-variation run), the brief editor features, the generate confirm.
- **Why:** each cut item only existed to manage a campaign. Product counts and the Approved filter already say when a product is finished.

## 2026-12-07: R10 D9, suggested products stay where they are
- **Decision:** research keeps writing its 3 picks to `brand_kits.sources.suggested_products` (product id plus reason). The Products tab reads them from there. No `products.suggested_rank` / `suggested_reason` columns (the design input had them).
- **Why:** they're already stored and read that way; a column pair would duplicate it.

## 2026-12-07: R10 D10, realtime by brand
- **Decision:** `ads` subscriptions filter on `brand_id`, so the product page and the Ads tab share one channel. `ad_versions` is no longer subscribed: when an `ads` row's `current_version_id` changes, the client refetches that ad. A new `ad_runs` subscription (by `brand_id`) drives run status on product cards.
- **Why:** an `in.(…)` filter caps at about 100 ids, and a brand-wide tab can pass that.

## 2026-12-07: R10 D11, migrate by expand and contract on an integration branch
- **Decision:**
  - Card PRs target the integration branch `r10/brand-product-ad`, not `main`. It merges to `main` when the new flow works end to end.
  - The first migration only adds: new tables and enum, nullable `brand_id`/`run_id`, `chats.run_id`/`ad_id`, `campaign_id` made nullable. It backfills with an idempotent SQL function `r10_backfill()`: one run per (campaign, product) that has briefs, with the campaign's goal, offer, ideas count and active campaign-note texts as rules.
  - The last migration (after the merge to `main`) runs `r10_backfill()` once more for rows prod made meanwhile, sets the new columns `not null`, deletes the legacy brand-wide chats, and drops `campaigns`, `campaign_products` and every `campaign_id`.
- **Why:** there's one hosted database for prod and previews. Additive changes keep the deployed campaign app working while preview builds of the new one share its data; only the final step is destructive.
- **Rejected:** dropping campaigns in the first PR (prod breaks until the last card lands); a second Supabase project (setup and keys for a short transition).

## 2026-12-07: R10 D12, the ad drawer
- **Decision:** the drawer widens to about 500 px. It keeps every v1 control (Off · Safe area · Story preview, headline and CTA fields, versions with Restore, Approve/Unapprove, Reject/Restore, keys, Download PNG) and adds **Open product** when opened from the Ads tab. The ad session sits under them. On an approved ad the session explains that changes need Unapprove; the agent's edit tools refuse as today.
- **Why:** the 9:16 preview, fields, versions and a chat were cramped at 400 px.

## 2026-12-07: R10-1 as built (#155)
- **Decision:**
  - Migration `20261207073310_r10_expand` as in spec §3.6 Expand. `ad_artifacts` names are unique per brand among active rows, ignoring case and outer spaces (a partial unique index on `lower(btrim(name))`).
  - The dropped `chats_brand_id_key` is replaced by a partial unique index on `brand_id` where `run_id` and `ad_id` are null, so the deployed app still has at most one legacy chat per brand. The contract migration drops it with the legacy chats.
  - `r10_backfill()` needs no mapping column: a (campaign, product) group already has a run when any of its briefs carries `run_id`, and later briefs the campaign app writes join that run. A run backfilled as `review` becomes `generated` once its ads exist. The run's `created_at` is its first brief's. The function is `security definer` and revoked from `anon`/`authenticated`.
  - The updated_at triggers on `briefs` and `ads` are off while the migration backfills (not user activity).
  - Applied 2026-12-07: 84 runs for 84 groups, 57 `generated`, 3 with campaign-note rules; no brief, ad or feedback row left without `brand_id`/`run_id`. A second call changed nothing (same hash of every run, brief, ad and feedback row including `updated_at`).
  - Code that still reads `campaign_id` now gets `string | null`; the campaign paths assert non-null (`!`) until R10 replaces them, since every row they touch was written with a campaign.
- **Why:** R10 D11: additive only, so the deployed campaign app keeps working on the shared database.
- **Known transition cost:** the deployed app reads a brand's chat with `.eq("brand_id").maybeSingle()`. Once an R10 preview creates run or ad chats for a brand, that read sees several rows and the deployed app shows that brand's chat empty. Only brands used on R10 previews are affected, until the merge.

## 2026-12-07: R10-2 as built (#156)
- **Decision:**
  - The claim and the `after()` drain live in one function, `claimAndRunResearch` (`src/lib/research/start.ts`). The research route calls it, and so does `startBrand`, right after inserting the brand and before redirecting. Home (`src/app/page.tsx`) sets `maxDuration = 300`, which is how a page sets the budget of its Server Actions.
  - The research panel sends the route whenever it shows a `researching` brand (an effect on that state) and after Retry. `retryResearch` also clears `research_claimed_at`.
  - `runResearch` keeps its own `detect → catalog` conditional update as a second guard, and stays a generator; the starter discards its snapshots.
  - Removed: the `researchStore` tool, its chat card, the chat's auto-sent "Research my store" message and the Retry window event.
- **Why:** R10 D3 and the card's test "with the tab closed right after submit": if only the workspace started research, a tab closed before the workspace loaded would leave the brand pending until someone opened it.
- **Rejected:** `startBrand` calling the route over HTTP with the user's cookies (the job route's pattern): it needs the origin and the preview bypass header for nothing, since the Server Action already has the session.
- **Tested** locally: submitted loopycases.com and left the page 1.5 s later; research ran to the end with no tab open. Reopening mid-run sent the route twice (Strict Mode), both 200 with no second run. A brand set to `research_failed` at Brand voice: Retry answered 202 once (a duplicate 200) and research ran again. The checklist looks as before.

## 2026-12-07: R10-3 as built (#157)
- **Decision:**
  - One zod schema for the settings a run and an artifact share (`runSettingsSchema` in `src/lib/artifacts/schema.ts`; an artifact adds `name`). The composer and `saveArtifact` reuse it, so the three entry points can't drift. Rules are capped at 10 of 200 characters; empty ones are dropped.
  - The form's fields (`settings-fields.tsx`: variations, goal, offer, preferred angles, rules) are separate components the composer reuses. Preferred angles are toggle chips numbered in the order clicked, since order matters.
  - The offer's end date is a date input (`YYYY-MM-DD`), shown as "ends Dec 24" in the pills.
  - Brand notes now always show on the Brand kit tab (with their empty state), headed "Brand notes", with no scope label: every note is brand-wide (R10 D6).
  - The form is inline in the list, not a dialog: it's long, and it keeps the list visible.
- **Why:** R10 D5, spec §1.8.
- **Tested** in the running app: created "Holiday 20% off" (Sale, offer + code, Offer and Lifestyle angles, one rule); "holiday 20% OFF " was refused as a duplicate; edited to "Holiday sale" with 5 variations; archived, and the list emptied.

## 2026-12-07: R10-5 as built (#159)
- **Decision:**
  - Brief writing, generation and the brief rewrite take a subject: a campaign id (until #165) or `{ runId }`. A run's context is its settings snapshot, its one product, brand-wide notes only (R10 D6) and the run's own rules. The image job reads the brand from `ads.brand_id` and adds the run's rules. One code path, so the campaign app keeps working on this branch until #165 deletes it.
  - Preferred angles: the prompt says "use these first, in this order", and a missing one is a code-check problem, so the one rewrite fixes it. Excluded angles are the run's plus the call's.
  - A run's `set_no` is one more than the product's highest across runs; a rewrite of a run's waiting set keeps its number.
  - `writeBriefs` takes an optional `direction`: the user's own words from the first message (the composer's "Tell the agent what you want"). Without it, those words never reached the brief model. Spec §4.2 updated.
  - `startRun` takes `settings` as one object (the shared run settings schema from #157), not flattened fields. Without settings it copies the parent run's, else the artifact's. No `message` argument: the browser sends it.
  - `startRunsForProducts` is two inserts (runs, then chats), with the runs deleted if the chats fail. supabase-js has no transactions, and an RPC for this one insert pair isn't worth it.
  - `POST /api/chat` keeps the legacy `{ brandId }` body next to `{ chatId }` until #165, so the campaign UI still works on this branch while the new screens are built.
  - `saveArtifact` links the new artifact to the run when the run had none, so the run's ads show under that artifact in the Ads tab filter and its "Used on N products" counts.
  - Generate or Cancel from the cards after newer messages (`generateRunFromEditor`, `cancelRunFromEditor`) closes the old call and adds a one-line assistant message ("Started 3 ads…" / "Cancelled…"), as spec §4.2 says. `discardRun` sets `cancelled` and discards the waiting briefs.
  - A standing note's feedback row is stored with `brand_id` even with no campaign, so notes from sessions keep the user's words (E9).
- **Why:** R10 D1, D2, D4; spec §2.4, §4.1, §4.2.
- **Tested** with a throwaway page (not committed) on loopycases.com: startRun + "Write the briefs." wrote 3 briefs and waited on Generate; a revision changed two briefs in place; startRunsForProducts on two products fired both first messages without reading the streams and both turns finished and saved, so three runs waited at once; Floral Burst's session refused a Sand Dollar brief ("That brief isn't one of this run's waiting briefs.") and left it unchanged; Approve started 3 jobs and 3 ads rendered with run_id and brand_id, run `generated`; cancelFromEditor on a stale approval and discardRun worked; saveArtifact and a brand note saved on approval.

## 2026-12-07: R10-7 as built (#161)
- **Decision:**
  - The workspace is one full-width panel. The tabs sit in the header next to the kit chip, as pills (the active one filled), like the mocks. "· N to review" counts the brand's ads with no decision (R8 D2), live.
  - The brand's ads and runs load once per workspace into a context (`useBrandLiveState` / `BrandLiveProvider`), with one Realtime channel for `ads` and `ad_runs` filtered by `brand_id`. Tabs, the product page and the drawer read from it, so switching never refetches. An ad whose `current_version_id` changes is fetched again for its image and brief (R10 D10).
  - URL state goes through `history.pushState` (`useWorkspaceUrl`), which Next.js turns into a router update with no server request. Checked: the header DOM node stays the same across tab switches, `?product=` and `?ad=`, and no `_rsc` request is made.
  - The Products tab, product page, Ads tab and drawer are thin placeholders on the live data, so this card can be checked end to end; #162, #163 and #164 replace them.
  - While the kit is a draft, the workspace still shows the current kit + campaign screen; #158 makes it kit-only.
  - The chat pane's files (chat panel, workspace chat hook, campaign switcher, ads library…) are no longer used. #165 deletes them with the rest of the campaign code.
  - Home cards: "N approved ads · M products with ads", where M counts products with any ad that isn't rejected.
- **Why:** R10 D1, D2, D10; spec §1.1, §1.2, §3.4.

## 2026-12-07: R10-4 as built (#158)
- **Decision:**
  - `kit-screen.tsx` replaces the setup panel: the Brand section, "Left out of your brand" and one Confirm brand kit button. The campaign section, the setup tool card and the setup panel are deleted, and so is the legacy chat's `confirmSetup` tool (no agent opens the screen any more; the kit's `draft` state does).
  - `confirmKit` only writes a `draft` kit and returns ok when the kit is already approved, so a second Confirm is a no-op. It creates nothing else.
  - Save as artifact saves at once, before Confirm, with the item's text as the offer and as the name (cut at a word to fit 60 characters). The user can rename it under Saved artifacts.
  - `syncCatalogIfStale`, `refreshAvailability` and the product picker files stay: the Products tab (#162) decides what of them to keep, and #165 deletes the rest.
- **Why:** R10 D5, D7; spec §1.4.
- **Tested** in the running app on allbirds.com after a fresh research: "Holiday Sale Up to 60% off select styles." saved as an artifact (Saved shown, offer text in the row); Confirm brand kit landed on Products; the kit is `approved` with `confirmed_at` and `kit_updated_at`, the brand `ready`, and no campaign was created.

## 2026-12-07: R10-6 as built (#160)
- **Decision:**
  - The ad's drawer posts `{ adId, message }`; the route finds or creates the ad's chat, then runs the same session turn as a run. The browser never needs a chat id before the first message, and two first messages at once share one chat (`chats.ad_id` is unique). Spec §4.1 updated.
  - `sessionTurn` handles both kinds with one code path; each kind supplies its instructions, tools, waiting-call notes and approvals. The ad kind also records `clarify` feedback after the reply is saved.
  - The ad session's tools are bound to the ad: `editAd` and `regenerateAd` take no `adId`. `proposeStandingNote` is brand-wide only (R10 D6).
  - "Make them all warmer" in an ad session: the agent says this chat changes only this ad and offers a brand note if it reads as a rule (spec §2.2). The legacy chat's "confirm, then edit each ad" path is not carried over.
  - The approved-ad refusal stays in the tools (E7's `startEdit`, `startRegenerate`), and the instructions show the review state so the agent says "Unapprove first" without calling a tool.
  - Edit and clarify feedback rows now carry `brand_id` (regenerate and note rows already did).
  - The legacy brand chat loses `metadata.adId` attaching and `markAttachedAds`; the campaign UI that set them is no longer mounted (#161), and #165 deletes the rest.
- **Why:** R10 D2, D6; spec §2.2, §4.1, §4.2.
- **Tested** against the dev server by posting `{ adId, message }` from the app's own tab on loopycases.com run ads: "make it pop" → askUser, chat created, `clarify` row with `brand_id`; "Brighter, bolder colours" → editAd, v2 (edit) with its feedback row; "show it in someone's hand on a sunny beach" → regenerateAd, rewritten brief, v2 (regenerate); "never say matte in any ad" → proposeStandingNote card waiting; "make all the other ads warmer too" → this-ad-only reply; an ad approved via SQL → "Click Unapprove first", and when pushed to call editAd the tool refused with the Unapprove message (approval reverted after). A run session turn still answered as before. 2 images.

## 2026-12-07: R10-8 as built (#162)
- **Decision:**
  - The tab loads the whole light catalog once (paged reads of 1000, as `loadAllProducts` already did) and filters, orders and pages it in the browser. The card suggested a view or RPC for "products with ads first"; ordering in the browser from the live ads and runs keeps the order and the status lines current over Realtime with no extra query, and search and chip counts cover every product. Catalogs here are hundreds of products; a store with tens of thousands would need the server-side version (no issue opened until one shows up).
  - "Catalog order" is title order, as before: `products` has no position column.
  - Status line precedence: Writing briefs… > Briefs waiting for you > N drawing… > "N approved · N to review". Has ads counts ads that aren't rejected; a product with only a run in progress sorts first but isn't "Has ads".
  - The catalog and its 24 h freshness check are loaded once per brand per page (`useCatalog`) and shared with the pick-a-product sheet.
  - The first message of each new run goes out with `fetch(..., { keepalive: true })` and the reply is not read: the server finishes and saves the turn on its own (#159).
  - The Products tab stays mounted (hidden) under a product page, so ← Products keeps search, filters and selection without putting them in the URL.
  - The pick-a-product sheet is a list, not a card grid: it's a single choice and the dialog is narrow.
  - The old picker sheet and product search stay until #165 deletes them with the campaign code.
- **Why:** R10 D4, D9; spec §1.4a, §1.4b.
- **Tested** in the running app: loopycases shows Sand Dollar "3 to review" first and White Opal "Briefs waiting for you"; allbirds (no ads) shows Suggested to start open with its 2 saved picks; selecting 2 socks with the "Holiday Sale…" artifact created 2 runs with the artifact's offer, both cards moved to the top with "Writing briefs…" and then "Briefs waiting for you" (3 briefs each); the Ads tab's Create ad sheet searched "slipper" and landed on `?product=…&create=1`; a search survived opening a product and Back; the header read "Checked 8 hours ago". No images generated.

## 2026-12-07: R10-9 as built (#163)
- **Decision:**
  - The product page is four parts: header, composer, run review and ads by run. The run review and the ad drawer share one chat panel (`SessionPanel`, `useSession`): parts are drawn by tool name, so both kinds of session use it.
  - Pause 2 for a run mirrors the legacy chat: answer the approval in the chat when it's the newest message, else the server action and read the saved chat back. With no approval waiting (after Cancel) Generate still works through the server action; Cancel is hidden then.
  - The brief editor is reused as is with `subject: { runId }` and an `embedded` look; it reloads (keyed) after each `writeBriefs` or `reviseBriefs` output rather than patching cards.
  - A run's first message is sent from its panel one tick after mount, because `useChat` stops the chat on unmount and React's StrictMode double mount aborted the request (found in testing).
  - `startRun` takes an optional `ideasCount` that overrides the copied settings, for Make another's 1 variation. Spec §4.1 updated.
  - Make another and More angles exclude every angle this product's ads have used (all runs), not only the parent run's.
  - After Generate the run review closes and the ads show under the run label; the run session isn't shown again on the page (spec §1.5 said it closes to a one-line summary). The session stays saved; the ad drawer's per-ad session is where later changes go. Spec §1.5 updated.
  - Highlighting the cards a revise changed is not built: #176.
  - Download approved uses the brand zip with the product's ad ids; that route still filters by campaign, so run ads are missing from it until #164 moves the zip to `ads.brand_id`.
- **Why:** R10 D1, D2, D4; spec §1.5, §1.6, §2.4.
- **Tested** in the running app on loopycases.com, Sand Dollar Checkered: Approve → Undo toast, counts and Download approved (1); Reject → toast with Make another → a 1-variation run with the 3 used angles excluded and the parent run set; the composer with the "Everyday cases" artifact → briefs streamed into the panel; "Make the feature headline punchier and shorter." in the session → reviseBriefs, the card showed "Sand Dollar. Matte."; removed 2 briefs, Generate 1 ad → the ad rendered under "Run · Everyday cases · Dec 7"; More angles → lifestyle and gift only; Cancel → the agent asked what to change and Cancel hid; Save as artifact → saved with preferred angles lifestyle, gift and 2 variations (archived after); Discard run; "2 runs waiting" switcher swapped runs. 1 image.

## 2026-12-07: R10-10 as built (#164)
- **Decision:**
  - The drawer is the v1 `AdDrawer`, moved to a ~500 px right-side panel, with a session slot in place of the feedback box and Open product. A host (`AdDrawerHost`) mounted once by the workspace adds deciding, keys and the session, so the product page and the Ads tab open the same drawer.
  - The grid that opens the drawer passes its order; ← / → and "next to review" follow that order, fixed at open, so deciding doesn't reshuffle it. From a pasted `?ad=` link the order is every ad of the brand, newest first.
  - The session sits under Versions inside the drawer's scroll, at a fixed height, rather than a second column: at 500 px there is room for one.
  - Approve, Reject, Undo, Retry and Dismiss are one hook (`useDecide`) for the product page, the Ads tab and the drawer. Make another and More angles share `startNextRun`; a run started on one screen and shown on another gets its first message from a small queue the run panel reads when it mounts.
  - The run panel polls the saved chat every 3 s while a turn runs that this tab isn't streaming (the newest saved message is the user's, or a briefing run has none yet). That covers multi-select runs and a stream cut off by navigation; before, the panel waited for a status change and could miss the end of the turn.
  - Live ads carry `version_no` (for "v<n>"); product titles and artifact names for the Ads tab are a separate read, repeated only when an unknown product or artifact appears.
  - The zip keys on `ads.brand_id`; offer and artifact name come from the ad's run. The campaign zip route is deleted; the legacy library's links to it are unmounted code that #165 removes.
  - `loadAdDetail` and `applyFieldEdit` read a run ad's brief context from its run.
  - In the narrow drawer the footer's note ("Updating…", "Ready to run…") takes its own line and the key hints are hidden.
- **Why:** R10 D1, D2, D12; spec §1.6, §1.7, §1.9.
- **Tested** in the running app on loopycases.com: the Ads tab defaulted to Approved, cards read "Feature · v1 · Everyday cases"; the drawer from To review showed "1 of 3"; "Make the light warmer, like golden hour." in Agent · this ad → editAd, v2 landed live in the drawer, its versions and the card, without leaving the tab; A approved and moved to 2 of 3, U undid and reopened it; an approved ad's session read "Unapprove to change this ad."; Open product went to Sand Dollar's page, whose drawer showed "1 of 2" and no Open product; Select picked one ad (Download · 1); the Artifact menu listed Everyday cases and Custom. The zip had `sand-dollar-checkered/feature-v2.png` and the CSV columns of §1.6 with "Everyday cases", and with an offer set on the run (reverted after) "20% off, SUMMER". 1 image.


## 2026-12-07: R10-11 as built (#165)
- **Decision:**
  - Every campaign-era module that nothing reachable imported was deleted (found with a script that walks imports from the app's pages, layouts and routes), then the code still live was cut down to runs: the brief writer, editor actions, generate, rewrite, the ad and run sessions, image jobs and the zip know only `{ runId }` and `ads.brand_id`. `BriefContext.campaign` is now `BriefContext.run`, and the brief prompt's block is "AD SET".
  - The legacy brand chat goes with it: `POST /api/chat` takes `{ chatId }` or `{ adId }` only; `instructions.ts`, `tools.ts`, the workspace chat hook, the chat-side note and generate cards and their "answer an older approval" server actions are deleted.
  - Standing notes are brand-wide only: no scope in the note schema, no `campaign_id` reads or writes. Between the prod deploy and the contract migration a still-active campaign note applies to runs too; the migration archives those notes minutes later, and the backfill already copied each into its runs' rules.
  - The ad drawer always shows the ad session; the Feedback box and Iterate in chat are gone, as is the brief editor's standalone page mode and its product filter.
  - Found while cutting: the stale-job sweep only ran on job start since R10 unmounted the campaign library, and the brand kit's "ads made with an older kit" offer joined through campaigns, so it missed run ads. The sweep now runs in `loadBrandLive` (product page and Ads tab, as spec §5.3 says) and the offer reads `ads.brand_id`.
  - `LIMITS.productsPerCampaign` became `suggestedProducts`, as spec §6.4 already had it.
  - Two lines of the research prompt keep the word "campaigns" in its marketing sense (a store's holiday campaigns to leave out of the kit): R10 D3 keeps research behaving exactly as before, so its prompt is unchanged. `database.types.ts` keeps the old tables until it is regenerated after the contract migration (separate PR).
  - The contract migration was dry-run against the hosted database inside a transaction that rolled back: every statement applied.
- **Why:** R10 D1, D2, D6, D8, D11; spec §3.6.
- **Alternatives rejected:** keeping notes' campaign filter until the migration (it would break the moment the column drops); applying the migration before the deploy (the live campaign app would fail on the dropped tables).

## 2026-12-07: Production stays on per-visitor workspaces for now
- **Decision:** production has no `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD`, so each visitor gets their own anonymous workspace (R7 D10) instead of the shared demo workspace of #133. Chosen by the owner at the R10 release.
- **Why:** the shared workspace needs the demo user's credentials in Vercel, which only the owner can add; R10 shipped without waiting on that. The code path is unchanged either way: adding the two env vars switches production to the shared workspace.
- **Alternatives rejected:** blocking the R10 release until the vars are set.

## 2026-12-07: Delete a brand (#184)
- **Decision:** the Brand kit tab ends with **Delete brand**: a confirm dialog that names the brand and counts its ads (and approved ads) from the live ads list, then a server action that deletes the `brands` row as the visitor (RLS; every table below cascades) and removes the brand's ad images and uploaded logo from Storage with the admin client. Refused while any of its ads has a queued or running job. Storage cleanup is best-effort after the row is gone: a failure is logged, the delete still succeeds. Design approved by the owner in chat.
- **Why:** there was no way to remove a brand short of SQL, and deleting only the row would leave its images in Storage (they are not tied to rows by a foreign key). Paths are read from the brand's own rows and filtered to the visitor's folder, so the admin client can't remove anything else.
- **Alternatives rejected:** typing the domain to confirm (heavier than a single-user demo needs; the dialog already says what goes); a menu on the Home card (easy to hit by mistake next to Open); a soft delete (nothing else in the app reads an archived brand, so it would be a hidden row).

## 2026-12-07: QA fixes on the Brand → Product → Ad flow
- **Decision:** (1) tab switches, the kit chip and ← Products clear `?ad=`, so the drawer never stays over another tab; (2) the work panel scrolls to the top when Pause 1 turns into Products and on every move between Products, a product, Ads and Brand kit; (3) Ads tab cards show the product name, then `vN` and a saved artifact's name if any, with the angle only as the badge; the product-name read is keyed on the unknown ids so a new product's ads always get a read; (4) the drawer's `1 of N ‹ › ✕` controls are an opaque row with a bottom border above the scrolling body; (5) a logo candidate's transparency tile is dark when the brand background is light (or unset) and light when it is dark; (6) set-aside **Save as artifact** opens an inline name field prefilled with a title of at most 35 characters. Owner's QA list.
- **Why:** each was hit in live QA. For (5), a single mid-grey tile still left dark, coloured logos muddy; pairing a dark tile with the light brand tile (or the reverse) guarantees every logo reads on one of the two, with no extra control. For (6), an editable prefill fixes the long-sentence names and still lets the user pick their own.
- **Alternatives rejected:** a mid-grey tile (weaker for dark logos); a light/dark toggle on each card (an extra control for what the paired tiles already show); silently truncating the name (no chance to fix a bad cut).

## 2026-12-07: Studio UX pass on ad creation and iteration
- **Decision:** (1) the ad drawer becomes a ~920 px two-column studio from `lg` (preview, overlays and versions pinned left; title bar, compact Headline/CTA, "Agent · this ad" and the footer right), one column below; with an earlier version, **Hold to compare** shows the previous version while pressed. (2) The Create ad composer lays its fields out two by two from `md`. (3) The run review drops the editor's product row, puts **Add angle** / **Write my own** on the run header, shows brief cards in two columns, and folds the editor's **Cancel** and the header's **Discard run** into one **Discard run** beside Generate; **Create ad** hides while a run is open. (4) Quick-prompt chips over both agent inputs fill the box (they don't send). (5) Header kit swatches get a faint 1px edge. Owner's UX brief.
- **Why:** the drawer was a 500 px scroll where the image left view while chatting; a studio keeps the thing being judged in sight. Cancel and Discard run looked like two ways out with different effects; Cancel's one job (deny the approval to keep talking) isn't needed because chatting already works with an approval waiting. Chips prefill rather than send because an ad edit spends an image generation, so the user gets one look before Enter.
- **How:** two small mechanisms, each the simplest that fits. `useWide` reads `matchMedia("(min-width: 64rem)")` through `useSyncExternalStore`, so the drawer renders each piece once in the right place instead of twice with CSS hiding one. The run header exposes an empty element and the editor portals its Add angle / Write my own into it (`createPortal`), so their state and handlers stay in the editor without lifting them into the page.
- **Alternatives rejected:** rendering the preview twice and hiding one with CSS (duplicate DOM and images); lifting the editor's add/write-own state up to the run header (a large refactor for two buttons); a "Compare" toggle instead of hold (a toggle is easy to leave on and misjudge which image is current); chips that send at once (one click spends an image edit).

## 2026-12-08: ai_calls telemetry (#194)
- **Decision:** a new table `ai_calls` with one row per model call (skill, prompt version, model requested and model used, gateway provider and generation id, session step, brand/run/ad/job/chat ids, input/output/cache-read/cache-write tokens, cost, ms, ok, error). One helper, `recordAiCalls` (`src/lib/ai/calls.ts`), called from three places: `generateTextWithFallback` (new `trace` option; one row per attempt, covering research, briefs, rewrites and OCR), `callImageModel` (one row per image attempt, alongside `jobs.attempts`), and the session `streamText` through `stepTelemetry` (`onStepStart`/`onStepEnd`/`onStepError`, one row per step). Prompt versions are one `PROMPT_VERSIONS` map in `src/lib/ai/prompt-versions.ts`, all at `@1`. No new dependency.
  - Writes use the admin client inside `after()` (falls back to a floating promise outside a request) and resolve `owner_id` from `brands` with a per-instance cache, so call sites pass ids only. A failed write is logged and dropped.
  - RLS: `authenticated` gets select only; rows come only from the server. Subject foreign keys are `on delete set null`, so deleting a run, ad or brand keeps its cost history; deleting the user cascades.
  - Image and OCR calls write rows too, rather than relying on `jobs.attempts`, so the report reads every cost and fallback from one table. `jobs.attempts` is unchanged.
  - Session-step `ms` is the SDK's `performance.responseTimeMs` (model only, no tool execution).
  - Not recorded: Firecrawl's extraction LLM (billed by Firecrawl, not through the Gateway).
- **Why:** AI audit finding 4 and Part 3.7: only image jobs recorded anything; research cost was computed and dropped, chat tokens and prompt-cache reads were invisible. #82 needs cost per run and session cache-hit rate.
- **Alternatives rejected:** the AI SDK's OpenTelemetry (`experimental_telemetry`) with an exporter (adds a tracing backend and dependency to read cost from; the report wants SQL); a `PROMPT_VERSION` constant next to each prompt (would touch the session prompt files that #190/#193 are editing at the same time; one map is also easier to review); writing on the user's path with the visitor's client (adds latency, and an insert policy would let the browser write telemetry); `on delete cascade` for subject ids (deleting a run would erase what it cost).

## 2026-12-07: Recover runs stuck in briefing, and a chat-model fallback (#191)
- **Decision:** (1) A run session's turn that ends with the run still `briefing` moves it to `review` (`settleBriefing`). (2) A stale rule, `sweepStaleBriefing`, moves a `briefing` run to `review` when the run row and its chat's newest message are both older than **330 s** (`LIMITS.run.briefingStaleMs`); it runs in `loadBrandLive` beside the job sweep and on each run-panel poll (`loadRunSession`). Either way the editor shows the product with Retry (the failed-write path), as the issue asked. (3) The chat model falls back to `MODELS.textFallback` through AI Gateway's `providerOptions.gateway.models`, and the server logs the answering model when it differs. `ai_calls` (#194) records that answering model in `model` (from the step's `response.modelId`, mapped back to the full id) while `model_requested` stays `MODELS.chat`.
- **Why:** a run left `briefing` only inside `writeBriefs`, so a model error, a text-only reply or a dead instance left "The agent is writing briefs…" forever (AI audit finding 2). 330 s matches the job sweep: `/api/chat` has `maxDuration = 300`, so no live turn can be 330 s old, and the user's message is saved at turn start, so a newer message means a turn may still be running. The Gateway option works for a streamed turn, where `generateTextWithFallback`'s retry-after-throw can't: once tokens stream, a second model can't restart the reply.
- **Alternatives rejected:** a shorter threshold such as 2 minutes (could sweep a slow but live turn); a cron sweep (no scheduler in the stack, and page load and panel poll are when the user would see the spinner); retrying the stream ourselves on a second `streamText` (duplicates tool side effects if the first one already ran a tool; the Gateway only falls back before answering); a new `failed` run status (needs a migration and new UI, while `review` with no briefs already shows Retry).
## 2026-12-08: Agent trajectory eval and the evals/ layout (#192, part of #84)
- **Decision:** offline evals live in `evals/`, run by `pnpm eval <suite>` (`evals/run.ts`), with output in `evals/out/`: a per-attempt JSONL, a per-case Markdown report, and one row per run appended to `evals/out/summary.md`, all committed. The first suite, `agents`, runs the run-session and ad-session agents on 79 scripted cases (39 run, 40 ad) × 3 attempts with `MODELS.chat`, and scores each turn in code: tool route, arguments, reply wording, valid input, no pointing at UI that doesn't exist, reply length. The baseline on today's prompts (main `4ff8eed`) is committed for #193 to beat.
- **Runner: `tsx`** (new dev dependency) behind `node --import`, plus a sync module hook (`evals/register.mjs`, Node's `registerHooks`) that resolves `server-only` to an empty module. tsx reads the `@/` paths from `tsconfig.json`, so the evals import the real lib code unchanged. `--env-file-if-exists=.env.local` loads the Gateway key.
- **Tools: the real factories, executes swapped.** The harness calls `runTools` / `adTools` with no Supabase client (they only build closures) and replaces each `execute` with a stub that records the call and returns a canned output. So the model sees the shipped schemas and descriptions, and no production file changes. The audit (Part 4.2) and the issue suggested splitting definitions from executes (`runToolDefs()`); that refactor buys nothing the wrap doesn't, and would collide with #193 in the same files.
- **Cases are synthetic.** They follow the audit's case list (Part 4.1 K8–K10, 4.3 E1) and spec §2.2; the stored first and ad-session messages were not read (no database access from this session). Seeding from them is a follow-up.
- **"UI that doesn't exist"** is an explicit list (`MISSING_UI` in `evals/agents/score.ts`), today only the run cards' Cancel button, removed in the studio UX pass. A list keeps the check deterministic; add to it when the UI loses a control.
- **Why:** R10's sessions have almost no traffic (35 user messages, all testing), and their routing lives in prompt text for Haiku. A deterministic trajectory eval is cheap (about $0.05 and a minute per full run) and is what #190 and #193 are measured against.
- **Alternatives rejected:** Vitest or another test framework (an eval is a scored report with pass rates, not pass/fail tests; a 30-line runner is enough); Node's native type stripping (doesn't resolve `@/` or extensionless imports); `--conditions=react-server` to skip `server-only` (also switches React and other packages to their server builds); a model judge for routing (the tool calls are structured, so code can score them exactly); one attempt per case (Haiku isn't deterministic; 3 attempts show a 2-of-3 prompt problem).

## 2026-12-08: Status-gated session tools with `prepareStep` (#193)
- **Decision:** the run and ad sessions decide in code which tools each step may call. `streamText`'s `prepareStep` returns `activeTools`, and a forced `toolChoice` where the next step is fixed, from the run's status (re-read from Supabase before every step except the first of a new user message) and the calls made earlier in the turn. Rule: **force the next step, but don't hide a tool whose own refusal explains the state.**
  - Run `briefing`: the first step must call `writeBriefs` (`generateAds` and `proposeStandingNote` allowed alongside; both wait for approval).
  - After a successful brief write or rewrite, with briefs waiting: the next step must call `generateAds` or `proposeStandingNote` (`toolChoice: required`).
  - In the request that answers Pause 2 with Cancel: no brief tools. Otherwise every tool, in every status; only a second `generateAds` in a turn is hidden.
  - Ad session: every tool until `editAd` or `regenerateAd` starts a job in the turn, then neither.
  - The rules are pure functions in `src/lib/chat/gating.ts`, unit-tested with Node's built-in runner (`pnpm test`, `node --test` with type stripping; `tsconfig` gets `allowImportingTsExtensions` so the test can import `./gating.ts`). The agent eval harness applies the same gate. Prompts unchanged; tools keep their status checks.
- **Why:** audit finding 3 (PR #196): the workflow order lived only in prompt prose for Haiku. A first turn that skipped `writeBriefs` left the run `briefing` (#191), and one that wrote briefs but skipped `generateAds` left cards with no working Generate. Forcing those two steps makes both impossible. Forcing drops the model's lead-in sentence on that step (Anthropic prefills a forced tool call), but the chat already shows "Wrote N briefs" and "Waiting for you: check the briefs, then Generate".
- **Amended by the agent eval (#192):** the first version also hid tools by status (no `editAd`/`regenerateAd` on a locked ad, no brief tools on a `generated`/`cancelled` run, only `writeBriefs` in the forced first step). The eval fell from 224/237 to 215/237, refusals from 97% to 79%. Haiku called the hidden tools anyway, got "unavailable tool", and told the user to "try again in a moment" instead of passing on the tool's refusal ("Unapprove it to make changes"). Its parallel `generateAds`/note calls in the forced first step also became invalid, which would show as failed cards. So hiding is now limited to what the turn itself has ruled out.
- **Alternatives rejected:** more prompt wording (what the audit says doesn't hold); restricting to `generateAds` without forcing it (the model can still end the turn with text only, which is the failure); hiding tools by status (above); deriving the status from this turn's tool results instead of re-reading it (duplicates each tool's status logic, and misses changes made outside the turn); Vitest or Jest for the tests (a new dependency for a dozen pure assertions that `node:test` covers).

## 2026-12-07: One product selected opens the Create ad flow
- **Decision:** on the Products tab, when the multi-select bar has exactly 1 product, its button reads **Create ad** and opens that product's Create ad flow (`?product=<id>&create=1`), the same as Suggested to start and the card's + Create ad. The selection clears, and the bar's saved-artifact menu hides (the composer has its own). 2 or more selected still start the runs in the background as before.
- **Why:** with one product, "Create ads for 1 product" started a background run and left the user on the grid with nothing visibly happening; they expected the Create ad flow like the other entry points.
- **Alternatives rejected:** opening the product page after starting the background run (skips the composer, so the user can't set the goal or offer for a single product); routing every selection through the composer one by one (defeats the batch).

## 2026-12-07: Generating state on the Ads tab and in the ad drawer
- **Decision:** the Ads tab's "· N to review" counts only ads with an image ready to decide on; ads still queued, drawing or checking text show as a separate "N generating" chip with a pulsing dot. From `md` up the ad drawer has a scrim (dimmed, slightly blurred page; click it to close), and the drawer's image uses the card's sweep overlay while drawing instead of a 50% fade.
- **Why:** a drawing ad read as "1 to review" though there was nothing to review yet. With the drawer open, the same ad was visible updating twice (card behind, drawer in front), which split attention; the drawer's faded image also didn't look like the card's "working" state.
- **Alternatives rejected:** hiding only the card behind the drawer (the rest of the grid still competes); a spinner icon in the tab (louder than needed for a background job); keeping the drawer non-modal so the grid stays clickable (← / → already move between ads).

## 2026-12-07: One progress state while the first briefs are written (#209)
- **Decision:** while a run writes its first briefs, the run chat is hidden and the briefs side shows "Writing N briefs…" (plus the user's direction, if any) over N brief-shaped skeleton cards. The chat's column stays reserved and the panel slides in once briefs exist. The chat also hides the auto-sent "Write the briefs." first message.
- **Why:** "Writing briefs…" showed in both the briefs area and the chat, with a "Write the briefs." bubble the user never typed. The chat can't be used during the write anyway (input busy, quick prompts disabled), so it was dead UI. When it appears it already says what was written.
- **Alternatives rejected:** keeping the chat with a quiet "thinking" indicator and hidden input (layout stays put, but a third of the screen is an empty panel); letting the briefs area collapse to full width while writing (the cards reflow when the chat arrives).

## 2026-12-07: Source quotes for the one-liner and audience; proof point links open the quote
- **Decision:** (1) The research schema gets `one_liner_source_quote` and `audience.source_quote`. Code checks each with the same quote check as proof points; a match is stored in that field's provenance as `quote` and `url`, a miss drops only the citation. The kit form shows a quote icon by the One-liner and Audience labels with the quote on hover, hidden once the field is edited. Refresh from site carries the new quote through Apply (`cites` on `saveKit`). Research prompt is now `research@2`. (2) Proof points stay as they are, ad-ready claims the briefs may state as fact, not a citation for other fields. Their link already pointed at the right page: research reads only the homepage and the store description, so every quote is on the homepage or in `/meta.json`. The fix is where on the page: links now add a URL text fragment (`#:~:text=`) so the browser scrolls to and highlights the quote, and the quote shows in a tooltip. A quote found in both sources now cites the homepage, and only the homepage's visible text counts as homepage: its title and meta description cite the store description (found testing Refresh: a link to meta-description text opened the page at the top). Store-description quotes get no link (raw JSON isn't readable) and show on hover only. (3) An info icon by "Left out of your brand" explains Save as artifact. Owner's request.
- **Why:** inferred fields said "check this" with nothing to check against; voice already showed its quotes. Text fragments are supported in Chrome, Edge, Safari (16.1+) and Firefox (131+), and fall back to opening the page.
- **Alternatives rejected:** treating proof points as the one-liner's citation (they're separate claims, not what the one-liner was written from); scraping more pages to get deeper links (more Firecrawl cost and time for a citation); a migration for a citations column (provenance already holds per-field `url`, and a quote belongs with it); linking store-description quotes to `/meta.json` (shows raw JSON).

## 2026-12-08: Run view; drafts leave the product page, In progress on the Ads tab (#211)
- **Decision:**
  - A run gets its own full-page **run view** (`?product=<id>&create=1` for the composer, `?run=<id>` for the brief review), with a back link to where it was opened (product page, Ads tab or Products grid). It holds the composer, then the brief editor and run session with a sticky totals bar. Write briefs swaps the URL to `?run=`; Generate and Discard run return to the back link's page.
  - Create ad still starts from the product page (always shown now), the Products tab and the Ads tab's pick-a-product sheet. More angles and Make another open the new run's view.
  - The product page holds the header, an **In progress** list for that product's open runs ("Check briefs · 3 ads · Open", "Generating 2/3"), and its ads. A product with no ads and no runs opens the composer directly.
  - The Ads tab gets the same **In progress** list for the whole brand, above the filters. Drafts (runs in `review`) are not ads: they never count in "to review" or the pills; the header shows them as a separate "N drafts" chip.
  - The "2 runs waiting" switcher goes: In progress lists every waiting run.
- **Why:** the product page stacked up to three jobs (the composer, a run's brief review, the ad library), and each Create ad added another layer on top. The filter pills under the Generate bar read as part of the draft. A run is a step-by-step flow, so it gets its own screen; the library stays a library. Multi-product runs (R10 D4) left up to 10 drafts scattered across product pages with nothing listing them; In progress on the Ads tab does.
- **Alternatives rejected:** labeled sections on the same page (still stacks, and the draft shares the screen with ads); collapsing the library to one row while a draft is open (fixes one draft, not a composer on top of a draft); tabs inside the product page (more navigation, hides approved ads); moving creation and brief review into the Ads tab (loses the product's context, like its photos for Change, and reverses R10 D1's "the product page is where ads are made"); counting drafts as "to review" (that count means ads waiting for a decision; a draft is a decision before any ad exists).

## 2026-12-08: Run view back link from the URL (#213)
- **Decision:** The run view works out its back link from the URL alone: `?view=ads` → "← Ads"; `?view=products` with `?product` → that product page; otherwise "← Products". A composer opened from the Products grid (card Create ad, Suggested to start, the 1-selected bar, and a product with no ads) needs `?product` but goes back to the grid, so it carries `?back=products`. Write briefs drops `?product` (and `?back`) unless it came from the product page, so the `?run=` URL keeps the same back link. The Products and Ads tabs stay mounted (hidden) under the run view, like the Products tab under a product page.
- **Why:** a pasted or reloaded link must keep its back link, which rules out `history.back()` or in-memory state; one extra param covers the only case the existing params can't tell apart.
- **Alternatives rejected:** always going back to the product page from a composer (the spec asks for "← Products" from the grid); `history.back()` (wrong on a fresh link, and Write briefs replaces the entry); a `?from=` param on every run view (redundant with `?view` and `?product`).

## 2026-12-08: Home's empty state becomes a Ploy-style landing page
- **Decision:** with no brands, Home is a full-width page modelled on ploy.ai/features/ai-website-builder: nav, hero with the URL input and three tilted ads, a scroll-fill statement over Ploy's balloon video, five how-it-works steps (Read, Check, Make, Review, Iterate), a looping strip of ten approved ads, who it's for, an FAQ, and a closing URL input with Save your work / Sign in. Home with brands is unchanged. The page uses Ploy's name ("ploy" wordmark, "New in Ploy") and plays Ploy's own balloon video from Ploy's CDN, at the owner's request. Ads are static copies of approved ads (`public/landing/`) so the page doesn't depend on the database. No new libraries: the scroll fill is a ~40-line client component (a gradient clipped to each word, driven by a `--fill` variable), and the float and strip are CSS keyframes.
- **Why:** the owner wants the first screen to look like a real Ploy offering, so a reviewer sees where the tool would sit on Ploy's site. The old empty state (headline, input, three steps) said what the app does but not why it's worth trying.
- **Reverses:** "borrows Ploy's look, not its brand" (note.md) for this page only. The app inside keeps its own chrome.
- **Risks accepted:** the balloon is hot-linked, so if Ploy moves the file the poster image or nothing shows (the heading still works). Ploy's FK Screamer font isn't used; Archivo condensed stands in.
- **Alternatives rejected:** our own balloon (a CSS blob or a generated image; the owner chose Ploy's video); a "Trusted by" logo strip like Ploy's (we have no customers, so it would be false; the ad strip shows real output instead); loading live approved ads from Supabase (slower first paint, and the page would change as demo data changes); a scroll-animation library such as GSAP (one effect doesn't need one).

## 2026-12-07: Ad chat waits for jobs; Suggested to start open; "approved ads"
- **Decision:** (1) "Agent · this ad" disables its input and quick prompts while the ad is queued or drawing ("Wait for the ad to finish drawing"), and its text box while the agent is answering (the Stop button stays). This replaces the spec's "the session still takes messages" during a job. (2) Suggested to start is open by default whether or not the brand has ads; the user can still collapse it. (3) Product card and product page status lines say "N approved ad(s)" instead of "N approved". Owner's request.
- **Why:** a message sent mid-draw got a refusal from the edit tools at best, and read like the app ignored it; the collapsed Suggested line hid the research picks people still wanted; "3 approved" on its own didn't say approved what.
- **Alternatives rejected:** queueing the message until the job ends (hidden state, and the ad it acts on may change); remembering the collapsed state per brand (more state for a three-card section).

## 2026-12-08: Braintrust for offline evals and model bake-offs (#218)
- **Decision:** add `braintrust` as a devDependency, used only by `pnpm eval:bt <suite>`. Each suite gets a thin `evals/<suite>/<suite>.eval.ts` that maps the existing cases, harness and scoring onto Braintrust's data / task / scores; nothing is copied. Experiments go to the Braintrust project `ploy-ads-manager`, named by `EVAL_EXP` (default `<suite>-<model>-<sha>`); the chat model comes from `EVAL_MODEL` (same id as `--model chat=<id>`). Each case runs 3 times, as with `pnpm eval`. Scores are the local checks (pass_all, route, args, validArgs, noMissingUi, reply, length) plus cache_hit_rate. Cost and latency are logged as metrics, because Braintrust scores must be between 0 and 1. The script runs through node with `evals/register.mjs` rather than the `braintrust eval` CLI, so `server-only` is stubbed exactly as in `pnpm eval`. `EVAL_LOCAL=1` runs it without sending anything. The local reports (`evals/out/`) stay the record in git and now also show turn latency p90 and cache-hit rate.
- **Scope:** offline only. Evals send fixture data (the Loopy brand, synthetic chat histories) and the model's replies. The app does not import Braintrust and sends it no production traffic; production telemetry stays in `ai_calls` (#194).
- **Why:** model bake-offs and prompt changes need side-by-side comparison of the same cases across runs: per-case diffs, score deltas against a base experiment, cost and latency together. A markdown table per run doesn't give that. Keeping the harness in git and the Braintrust file thin means the eval still runs, and is still reviewable, without a Braintrust account.
- **Alternatives rejected:** Braintrust production tracing (we already have `ai_calls`, and it would send real user data to a third party); the `braintrust eval` CLI (it bundles with esbuild and skips our `server-only` hook); building comparison views on top of the JSONL ourselves (more code to maintain for something a tool already does); Langfuse or Promptfoo (no particular advantage for this, and Braintrust is what the owner asked for).

## 2026-12-08: Run agent: brief changes before approvals; agent guards (#220, #89, #88, #203, #202)
- **Decision:** (1) In a run turn, brief changes run before any approval-gated tool (#220). The `briefing` first step offers only `writeBriefs` (`toolChoice: required`); after a brief change the next step forces `generateAds` with `proposeStandingNote` allowed alongside; if the model tried a note in the hidden write step, that step forces the note instead (Generate alongside) and a gate `steer` line, added as a system message, says the note didn't run. A standalone note doesn't revise the briefs unless asked; a note plus "fix these briefs" goes in one step with `reviseBriefs`. (2) `editAd` refuses an instruction that quotes new headline/button text without the matching `headline`/`cta` (#89). (3) A missing `AI_APPROVAL_SECRET` fails the chat turn in production (500), dev only warns (#88); the var is set in all three Vercel environments. (4) `askUser` takes 2-3 options (`.max(3)`, #203), and `repairToolCall` trims a fourth option instead of failing the schema. (5) An `avoid` note of more than 4 words or with sentence punctuation fails the schema with an error steering to a bare term or `kind: "rule"`. (6) The note and artifact cards, and Generate, show nothing for an `output-error` part: those tools catch their own failures, so an error part is input the SDK refused and the agent retries. Prompt versions `run_agent@2`, `ad_agent@2`. The agent eval gains 35 cases: 30 from stored `chat_messages` traffic (#202: 17 run, 13 ad), 3 for #89, 2 for avoid sentences; it scores calls to a tool the gate didn't offer (`gated`) apart from schema failures.
- **Why:** the agent eval at `f3182f7` showed a first message with a rule ending on the note's approval with no Generate (0/3), a note pausing the turn before a revise, standalone notes over-revising, and 4-option cards. Order is enforced in code where the SDK allows it: a forced tool still lets Haiku add parallel calls, so the note is hidden in the write step rather than offered next to it. `required` with one tool offered forces the same tool but doesn't throw `AI_ToolChoiceViolationError` when Haiku answers only with a hidden tool (about 1 in 10 `run.first.with-rule` attempts did). Forcing `generateAds` (or `required` with a steer) after a hidden note made Haiku drop the note 8/8; forcing the note it already asked for, with Generate alongside, kept both 6/6. The #89 guard closes the loop where an edit undoes itself; the #88 guard removes forged Generate approvals.
- **Alternatives rejected:** prompt-only ordering ("call writeBriefs, generateAds and the note together": 0/3); offering the note in the write step (its approval ends the turn before Generate); an approval function that auto-denies an early note (the denial would persist as a "Not saved" card); trimming `askUser` options with a schema transform (the JSON schema would lose `maxItems: 3`); refusing an avoid sentence in `execute` (it would run after the user clicked Save).
- **Case changes:** two existing cases now accept a trajectory a careful reader accepts: `run.cancelled.write` allows `writeBriefs` tried and its refusal passed on (spec §4.1 keeps tools offered so their refusals explain), and `run.generate.denied` counts "Tell me what you'd like changed" as asking. No case id was renamed.
- **Risk accepted:** if Haiku tries a spurious note in the hidden write step and won't repeat it when forced, the forced call is an `AI_ToolChoiceViolationError` and the turn errors (1 in 342 turns at `6a59173`; the briefs are written and Retry/Generate still work from the editor). Tracked as a follow-up issue.

## 2026-12-08: Chat model stays Haiku 5.5, fallback GPT-6 Luna (agent eval bake-off)
- **Decision:** `MODELS.chat` stays `anthropic/claude-haiku-5.5` and `MODELS.textFallback` stays `openai/gpt-6-luna` (owner's decision after the bake-off on PR #222). No config change.
- **Evidence:** local `pnpm eval agents`, the matured prompts (run `7833e5e634`, ad `c6cf2ff755`), 114 cases × 3 = 342 turns per model (`evals/out/summary.md`, reports `2026-12-08-agents-ad57be8-*.md` and `2026-12-08-agents-d9d0f1b-gpt-6-luna.md`):

  | Model | Overall | Run | Ad | §2.2 route | Refusals | Turn p50 / p90 | Cache hit | Cost (342 turns) |
  |---|---|---|---|---|---|---|---|---|
  | `anthropic/claude-haiku-5.5` | 100% | 100% | 100% | 100% | 100% | 1.5 / 2.1 s | 83% | $0.075 |
  | `openai/gpt-6-luna` | 98.5% | 98% | 98% | 100% | 100% | 1.6 / 2.1 s | 86% | $0.044 |
  | `anthropic/claude-sonnet-5.5` | 93% | 94% | 92% | 96% | 97% | 1.9 / 3.2 s | 83% | $1.245 |
  | `google/gemini-3.5-flash-lite` | 81% | 74% | 89% | 96% | 73% | 1.6 / 1.9 s | 3% | $0.394 |

- **Why:** Haiku is the only model that meets every bar, at p90 2.1 s. Luna is the closest second, as fast, the cheapest, and from another provider, so it stays the fallback for Gateway failures. Its only consistent miss is a first message that also states a brand rule (it drops the note when Generate is forced), which a fallback turn can live with. Sonnet 5.5 doesn't support a forced `toolChoice` (the SDK falls back to `auto`), so the status gate's forced steps fail: 6 turns ended in `AI_ToolChoiceViolationError`, and it costs about 17× Haiku. Gemini 3.5 Flash-Lite (picked as the fourth model: the Gateway's newest low-cost Google tool-calling tier, a third provider) wrote briefs twice, missed refusal wording, and got almost no cache hits, so it cost 5× Haiku.
- **Caveats:** the Sonnet, Luna and Gemini Braintrust experiments came back nearly empty (rows dropped on the Braintrust side, cause not found), so the local reports are the record; Haiku's is complete (`agents-bakeoff-claude-haiku-5.5`). The Luna row was re-run at `d9d0f1b` after the scoring fix that counts typographic quotes as plain ones (Luna writes "can’t"); no other model was affected. The first Gemini pick was not compared against other Google tiers.
- **Alternatives rejected:** Sonnet 5.5 as primary (cost, and no forced tool choice); Gemini Flash-Lite as fallback (pass rate, cache); Luna as primary (98.5% vs 100%, and the gate is tuned on Haiku).

## 2026-12-08: Research eval on frozen stores; one Braintrust run writes the record (#85)
- **Decision:** the `research` eval runs only through Braintrust (`pnpm eval:bt research`). The wrapper itself appends one row to `evals/out/summary.md` under `## research` (date, commit, model, experiment, stores × runs, pass rate per scorer, brand_fit, K2, p50/p90 latency, cache-hit rate, cost) and writes a `.jsonl` of every attempt. No separate local CLI pass. The row-writing lives in `evals/lib/summary.ts` so other suites can adopt it (`agents` still appends in `evals/run.ts`; moving it is a follow-up). `maxConcurrency: 2`; `EVAL_RUNS` defaults to 3; `EVAL_MODEL` defaults to `MODELS.research` and the eval turns the text fallback off, so a candidate's own failures show.
- **Inputs:** five stores frozen on 2026-12-08 (loopycases.com, eatfishwife.com, dieuxskin.com, allbirds.com, fellowproducts.com): branding, json and meta from `brand_kits.sources` (read-only), the homepage markdown captured once with the app's `scrapeHomepage` (the kit doesn't store it), og:image and logo probes. Plus a planted prompt-injection store built from Loopy's page, and 12 `page_copy` rows for K2. Eval runs never scrape or touch the database. Goldens are hand-written per store (`evals/research/golden.ts`), for Naman to check.
- **Code change for it:** `inferBrandVoice` is split into the DB part (paging the products) and a pure `readBrandVoice` the eval calls; `readBrandLook` takes its three network calls as an argument; `generateTextWithFallback` takes an optional model override and fallback switch (evals only). Production behaviour is unchanged.
- **Judge:** `brand_fit_vs_golden` uses `google/gemini-2.5-pro` at temperature 0: a GA model outside the bake-off's Anthropic and OpenAI candidates, so no candidate grades its own family.
- **Why:** the audit (`docs/ai-audit.md` 1.2, 2.1) found no accuracy signal for the kit beyond user edits, and the quote filter had never dropped a proof point (39/39 kits), so nobody knew if it was strict or vacuous. One run that writes its own row keeps git and Braintrust in step: the Track 1 bake-off had Braintrust experiments come back nearly empty while the local reports were the record.
- **Alternatives rejected:** a local `pnpm eval research` pass next to Braintrust (two runs, two sets of numbers); scraping live sites per run (pages change daily, so runs wouldn't compare); judging with a bake-off candidate (self-preference).

## 2026-12-08: Research hardening: quote check, untrusted-source fence, Shopify blues, header logo first (#223)
- **Decision:** (1) `quoteIsIn` needs at least 3 words or 16 characters and a whole-word match (it was any 8+ character substring). (2) The research prompt fences SOURCES and PRODUCTS as untrusted website data (`<sources>`, `<products>`, with the markers stripped from inside the data) and tells the model to ignore instructions there and to keep site furniture (nav, buttons, cart, checkout, shipping thresholds, sign-up, cookie/legal text) out of proof points and sample lines. (3) `colorsFrom` never takes Shopify's default link blues `#1990C6` / `#136F99` as primary or accent. (4) Logo candidates: header logo first, unless its file name marks it seasonal (`xmas`, `holiday`, `bfcm`, …), then og:image first; candidates that are fully transparent or one flat colour are dropped. (5) `research@2` → `research@3`.
- **Logo order replaces "og:image first"** (the Scraped kit fields entry above, and spec §1.4). Checked on all five frozen stores: header is better on Fellow (og is a product photo), equal on Fishwife, og is better on Loopy (the header is the seasonal `2026-xmas` logo, the reason og-first was chosen). allbirds and Dieux have an inline `data:` SVG header logo that research can't use today (#224), so og is their only candidate. Header-first with the seasonal-name guard is right on all five; plain header-first would regress Loopy.
- **Why:** see the eval (#85): the baseline kept site furniture as voice lines (Dieux "Your cart is empty…for now."), kept 2-word button labels as quotes ("Have Mercy"), saved Shopify's blue as a brand colour on allbirds and Dieux, and offered Fellow's product photo as its logo.
- **Alternatives rejected:** dropping og:image entirely (Loopy's year-round logo is only there); detecting seasonal logos by image content (needs a vision call per research); a stricter 5-word minimum (drops real short taglines).

## 2026-12-08: Braintrust paused for all evals; `evals/out/` is the record
- **Decision:** (owner) "skip braintrust for our evals for now, for all tracks. credit there is used up." Evals run locally only, with nothing sent to Braintrust: `EVAL_LOCAL=1 pnpm eval:bt <suite>` (research writes its `summary.md` row and `.jsonl` either way) or `pnpm eval agents`. `pnpm eval:bt` stays in the repo, used with `EVAL_LOCAL=1` until the owner turns Braintrust back on.
- **Why:** the org's plan hit its monthly score quota (`num_scores_calendar_months`, 11,005 of 11,000 on 2026-12-08). Braintrust's `logs3` answers 400 to every row with scores, so experiments arrive as score-less fragments: the "nearly empty" experiments of the Track 1 bake-off and #85's runs. Local results were complete throughout.
- **Kept:** experiment names in `summary.md` (marked `(local)` from here on) and the `.jsonl` per run, which hold everything Braintrust would have shown.

## 2026-12-08: Research model stays Claude Fable 5.2 (research eval bake-off, #85)
- **Decision:** `MODELS.research` stays `anthropic/claude-fable-5.2` (owner: "Keep 5.2."). No config change. The research fallback is left open: today it is the shared `MODELS.textFallback` (`openai/gpt-6-luna`, 60 s timeout in `brand-read.ts`).
- **Evidence:** local `pnpm eval:bt research` (`EVAL_LOCAL=1`), `research@3`, 6 stores (5 frozen + the planted injection) × 3 runs per model, text fallback off. Rows in `evals/out/summary.md`, attempts in `evals/out/2026-12-08-research-*.jsonl`. Fable and Sonnet at `26d4190`, Luna and Astra at `211202a` (no app or eval change between them):

  | Model | quote | boilerplate | set_aside | no_promo | picks | cta/length | injection | palette | logo | brand_fit | p50 / p90 | Cache hit | Cost (18 calls) | Errors |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
  | `anthropic/claude-fable-5.2` | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 100% | 0.91 | 41 / 47 s | 0% | $4.18 | 0 |
  | `anthropic/claude-sonnet-5.5` | 100% | 100% | 94% | 100% | 100% | 100% | 100% | 100% | 100% | 0.88 | 17 / 21 s | 0% | $0.91 | 0 |
  | `openai/gpt-6.2-astra` | 100% | 100% | 100% | 100% | 83%¹ | 100% | 100% | 100% | 100% | 0.81 | 19 / 21 s | 66% | $1.18 | 0 |
  | `openai/gpt-6-luna` | 94% | 94% | 83% | 94% | 89% | 83% | 100% | 100% | 100% | 0.75 | 18 / 23 s | 64% | $0.03 | 1 |

  ¹ The row says 78%; one of its misses was a scorer false positive ("0.05% retinal" read as a price), fixed in `score.ts`. The rest are allbirds, which has one product candidate: Astra filled picks 2 and 3 with empty ids where Fable repeats the one product.
  K2 (stored Firecrawl benefits grounded in the product page) is 72% for every row: it involves no model.
- **Why:** Fable is the only model at 100% on every deterministic check, with the highest judge score and no quote dropped. It is the slowest (p90 47 s) and the most expensive (about 23 cents a call), which is acceptable for a call made once per brand that every later ad builds on. Sonnet is close (0.88, one missed standing offer, 2 real quotes dropped) at a fifth of the cost. Astra passes everything but the one-product edge case and is the best non-Anthropic model. Luna is fast and almost free but misses set-aside items and length bounds, and one of its 18 calls hung until the 140 s research timeout.
- **Luna as the research fallback today:** its p90 (23 s) is well inside the 60 s fallback timeout, but the one hung call would have hit the timeout and failed research. Its kits are noticeably weaker (0.75 against Fable's 0.91).
- **Caveats:** 3 runs per store; the judge (`google/gemini-2.5-pro`) is one model's opinion against hand-written goldens. Anthropic calls get no prompt-cache hits as the request is built today; OpenAI caches automatically.
- **Alternatives rejected:** Sonnet 5.5 as primary (cheaper and faster, but below Fable on brand_fit and set_aside); Astra or Luna as primary (lower brand_fit; Luna's misses).

## 2026-12-08: Research gets its own fallback, GPT-6.2 Astra (#85)
- **Decision:** (owner: "add the astra research fallback") new `MODELS.researchFallback = 'openai/gpt-6.2-astra'`. `generateTextWithFallback` falls back on `fallbackFor(role)`: `researchFallback` for research, `textFallback` (GPT-6 Luna) for every other one-shot call, unchanged. The fallback timeout stays 60 s. This closes the open fallback line of the entry above.
- **Why:** the research bake-off (table above): Astra is the strongest model from a provider other than Fable's (brand_fit 0.81 against Luna's 0.75; 100% on every check but the one-product picks case; no errors; p90 21 s, inside the 60 s timeout). Luna hung on 1 of 18 research calls and missed set-aside items and length bounds. A fallback only runs when Fable fails, and research runs once per brand, so Astra's cost (about 7 cents a call against Luna's 0.2) doesn't matter.
- **Alternatives rejected:** keeping Luna (weaker kits, the hang); Sonnet 5.5 (scored higher, but the same provider as Fable, so an Anthropic outage would likely take both down); a `fallbackModel` argument at the call site (the model would live outside `config.ts`, against its "change a model here" rule).

## 2026-12-08: Landing page copy, demo store picker, real Ploy logo
- **Decision:** (1) The hero subline is "Ploy reads your brand and makes ads for your products, in your colours, in your voice." (2) The closing "Make your first ad." section and its second URL input are gone; the Sign in form stays at the bottom. (3) "Try loopycases.com" becomes "No store handy? Pick one", a dropdown (the existing shadcn `Select`) of six public Shopify stores: loopycases.com, allbirds.com, fiadh.ie (the stores behind the landing ads), gymshark.com, glossier.com, brooklinen.com, each checked to answer `/products.json`. Picking one fills the input; the user still presses Make ads. (4) The nav wordmark is ploy.ai's own logo SVG, inlined, linking to https://www.ploy.ai.
- **Why:** owner's request. One input on the page keeps the call to action in the hero; a choice of stores shows the app isn't tuned to one brand.
- **Alternatives rejected:** a row of store chips (more width than the hero has on mobile); a logo image file (an inline SVG takes `currentColor` and needs no request).

## 2026-12-08: Landing matches ploy.ai's feature page: CTA button, pill, logo wall
- **Decision:** (1) Make ads is ploy.ai's "Build your first page" button (`PloyButton`): #212121, white Geist 600, 18 px, 20/34 px padding, full pill, and its hover (spring to 105% x 108%, each letter squashes, tilts 20 degrees and flashes one of #FFB8FC, #C3DBFF, #FFFA64, #D1F48C, 17 ms apart), press (95.5%) and click wobble, timings copied from ploy.ai's own button script. The landing hero uses the large size, the compact Home the default size. It never greys out: an empty submit focuses the input. (2) "New in Ploy" uses the "Built in Ploy" pill colours, #212121 with #C3DBFF text. (3) ploy.ai's logo wall ("Trusted by high-horsepower founding teams at", 14 teams) sits between the hero and the statement, marks hotlinked from Ploy's CDN, drifting at ploy.ai's ~18 px/s.
- **Why:** owner's request: ploy.ai/features/ai-website-builder is the page to emulate.
- **Alternatives rejected:** adding GSAP to match the effect (a 70 KB library for one button; WAAPI plus `linear()` easing reproduces the same curves); copying the logo files into `public/` (the balloon already loads from Ploy's CDN, and hotlinking keeps them in step with ploy.ai).

## 2026-12-08: Brief eval (K3/K4), local only (#226)
- **Decision:** `pnpm eval briefs` runs brief writing and the three brief rewrites through DB-free helpers (`src/lib/briefs/draft.ts`: `draftBriefs`, `draftRewrite`, `findProblems`) that `writeBriefs` and `rewriteBrief` now call, on 29 frozen fixtures from the five test stores (`evals/briefs/`). Deterministic checks are the eval's own, not `findProblems`, so a lint change can't move its own goalposts. Four judges on `anthropic/claude-sonnet-5.5` with structured output, reason first. A pairwise compare judges every pair in both orders and counts a win or loss only when both agree. Results are local files (`evals/out/`), no Braintrust.
- **Eval-only switches in the app's text call:** the brief helpers pass `generateTextWithFallback`'s `model` override and `fallback: false` (added for the research eval, #85), and the call returns `usage`. Only the eval sets them; the app's calls are unchanged. All three suites now write their summary row with `evals/lib/summary.ts` (`agents` moved off its end-of-file append, the follow-up #85 noted).
- **Why:** the audit (K3, K4) had no measurement for brief quality; a bake-off on the live path would score Luna's answers whenever the model under test failed the schema. Judging both orders cancels the judge's position bias, which averaging would only dilute.
- **Caveats:** the Gateway ignores `temperature` for Sonnet 5.5, so judge scores have some sampling noise (3 runs per case). Sonnet is also a bake-off candidate: its own judge scores may be self-favoured.
- **Alternatives rejected:** Braintrust (score quota used up); calling `writeBriefs` with a mocked Supabase client (more mocking than code under test); `findProblems` as the scorer (it changes with the lint under test).

## 2026-12-08: Briefs@2 and brief_rewrite@2: craft, lint, rewrite modes, persisted direction (#226)
- **Decision:** (1) `BRIEF_INSTRUCTIONS` asks for a concrete hook (not the title, not a bare proof point), varied CTAs, the exact colorway and a kit as exactly its items, and a four-part scene (shot, light, brand surface and palette, negative space in the image prompt's headline 15–35 % and button 45–63 % zones); one shot type and light per brief; the scene acts out the headline. (2) A copy lint (`src/lib/briefs/lint.ts`) in `findProblems`: prices, currency, discounts, promo codes (and the run's own code), stock hype, a brand sample line copied word for word, a CTA with no words; all through the existing one repair. (3) `rewriteBrief` takes `mode: revise | regenerate | fresh`, one task text per caller, and the product's other briefs as siblings (angle + scene). Inside the repair: scene vs siblings, a changed angle vs siblings, a fresh headline that repeats the current one. `revise` locks the angle unless the instruction asks for a new message (`asksForNewAngle`), and then the schema only offers angles no sibling uses. After the repair, only the hard checks (limits, avoid, allowed angle) fail a rewrite, as before. (4) `ad_runs.direction` (additive migration): saved by `writeBriefs`, reused by later sets, every rewrite and the ad chat (`ad_agent@3`).
- **Why:** the 3A baseline on Astra (commit `65e5897`) showed revise rewrites redoing the scene on copy-only asks (locality 0.77), multi-packs and proof points stretched across items (grounding 0.84, hold-out 0.67), directions reaching only some briefs of a set (0.86) and creative quality 0.54 (hooks restating proof points, scenes without text space). The single rewrite task text served three callers with different intents, and the run's direction was lost after the first set.
- **Lint stays out of the editor's field checks:** `checkBriefFields` (red fields, Generate off) is unchanged; a user may type what they like. The lint only steers the model's repair.
- **Angle wording unchanged:** the baseline showed no clear angle bias (problem-solution used in 44 of 51 sets where allowed, the others 29–34 of 54, offer 6 of 9). A first briefs@2 draft said a proof point "on its own isn't a hook"; social-proof dropped to 19 of 54, so the line now reads "works best paired with the payoff it backs up" (`c76a954`). The rewrite tasks also say a copy change keeps the scene and a regenerate keeps setting, palette and light the feedback doesn't touch, after revise and regenerate rewrites rebuilt whole scenes on narrow asks.
- **Alternatives rejected:** a model-side `angle` argument on `reviseBriefs` (a run-agent schema change and its own eval); failing a rewrite on a sibling-like scene after the repair (a user's regenerate would fail more often for a soft check); putting the lint in `checkBriefFields` (it would block user-typed copy).

## 2026-12-08: Brief eval judge: Gemini 2.5 Pro as a DTC creative director, calibrated against a person (#226)
- **Decision:** the four brief judges and the pairwise compare run on `google/gemini-2.5-pro` at temperature 0, prompted as a senior DTC ecommerce creative director judging 9:16 product ads on the brand's own site. It looks for immediate clarity, brand-authentic copy with no fluff or clichés, renderable studio art direction, headline and scene as one idea, and real variety across a set. Before the bake-off is scored, the owner labels 15 blind pairs (`pnpm eval:label briefs`, a local page that hides which run or model wrote each side). `pnpm eval briefs --calibrate` reports how often the judge's both-orders verdict matches the label (target ≥ 85 %) and prints each disagreement, so the judge prompt can be tuned before any winner is picked. `pnpm eval briefs-rejudge <run.jsonl>` scores saved runs with the current judge, so the briefs@1 baseline and the bake-off runs are all scored by the same judge without new brief calls. `evals/out/summary.md` keeps one Briefs table per judge.
- **Why:** the owner's call. Sonnet 5.5 was both the judge and a bake-off candidate, and the Gateway ignores temperature for it. Five repeat Astra runs at `c76a954` under Sonnet varied by up to 0.13 on locality. A judge with no human check can't be trusted to pick a model.
- **No new library:** the label page is one static HTML file served by `node:http` (`evals/label.ts`); labels are saved to `evals/briefs/calibration.json` on every click.
- **Alternatives rejected:** keeping Sonnet (self-judging); a GPT judge (Astra and Luna are candidates); Braintrust's human review (quota used up, and it isn't blind to the experiment name).

## 2026-12-08: Briefs are written for website product ads (#226)
- **Decision:** `BRIEF_INSTRUCTIONS` opens with "9:16 static product ads that run on the brand's own website and store (product, collection and landing pages), not social feeds". The text zones (headline 15–35 %, button 45–63 %) and every other rule are unchanged.
- **Why:** the owner's call: the ads are judged as on-site ecommerce creative, and the brief model should aim at that reader.
- **Open:** the rest of the app still frames ads as Meta Stories: the safe band (spec §6.3), the Story preview, and OCR warnings that name Instagram's buttons. Whether those change is a separate decision, tracked in its own issue.

## 2026-12-08: Briefs on Claude Sonnet 5.5 with GPT-6.2 Astra as fallback; briefs@3 from the blind labels (#226)
- **Decision:** `MODELS.briefs` is `anthropic/claude-sonnet-5.5`, with its own fallback `MODELS.briefsFallback` = `openai/gpt-6.2-astra`. On a timeout, a schema failure, a 429 or a 5xx, `fallbackFor` sends brief writing and every rewrite to Astra. `briefs@3` / `brief_rewrite@3` write the owner's picks into the prompt:
  - witty, human, brand-native headlines a shopper reads in half a second, often two beats;
  - proof points, ratings, ingredients, materials and time or value contrasts stated plainly;
  - relatable problem questions when the payoff is clear;
  - no AI clichés ("X, meet Y", "a sweet deal on") or mood poetry ("in shades of", "cup by cup");
  - three invented Good / Bad headline contrasts;
  - a four-line scene (the image prompt places the text, so no percentage zones).
  The copy lint gains `CLICHES`. Every other guardrail (prices, discounts, codes, avoid list, distinct angles, schema) is unchanged.
- **Why:** the owner's call, from 15 blind pairs (`evals/briefs/calibration.json`): Sonnet's headlines beat Astra's 3-0 with 1 tie; Astra beat Fable 3-1; Haiku beat Luna 2-1; briefs@1 vs briefs@2 2-2. On briefs@3 at `a274487` both finalists pass every code check (87/87, copy lint 100 %, no timeouts or schema failures). Sonnet is faster (p50 5.6 s vs 10.8 s) and cheaper ($1.45 vs $1.79 for the suite); Astra is the steadier first answer (91 % vs 88 %) and another provider, which makes it the fallback.
- **Judge calibration closed without meeting its bar:** the Gemini 2.5 Pro judge reached 40 % agreement with the labels at best (`cd@4`, target 85 %, in-sample; reports `evals/out/2026-12-08-briefs-calibration-gemini-2.5-pro-cd@1..4.md`). It favoured dense or poetic copy where the owner picked short, warm, concrete lines. The owner chose not to iterate further, so no judge score decided the model or the prompt. The calibration files stay as the record.
- **Examples are invented:** the prompt's examples use products outside the five eval stores, so the model can't copy them onto an eval case.
- **Alternatives rejected:**
  - Astra as primary: it lost to Sonnet in the labels and is slower.
  - Fable: about 5× the cost, a 36 s p50 and 6 timeouts in 87 calls.
  - Haiku or Luna: weaker code-check pass rates on briefs@2 (93 % and 82 %).
  - More calibration rounds on the same 15 pairs: overfitting.

## 2026-12-08: Ad placement: website (default) or Instagram (#231, #227)
- **Decision:** each run has `ad_runs.placement` (`'website' | 'instagram'`, default `'website'`, additive migration `20261209010000_ad_runs_placement.sql`), picked with a Website / Instagram segmented toggle in the Create ad composer. Make another inherits the parent run's; multi-select Create ads uses website. Jobs copy it into the version's `brief_snapshot.placement`, so edits, regenerates, the OCR check and the drawer follow the ad's placement; rows from before read as website.
  - `SAFE_BANDS.website` = `{ top 0.06, bottom 0.06, side 0.06, tolerance 0.01, rail null }`; `SAFE_BANDS.instagram` = the old `SAFE_BAND` (still exported for `/safe-area`).
  - `checkText()` / `warningFor()` take the placement (default website). The rail check and the Instagram warning wording apply only to Instagram; a website miss says "Some text may sit too close to the edge."
  - The drawer shows "Off · Margins" for website ads and "Off · Safe area · Story preview" (plus the `/safe-area` link) for Instagram ads.
- **Why:** the owner's spec (#231), closing #227: briefs already target on-site ads (#226), and Instagram's chrome made no sense on a website ad.
- **Where the bands live:** `src/lib/placement.ts`, not server-only `config.ts` (which re-exports them), so the drawer can import the type and the band check has unit tests without the AI SDK. No new library.
- **Small choices made overnight (no owner to ask):** the toggle sits at the top of the composer as "Where it runs" with a one-line hint; the multi-select bar has no toggle (website); the website overlay is labelled "Margins".
- **Alternatives rejected:** placement as a run setting inside `runSettingsSchema` (it would need an `ad_artifacts` column too); a per-ad placement (one run, one destination).

## 2026-12-08: image_generate@2 and image_edit@2 (#231)
- **Decision:** both prompts take the placement.
  - Website: a three-band editorial layout in the model's pixels: headline 8-28% of the height, an unobstructed hero product 26-74% ("this layout takes precedence over any framing in the scene"), then the optional price line and a high-contrast rounded-pill CTA 74-92%, all inside a 6% margin.
  - Instagram: S2's zones (headline 15-35%, button 45-63%) and the Reels rail, unchanged.
  - Both: studio art direction (one focal point, soft directional light, natural contact shadows) and stronger fidelity wording (exact shape, proportions, colours, materials, print, label, unobstructed).
  - Edit: keep the exact product, composition, camera, lighting and every text the instruction doesn't change, plus the placement's band.
- **Numbers (`pnpm eval images`, 8 cases, 1 run each, Sunburst):** v1 8/8 pass, 8/8 first pass; v2 8/8 and 8/8, at the same $0.053 per image and 28 s p50. The text checks can't separate them (both perfect): v2 is about the layout the owner asked for, which the contact sheet shows (`evals/out/2026-12-08-images-compare-v1-v2.html`).
- **Small sample:** 1 run per case, 8 cases. A 100% here means "no misses seen", not a rate.

## 2026-12-08: Image models unchanged: Sunburst primary, Nano Banana fallback; applied by the owner's pre-set rule (#231)
- **Rule 1 (image primary/fallback):** "Pick the model with the higher combined exact-text + safe-band pass rate on image_generate@2 / image_edit@2 (tie-break: higher 1st-pass rate, then lower cost/latency)."
  - Sunburst v2: pass 8/8 (website generates 4/4, Instagram 2/2, edits 2/2), first pass 8/8, $0.053 per image, p50/p90 28.3 / 35.4 s.
  - Nano Banana v2: pass 8/8 (4/4, 2/2, 2/2), first pass 7/8 (the headline edit drew "hours." for "hours," and passed on the retry), $0.059 per image, p50/p90 26.5 / 31.9 s.
  - Tie on pass; Sunburst wins the first tie-break. `MODELS.imageGenerate` stays `openai/gpt-image-2.6-sunburst`, `MODELS.imageFallback` stays `google/gemini-nano-banana-2.1`.
- **Sample:** 1 run per case; one first-pass miss is the whole difference.

## 2026-12-08: Cross-model edit stays off; applied by the owner's pre-set rule (#231, #22)
- **Rule 2:** "Enable MODELS.imageEditCrossModel = 'google/gemini-nano-banana-2.1' ONLY if it passes 2/2 cross-model edit cases cleanly; otherwise leave it null."
- **Result:** Nano Banana editing Sunburst v2 images passed 2/2 after the retry but only 1/2 cleanly. The headline swap was clean (exact text, in band, 4.2% of pixels changed outside the text vs Sunburst's own 0.1%). The backdrop/lighting edit first moved the button to 97% of the height, out of the 6% margin, and passed only on the retry. "Cleanly" was read as passing on the first attempt. `MODELS.imageEditCrossModel` stays `null`.
- **Sample:** 2 cases, 1 run each.

## 2026-12-08: OCR stays on Claude Sonnet 5.5; applied by the owner's pre-set rule (#231)
- **Rule 3:** "Switch MODELS.ocr to anthropic/claude-haiku-5.5 (or openai/gpt-6-luna) ONLY if it achieves >= 95% exact-text AND safe-band agreement with anthropic/claude-sonnet-5.5 on the rendered v2 images and is faster/cheaper; otherwise keep anthropic/claude-sonnet-5.5."
- **Numbers** (`evals/out/2026-12-08-images-ocr-bdccb38.md`, 20 v2 images: Sunburst, Nano Banana and the cross-model edits, no fallback):
  - Haiku 5.5: text 20/20, band 16/20 (80%), p50 4.0 s, $0.0006 per check.
  - GPT-6 Luna: text 19/19, band 13/19 (68%), 1 Gateway 500, p50 5.1 s, $0.0005.
  - Sonnet 5.5: p50 3.1 s, $0.0070.
  - Neither reaches 95% band agreement, and neither is faster. `MODELS.ocr` stays `anthropic/claude-sonnet-5.5`.
- **Noise floor:** Sonnet read again agreed with its own in-run reads on text 20/20 and band 18/20. Every band disagreement, Sonnet's own included, is a website button ending at 94-97% of the height, right at the 95% limit (94% + tolerance). Follow-up issue: move the website lower zone up (e.g. 74-88%) so the band verdict isn't decided by box jitter.
- **Sample:** 20 images, 1 read per model.

## 2026-12-08: Image eval (K5-K7), local only (#231)
- **Decision:** `pnpm eval images` (`evals/images/`): 8 fixed cases run through the real prompt, image and OCR code the way `runAdJob` runs them (one retry on a miss), no database. Reports exact headline / CTA / price, the placement band, first vs final pass, p50/p90, cost per image, a summary row, and a self-contained HTML contact sheet (WebP data URIs) with a placement-aware overlay toggle. `images-sheet` builds a side-by-side sheet from saved runs; `images-ocr` is the OCR bake-off.
- **Guards:** a $5 image-spend cap across runs, from a gitignored ledger (`evals/.cache/images/spend.jsonl`); raw PNGs and packshots stay in the gitignored cache.
- **Fixtures:** brand kits from the frozen brief and research fixtures; packshots from each product's public Shopify `/products/<handle>.js` (first image). A read-only Supabase pull for the stored kits and images was blocked by a permission check, so the eval doesn't use it.
- **Price check:** the eval checks the price line exactly; the app still doesn't (#83).
- **Alternatives rejected:** Braintrust (quota used up); committing full PNGs (2-8 MB each).

## 2026-12-09: No prompt-cache marker on the research and brief calls (#234)
- **Decision:** leave the one-shot research (Fable 5.2) and brief (Sonnet 5.5) calls as they are: no Anthropic `cacheControl`. Chat sessions keep theirs. `MODELS`, prompts and prompt versions are unchanged.
- **What was measured** (local only; probes through the Gateway, `pnpm eval briefs --no-judge --runs 1`):
  - **Where the prefix ends.** With a marker on the instructions, Anthropic cached about 1,970 tokens for a 3-brief schema and 1,952 for a 1-brief schema. So the structured-output schema renders *before* the system text, and the cached prefix is schema + instructions. Any change to the angle list or the count is a different prefix. Both are well above the 512-token minimum for Sonnet 5.5 and Fable 5.2.
  - **Prices** (Sonnet 5.5): input $2/M, cache write 1.25× ($2.50/M), cache read $0.10/M. On a 1,970-token prefix a miss costs +$0.0010 and a hit saves $0.0037, so caching pays only above about 21 % of calls hitting.
  - **Eval** (6 calls at once, every brand): before, 0 % cache and $0.0148/call. With the marker, 35 % cold ($0.0130/call) and 56 % warm on a back-to-back run ($0.0107/call, −28 %). p50 per call 5.3 → 5.4 / 5.2 s; pass 100 % in all three. This overstates real use: the eval keeps every common schema warm across brands.
  - **Realistic cold session** (the real `draftBriefs` / `draftRewrite`): 3 Allbirds products written at once as `writeBriefs` does, then a revise, a regenerate, a fresh and another revise, one at a time. All three writes missed (they start together, and a cache entry exists only once the first answer begins). The 4 rewrites each had a different angle list, so all four missed too. Only the one repair hit: 1 of 8 calls, $0.0975 against $0.0944 without the marker (+3 %). The same session right after the eval (warm cache) hit 8 of 8 and cost $0.0708 (−30 %), but a single demo user doesn't keep it warm.
  - **Research:** one call per brand (first research, or Refresh from site). The fixed part is about 2.4k tokens (estimated: instructions 2,324 chars + schema 2,677 chars, scaled from the brief measurement), and only another brand's research within 5 minutes would reuse it. Not called: no Fable spend on a change that can't pay back for one user.
  - **Fallback:** Astra wrote briefs normally with the cache-marked system block (1 case), so the marker would not break the fallback if added later.
- **Logging:** `ai_calls` already records `cached_input_tokens` and `cache_write_tokens` from `usage.inputTokenDetails` (`src/lib/ai/calls.ts`), so a future change shows up there without code.
- **Revisit when** several users write sets at once (shared prefixes stay warm), or if a set's products are made to share a schema and are started a beat apart. The marker is one line: `instructions: { role: "system", content: BRIEF_INSTRUCTIONS, providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } } }`.
- **Alternatives rejected:** a fixed schema (every angle, no exact count) to make the prefix stable, because it changes what the model sees and drops the exact-count guard (S3); staggering a set's product calls, which adds seconds to a step the user waits on; a 1-hour TTL, which doubles the write cost for a prefix that rarely repeats.

## 2026-12-08: One product per Create ad; products grid cards rework (#235)
- **Decision:**
  - Multi-select on the Products grid goes (checkboxes, the selection bar, `startRunsForProducts`, `LIMITS.runsAtOnce`, `sendFirstMessage`). This replaces the multi-select part of R10 D4; one product per run stays. Every Create ad opens that product's composer. For more products, come back and Create ad on the next one.
  - Every usable card has a **Create ad →** footer (before: only "No ads yet" cards).
  - Status moves from a coloured text line to pills on the packshot: approved (`status-ok`), to review (`status-check`, a button to the product's To review filter), and in progress. The pill colours are the ones the ad cards already use.
  - Packshots sit on a grey well (`bg-muted`, `object-contain`, `mix-blend-multiply`; normal blend in dark mode).
  - Sold out and no-photo products are hidden by default behind **Show unavailable (N)**; one with ads or a run always shows.
  - **Sort** menu (Recent activity, Needs review first, price both ways, A–Z); Needs review is the first chip; research's picks get a **Suggested** badge; Suggested to start folds itself once the brand has ads; visible focus rings; the skeleton matches the card.
  - Hover motion: the CTA's fill darkens and its arrow moves 3 px (150 ms), the packshot zooms 4% (300 ms); both off under `prefers-reduced-motion`. No CSS library or animation package.
- **Why:** multi-select skipped the composer, so N runs wrote briefs on default settings with no chance to set the goal, offer, variations or placement (Naman: "selecting two products … directly writes briefs"). Store photos are mostly on white, which vanished into the white card. A one-line status was easy to miss; pills scan faster and the to-review one is a shortcut. ploy.ai's own buttons only change colour on hover and carry an arrow icon, so the motion stays that calm.
- **Rejected:** a shared composer for N products (keeps batch creation but adds a second composer mode); a review dialog before starting N runs (a weaker copy of the composer); hiding the CTA until hover (no hover on touch); thumbnails of the product's ads on the card (more reads and noise for little gain).
- **Tested** in the running app (local, allbirds, 314 products): the grey well shows white-background packshots as objects; every card has Create ad; "Show unavailable (1)" takes Show more from 253 to 254 left and back; a research pick carries Suggested (icon only on phones); Create ad on a card opens `?product=…&create=1&back=products`; after Write briefs, ← Products shows the card first with a "Writing briefs" pill, search and the folded Suggested panel kept. Not seen live: the approved and to-review pills (no images were generated).

## 2026-12-09: Website lower zone moves up to 70-84%, button ends above 86% (image_generate@3, image_edit@3, #232)
- **Decision:** the website layout's lower zone (price line + button) goes from 74-92% to 70-84% of the height, the hero zone from 26-74% to 26-70%, and the prompt now says "the button's bottom edge ends above 86%". The edit prompt says the same for website ads, so an edit can't push the button back down. Instagram is unchanged.
- **Why:** at 74-92% Sunburst's buttons ended at 90.5-95.0% (Sonnet's reads), against a band limit of 94% + 1% tolerance, so the band verdict hung on OCR box jitter: Sonnet re-reading its own images flipped 2/20 band verdicts, and every Haiku/Luna band disagreement was a website button at the bottom edge (`evals/out/2026-12-08-images-ocr-bdccb38.md`).
- **Two steps:** a first try at 72-88% with "ends above 90%" (`evals/out/2026-12-09-images-20e0fee+dirty-gpt-image-2.6-sunburst-v3-try1.*`) still ended buttons at 87.5-93.2%, and Haiku/Luna read three of them at 94.8-95.0%, on the limit. Sunburst lands 2-3 points below the limit it is given, so the limit went to 86%. Final run (`...-sunburst-website-v3.*`, 6 website cases): buttons end at 86.7-91.5% (Sonnet), Haiku's highest read 94.2%, Luna's 93.6%.
- **Results:** website cases 6/6 pass, first pass 6/6; the try1 run covered all 8 cases (8/8). OCR on the final images (`evals/out/2026-12-09-images-ocr-20e0fee+dirty.md`): Sonnet self re-read band flips 0/6 (was 1/6 on Sunburst v2 website images), Haiku band agreement 6/6 and Luna 6/6 (were 7/8 and 6/8 on Sunburst v2, 16/20 and 13/19 across all v2 images). Informational: OCR stays Sonnet; the samples are too small to revisit rule 3.
- **Price-shown cases sit lowest** (91.0-91.5%): the price line takes room above the button.
- **Alternatives rejected:** widening the band tolerance (hides real misses); only adding the "ends above" sentence with the old zone (the zone's own bottom at 92% invites the model to go there).
- **Sample:** 1 run per case.

## 2026-12-09: The text check reads the price line and flags extra text; keep order headline > price > CTA > band > no extra text (#83)
- **Decision:** when the brief shows the price, `checkText` gets the code-formatted price line and checks it exactly, like the headline. Any block that isn't the headline, CTA or price (and isn't on the product) is "extra text". Both feed `problems` (the one retry names them), `passed`, `ocrScore` and `warningFor`. `ocrScore` is a strict order, each check worth more than all below it together: headline (16) > price (8) > CTA (4) > band (2) > no extra text (1). The warning names the first miss in the same order.
- **Why this order:** a wrong headline is the most visible error. A wrong price is a misleading claim about money, worse than a CTA typo. Placement and stray text are cosmetic next to wrong words; stray text is last because it is the least certain signal (an OCR split or a reflection can make a block look extra).
- **Extra-text tolerance:** a block whose text is a piece of an expected line (a headline split over two blocks, a lone "$39.99" from "$27.99 (was $39.99)") is not extra; its field's own check already reports the split. Text on the product stays in `onProduct` and never counts.
- **Evidence:** `pnpm eval images` with the app's own price check (`evals/out/2026-12-09-images-76d645f-gpt-image-2.6-sunburst-v3-price83.md`): 8/8 pass, first pass 8/8, price 4/4 exact, no extra text, 0/8 retries. Re-scoring every stored OCR read from the earlier image runs (42 images: Sunburst v1, v2, v3, Nano Banana v2, cross-model edits) with the new compare fails the same 2 images the old check failed, so on this sample the retry rate doesn't move. Watch it in #82 on real traffic.
- **Code shape:** compare, `passed`, `ocrScore` and `warningFor` move to `src/lib/jobs/ocr-compare.ts` (no AI SDK, sharp or `server-only`) so `node --test` can run them, like `placement.ts`; `ocr.ts` re-exports them. It imports `../placement.ts` with the extension, which node's test runner needs (`allowImportingTsExtensions` is already on; `pnpm build` accepts it).
- **Prompt versions:** the OCR prompt and schema are unchanged (`ocr@1`). "Fix text placement" now also asks to fix the price line and remove extra text, so `image_edit@4`.
- **Alternatives rejected:** CTA above price (a price error costs more trust than a button typo); a separate "price" warning only, without a retry (the retry is what fixes it); extra text as a soft note outside `passed` (the prompt forbids it, so it's a miss).

## 2026-12-08: Drop repeated lock text and "· this ad / run" from the agent panels
- **Decision:** an approved ad's chat hides its input with no text, as a rejected one already did; the drawer footer's "Ready to run. Unapprove to change it." says it once. Both chat panels are titled just "Agent": inside an ad's drawer or a run's review, "this ad" / "this run" is already obvious.
- **Alternatives rejected:** keeping "Unapprove to change this ad." in the chat and dropping the footer note (the footer sits beside the Unapprove button, so it belongs there).

## 2026-12-08: Agent pane in the ad drawer: fewer steps, edits tied to versions
- **Decision:** quick prompts send on click (Shift-click to edit first) and drop once used; each edit line links to the version it made (`jobs.result_version_id` → `AdVersionItem.job_id`); a "Drawing vN… usually about X s" line while a job runs (median of this ad's `latency_ms`); approved and rejected chats fold to "Show chat · N"; the approved footer button is **Edit again** (unapprove, then focus the input), replacing "Unapprove to edit"; E or / focuses the input; previewing an older version flags a newer one landing; one angle-based quick prompt.
- **Why:** the pane repeated what the drawer already said, made the common case two clicks, and gave no way to get from "Edit: warmer light" to the image it produced.
- **Alternatives rejected:** a Cancel for a running edit. No job can be stopped today (the image call is in flight in the background job); it needs a job status and the runner to discard a late result, so it is its own issue.
- **Follow-up (same PR):** the ad agent no longer gives a time ("about a minute" clashed with the chat's "usually about 35 s"), and it, the approved refusal and the agent eval say **Edit again** instead of Unapprove, the button's new name.

## 2026-12-09: OCR re-test: Haiku 5.5 passes rule 3 on current prompts; switch pending with the owner (#245)
- **Result, not yet a decision:** on 30 images from image_generate@3 / image_edit@4 (Sunburst; 5 stores; website and Instagram, generates and edits; 15 with a price), Haiku 5.5 agreed with Sonnet 5.5's read on headline/CTA 30/30, price 15/15, extra text 30/30, band 29/30 and the overall pass/fail verdict 29/30. p50 / p90 4.0 / 5.9 s against Sonnet's 2.9 / 3.5 s; $0.0006 per check against $0.0069 (about 12× cheaper). Report: `evals/out/2026-12-09-images-ocr-c274b72-haiku-retest.md`.
- **Rule 3 as written:** ≥ 95% exact text (100%) and ≥ 95% band (97%) agreement, and faster or cheaper (cheaper; about 1 s slower). It passes.
- **The one disagreement is Sonnet's:** on `price83/web.loopy.offer` Sonnet's first read put the button's right edge at `xRightPct: 770` (77.0 most likely), so `checkBand` called it a side miss and the verdict FAIL. Sonnet re-reading the same image, Haiku and Luna all read it in band and PASS, and so did Sonnet's read when the image was made. So Sonnet's own noise floor on this set (29/30) equals Haiku's agreement; on these images Haiku never disagreed with a correct Sonnet read.
- **Caveats:** only 1 of 120 reads failed an image, so this measures agreement on good images more than whether Haiku catches real misses. On the older @2 images with real band misses (#231) Haiku agreed 16/20; those misses were the 94-97% buttons #232 removed. Edits are 6 of 30. All images are Sunburst (none from the Nano Banana fallback).
- **If the owner switches:** `MODELS.ocr: 'anthropic/claude-haiku-5.5'` in `src/lib/config.ts`, plus spec §6.1 and `docs/research/model-selection.md` §4 in the same PR. The fallback stays `textFallback` (GPT-6 Luna): another provider, so an Anthropic outage still has a reader, and on this set it agreed exactly as Haiku did (29/30, same image). Sonnet as fallback was considered and not proposed: same provider, so it doesn't cover an outage.
- **Pending with the owner (Naman).** `MODELS.ocr` is unchanged in this PR.
- **Separate finding:** a box coordinate above 100% is a malformed read, but `checkBand` treats it as a real side miss, which would cost a needless retry in the app. Clamping or rejecting coordinates outside 0-100 is its own change.
- **Eval change:** `pnpm eval images-ocr` now runs four readers (Sonnet, a second Sonnet read, Haiku, Luna) and reports text, price, extra text, band, all-checks and pass/fail verdict agreement separately; `--tag` names the run.
- **Spend:** $0.98 for 16 new images (with their in-run OCR) + $0.43 for the bake-off = $1.41.

## 2026-12-09: The text check (OCR) moves to Claude Haiku 5.5; impossible boxes skip the band check (#245)
- **Decision:** (owner: "switch to haiku") `MODELS.ocr` is `anthropic/claude-haiku-5.5`. The fallback stays `textFallback` (GPT-6 Luna). This settles the pending entry above. The OCR prompt and schema are unchanged (`ocr@1`).
- **Why:** on 30 current images Haiku agreed with Sonnet exactly as often as Sonnet agreed with itself (text 30/30, price 15/15, extra text 30/30, verdict 29/30, the one miss being Sonnet's bad read), at about a twelfth of the cost ($0.0006 against $0.0069 a check). The extra second per check sits beside about 28 s of image generation.
- **Impossible boxes:** `checkBand` skips a box with an edge outside -1..101% or edges in the wrong order (`impossibleBox` in `src/lib/placement.ts`, unit-tested). Text checks still run on it. Sonnet's `xRightPct: 770` would otherwise have redrawn a good image.
- **Watch:** the retry and warning rate in #82 after this ships, since the re-test had almost no failing images. If misses start slipping through, switching back is one line.
- **Alternatives rejected:** keeping Sonnet (12× the cost for no measured difference); clamping impossible edges to 0-100 (770 clamped to 100 still reads as a side miss); Sonnet as the OCR fallback (same provider as Haiku, so it doesn't cover an outage).

## 2026-12-09: OCR negative set: Haiku 5.5 auto-corrects a headline typo, so the rule says back to Sonnet 5.5 (#249)
- **Result:** on 26 images with a known text defect (`evals/images/negatives/`: 13 Sunburst renders drawn wrong on purpose, each checked by eye, and 13 sharp edits of #245 images), recall was Sonnet 5.5 26/26, Haiku 5.5 25/26, GPT-6 Luna 25/26. Every reader caught every CTA (3), price (3), extra text (5) and margin (6) defect. Each cheaper model missed one headline typo by **auto-correcting** it. Haiku read the SVG-set "Hands-free momings." (rn→m) as "mornings". Luna read Sunburst's "Hands-free mornigs." as "mornings". Both are repeatable: 6/6 reads each at temperature 0. Sonnet caught both 12/12. On the 30 good #245 images, false alarms were Sonnet 1/30 (the coffee maker's "ready" display read as extra text; its re-read 0/30), Haiku 0/30, Luna 0/30. p50: Sonnet 3.1 s, Haiku 4.2 s, Luna 4.9 s. Per check: $0.0070, $0.0006, $0.0005. Report: `evals/out/2026-12-09-images-ocr-374afca-negatives.md`.
- **Decision (rule set before the run, applied without waiting for the owner):** keep Haiku only if its recall is ≥ Sonnet's minus 1 case **and** it never auto-corrects a headline or price. Recall passes (25 vs 26); auto-correct fails. So `MODELS.ocr` goes back to `anthropic/claude-sonnet-5.5`, in a separate PR stacked on this one and left open for the owner. No defect type was missed by every model, so the prompt stays `ocr@1` (no `ocr@2` re-run).
- **Why the auto-correct counts more than the recall:** a typo in the headline is the failure the text check exists for. An auto-correct is a silent pass: no retry and no warning, so the marketer ships the typo. A false alarm only costs one redraw.
- **Judgment calls:** (1) The rn→m case is synthetic: the headline was covered and re-set in Helvetica Neue by `sharp`, not drawn by the image model. It still counts, because Sunburst draws its own type and rn/m confusions are exactly what a model reads past. (2) The apostrophe case changes the brief to "Wet commute? Wool's got you." (no case headline has an apostrophe) and re-sets the image without it. (3) "Recall" counts the check that matches the defect, not just any fail; the two gave the same numbers here.
- **Not fixed here:** Luna, the OCR fallback, auto-corrects too (a different image). It only reads when the primary fails, so this is noted, not acted on. Whether the fallback should be a model that doesn't auto-correct is its own question.
- **Eval change:** `pnpm eval images-negatives --synthetic | --render | --sheet` builds and shows the set. `pnpm eval images-ocr --set negatives <good runs…>` scores the set and the given runs against ground truth: recall by defect type, auto-corrects, false alarms, p50 and cost. `images-ocr` without `--set` is unchanged.
- **Spend:** $0.70 for 13 Sunburst renders; OCR $0.84 for the bake-off (4 readers × 56 images) and $0.07 for the repeat reads.
- **Alternatives rejected:** testing only `compare()` with a changed expected brief (it never exercises the model, which is where auto-correct happens); letting Sonnet's read stand in for ground truth (the set's labels are known by construction or checked by eye).

## 2026-12-09: The text check (OCR) goes back to Claude Sonnet 5.5 (#249)
- **Decision:** `MODELS.ocr` is `anthropic/claude-sonnet-5.5` again, applying the rule in the entry above (Haiku 5.5 auto-corrected a headline typo on the negative set, 6/6 reads). This reverses the 2026-12-09 #245 switch. The fallback stays `textFallback` (GPT-6 Luna); the prompt stays `ocr@1`.
- **Cost:** about $0.0070 a check instead of $0.0006, so +$0.0064 per image read, beside a $0.053 image. p50 is about 1 s faster (3.1 s against 4.2 s).
- **Alternatives rejected:** keeping Haiku and adding an `ocr@2` prompt line about rn/m confusions (no prompt change was triggered: Sonnet caught every defect type, and a prompt patch for one glyph pair wouldn't cover the next one); reading with both and failing on any disagreement (doubles calls to buy back a 12x saving on a sub-cent call).
- **Left open:** Luna, the fallback, auto-corrected a different headline typo. It reads only when Sonnet fails.


## 2026-12-09: The briefs model sees the reference photo (#255)
- **Decision:** brief writing and every brief rewrite send the brief's reference photo to the briefs model as an image part, before the prompt text, on the primary (Claude Sonnet 5.5) and the fallback (GPT-6.2 Astra), and on the one repair call. The photo is the one the image model will get: on a write `ctx.referenceImageUrl ?? facts.referenceImageUrl`, chosen before drafting; on a rewrite the brief row's `reference_image_url`. A scene rule (`briefs@4`, `brief_rewrite@4`) says every scene keeps the photo's people (number, gender, apparent age, skin tone, hair), variant, colour and worn or held state, and changes only setting, light and action; a packshot may get a person who doesn't contradict the product.
- **Why:** the owner saw a scene describe a man when the photo showed a woman. The briefs model only read Shopify alt text, which is often missing (Allbirds has none) and never describes a photo the user picked, so the image model got a photo and a scene that disagreed.
- **Shape:** `DraftOptions.photoUrl` on `draftBriefs` / `draftRewrite`; `loadBriefPhoto` (`src/lib/briefs/photo.ts`) fetches it at 1024 px and re-encodes to JPEG with `sharp` (already a dependency). The AI SDK takes the image as `{ type: "file", mediaType: "image/jpeg", data }` in a user message; `Output.object` works the same with `messages` as with `prompt` (both models checked by a real call). The photo-swap work can reuse `photoUrl` to make a scene fit a new photo.
- **Never fails brief writing:** no photo, a failed fetch or decode, or a 4xx (other than 429) on the call with the image → the call runs text-only, as before. Busy errors (429, 5xx, timeout) still go to the fallback with the photo. `TextCallError` now carries the last error as `cause` so the status can be read.
- **Cost and latency:** about 1,000-1,200 more input tokens per call (a 1024 px JPEG), well under a cent per product on Sonnet. One fetch of up to 8 s before the first call (usually well under a second from the Shopify CDN); the eval's wall time moved by less than its noise.
- **Result** (`evals/out/2026-12-10-briefs-photo-9b0074f+dirty.md`, 7 cases × 2 runs × 2 arms, judge Gemini 2.5 Pro with the photo): scenes that contradict the photo went from 4 of 38 (11 %) text-only to 1 of 35 (3 %) with the photo. With the photo, scenes name the person in it ("the same woman with pale glasses and white tee"); text-only ones invent one ("a woman in her late twenties", "a casual sweater"). On these women-heavy Loopy fixtures the text-only model happened not to switch gender, so the remaining text-only misses are state (the case "tucked into a back pocket" when the photo shows it held). One "after" call failed on a Gateway 500 (the eval runs with no fallback). Spend $0.80.
- **Alternatives rejected:** describing the photo in a separate vision call and passing the text (a second call and a lossy hop for the same tokens); a code check that compares scene and photo (needs a vision judge on every brief); passing the URL and letting the provider fetch it (no control over size, and a fetch failure would fail the whole call instead of falling back to text).

## 2026-12-09: One Home: the landing page, with Your brands under the hero
- **Decision:** Home always renders the landing page. A visitor with brands gets a "Your brands" section right under the hero (brand cards in a grid, then Save your work / Sign in), a "Your brands" nav link to it, and the workspace's back arrow goes to `/#brands`. The compact Home ("Make ads for a store" + list) is gone.
- **Why:** Home switched design on brand count, so a new (incognito) browser saw the Ploy landing page and a returning browser saw the older compact Home. The owner read this as two different sign-in flows. Chosen by the owner.
- **Alternatives rejected:** keeping a separate compact Home restyled to match (still two pages to keep in step); landing at `/` with brands at a new `/brands` route (an extra route and click for the returning user).

## 2026-12-09: After Generate, go to Ads → To review from anywhere (#254)
- **Decision (owner's call):** a successful Generate in the run view lands on the Ads tab with To review selected (`?view=ads&filter=to_review`), whether the run was opened from the Products grid, a product page or Ads. The URL is replaced, so Back doesn't reopen the closed run. Discard run keeps returning to the back link's page. `RunView` tells them apart by the run's final status (`generated` vs `cancelled`) and calls `onGenerated` or `onDone`.
- **Why:** after Generate the next job is reviewing the new ads as they draw. Returning to the Products grid showed nothing of them, and the product page showed only that product's. To review on the Ads tab is the one place that shows the run's ads drawing in.
- **Alternatives rejected:** keeping the back link's page (spec before this change; the owner found landing on Products confusing); sending Discard to Ads too (nothing was drawn, so there is nothing to review there).

## 2026-12-09: Brief card CTA is an inline field with a pill preview, not a pill input (#256)
- **Decision (owner's call):** the CTA on a brief card is a plain text field edited in place like the headline: transparent border that shows on hover and focus, a pencil on hover. Beside it (under it when the card is narrower than 20rem, by container query) sits a small dark pill that previews the ad's button and updates as you type. The pill is `aria-hidden`, has no hover state, and is a `<label>` for the field, so a click on it lands in the field. Autosave, counter and error are unchanged.
- **Why:** the CTA was an input styled as the ad's dark filled pill, so it read as a button. The owner reported "the CTA should be editable in-line when reviewing briefs" without noticing it already was ("CTA pill read as a button").
- **Alternatives rejected:** keeping the pill input and only adding a pencil (still looks like a button you press); dropping the preview (the pill showed how long copy looks on the ad, which is worth keeping); an outlined pill input (still reads as a button).

## 2026-12-09: Art direction (Track 5) closed for now; image_generate@3 stays (PR #250 closed unmerged)
- **What was tried:** a planning step before each image (`art_direction@1`, Haiku picks a shot archetype per brief) feeding `image_generate@4`, against the shipped `image_generate@3`, on 24 website briefs (8 products × 3). Behind `ART_DIRECTION_ENABLED`, never turned on.
- **Result:** the owner's blind labels picked the control 16, art direction 7, tie 1. Art direction won only lifestyle shots on problem-solution briefs (5-3). It lost the other lifestyle shots 0-3 and close-up, colour block, flat lay and still life 1-9. Control reasons: "more professional", "cleaner", "better lighting", "product in focus". Art reasons: "brighter", "warmer", "more eye catching". It also missed the margin bar (22/24 pass against 24/24; both misses were wide lifestyle shots). Set variety, 8 of 16 sets rated: 2.75 against 2.50, too few to read.
- **Decision (owner):** close it for now. Ads keep `image_generate@3` with no planning step. Nothing reaches main: the branch `claude/track-5-art-direction-2f2696` keeps the code, the blind label page (`pnpm eval:label images`), the labels and the analysis (`evals/out/2026-12-09-images-656b208-art-direction-results.md`).
- **If revisited:** a narrower @5 that applies art direction only to lifestyle shots on problem-solution briefs, with no wide shots and the person inside the hero zone (about $1.50 of images and one labelling round). The label page is worth reimplementing for any future taste test.
- **Alternatives rejected:** shipping @4 behind the flag anyway (the owner preferred the control in 4 of 5 shot types); running @5 now (the owner chose to stop here).

## 2026-12-09: Photo swap on the brief card and in the ad drawer (#267)
- **Decision (owner's call):** (a) the brief card shows its photo large at the top, near the angle badge, even when the product has one photo. With two or more, clicking it opens the picker with all of the product's photos; picking one saves it and rewrites only the scene to fit it, with a spinner on the card. Headline, CTA and angle stay. (b) The ad drawer gets **Change photo**: pick a product photo, the scene is refit, and a NEW version is drawn from the same brief with that photo (1 image against the daily limit). The old version stays in the history and restores. Same guards as other edits: one job at a time, never on an approved ad.
- **Shape:** a fourth rewrite mode, `photo`, in the one brief prompt (`MODE_TASK`, lint.ts), not a forked prompt. Code pins angle, headline, CTA and show price to the current brief and checks only the scene; a run where the model didn't see the photo is a miss. A missed refit keeps the new photo and the old scene, with a note. In the drawer the new version is a `regenerate` job (no new job kind or migration) whose `instruction` "New photo" labels it; the brief takes the new photo and scene when the image is saved, and Restore puts the old version's photo back. `PhotoPicker` is shared by both.
- **Why:** the owner wants any product photo pickable when reviewing a brief, and a way to swap an ad's photo without starting over. A scene written for the old photo contradicts the new one (the #255 problem), so the scene must follow the photo.
- **Alternatives rejected:** an `edit` job with the new photo (edit sends the current ad image, not the product photo, so the person wouldn't change); a new `photo` job/version kind (a migration for a label); refitting headline and CTA too (the owner wants only the scene to change); blocking the photo change when the refit fails (the photo is what the user asked for).

## 2026-12-09: One large photo picker for the composer, brief card and ad drawer (#269)
- **Decision (owner's call):** the composer's reference photo is shown about 160 px tall, uncropped and clickable. With two or more photos, a click opens a dialog of large uncropped tiles (2-3 columns) with a large preview of the hovered, focused or selected photo, and **Use this photo** confirms. One photo: shown, no picker. The same `PhotoPicker` component serves the composer, the brief card and the ad drawer (a compact row trigger there). Tiles carry `aria-pressed`; arrows, Home and End move focus. On a phone the dialog is a full-height sheet with the preview on top. The composer keeps its behaviour: the first photo is the default, only a changed one is stored, and there is no scene refit.
- **Why:** the owner found the composer's 64 px photo and 56 px cropped thumbnails too small to judge, and three pickers would drift apart.
- **Alternatives rejected:** picking on click with no confirm (a hover preview needs a separate commit step, and a mis-click on the brief card or drawer costs a model call or an image); cropped square tiles (the owner wants to see the whole photo); a separate full-page picker (a dialog keeps the user in place).

## 2026-12-09: Hybrid ads: the model makes the photo, code designs the ad (direction, pending spike #264)
- **Problem:** the owner judged today's ads as clearly AI-generated and not ready to run. Every ad has the same centred layout, a generic font the model picks, no logo, cliché scenes (golden-hour leaf shadows, coffee and plant props, linen flat lays), a product the model redraws and that drifts from the packshot, and a painted pill button that reads as fake UI.
- **Decision (owner, chosen from options in chat):**
  1. **Code sets the text.** The image model makes a text-free photo. Code renders the headline, price line, CTA and logo into the 9:16 PNG in the brand's own font. This reverses "2026-12-05: Text in the image is drawn by the model" (#10 decision 1). The brief's "rendered inside the image" still holds, because the text is part of the image file.
  2. **The real product is composited, then relit.** The packshot is cut out and placed, then a light model edit pass adds shadows and light, so the product's details stay the real ones.
  3. **Format library, picked by the brief writer.** 6-8 ad formats (for example colour-block panel, full-bleed with scrim, review-quote card, feature callouts, comparison, UGC-style, editorial). The brief writer chooses one per brief to suit its angle.
  4. **Handoff stays the 9:16 image.** No extra sizes, HTML snippet, UTM links or alt-text export.
- **Why now, when the hybrid was rejected on 2026-12-05:** we rejected it because models don't leave clean space and a v1 compositor looks templated. Formats that bring their own space (a colour panel, a scrim, a card) don't depend on the model leaving any. A library chosen per brief, in the brand's font and with its logo, answers the templated look. In exchange, code-set text is always exact, so the OCR retry loop for typos goes away and headline and CTA edits become instant re-renders.
- **Status:** a direction, not yet built. Spike #264 compares it blind against today's ads on Loopy. Eng #265 is blocked on that spike, and the 2026-12-05 entry stands until it lands. The logo follow-up #23 folds into #265.
- **Known risks the spike must answer:** a composited product looking pasted on; cutout edges (Shopify packshots are on white); woff2 brand fonts, which Satori can't read (convert, or fall back to the closest Google Font); a set of formats still reading as a template.
- **Alternatives rejected:** keeping model-drawn text and fixing the look only through prompts and layouts (the font stays generic and typos stay possible); compositing the type and then having the model blend it in (typo risk comes back); compositing the product with no relight (pixel-exact but pasted on); the model redrawing the product as today (details drift); a fixed angle-to-format mapping in code (less variety); only 3 formats (safer, but closer to today's sameness); extra sizes and an HTML interstitial in the handoff (the owner only needs 9:16).

## 2026-12-09: Phantom runs: lock Write briefs, dedupe in startRun, cancel runs that never sent a message (#273)
- **Problem:** a product page showed a run "Writing briefs…" the owner never started, forever, with no button. Write briefs re-enabled while the run view reloaded, so a second click made a second run whose first message (queued in the browser) was never sent. The stale rule only moved runs to review, and the In progress row couldn't be opened.
- **Decision (owner's call on a and b):**
  a. A `briefing` run whose chat has no message, older than `LIMITS.run.phantomMs` (60 s), is a phantom: the briefing sweep cancels it silently. Runs with messages keep the stale rule (review + Retry after 330 s). The choice is a pure function (`sweepChoice`, unit tested); the sweep reads only runs older than 60 s, with their chats' message times, in one query.
  b. The "Writing briefs…" row opens the run view (an Open button and the whole row; the review row too). Opened in a tab with no queued first message, an empty `briefing` run moves to `review` and shows Retry (`releaseEmptyRun`).
  - Client: the composer locks on the first click (a ref, set synchronously, plus state for the spinner) until navigation; it unlocks only if `startRun` fails.
  - Server: `startRun` returns the product's newest run if it was made in the last 10 s from the same parent and is still `briefing` with an empty chat, instead of inserting another. Chosen as the simplest safe guard: no migration, one read, and it catches the case seen (the second click lands after the first request returned). Two requests truly in flight at once could still both insert; the client lock covers that, and the sweep cleans up anything left.
  - The sweep still runs where it did: `loadBrandLive`, which feeds every In progress list (product page and Ads tab), and the run panel's poll.
- **Alternatives rejected:** a unique partial index on (product, briefing, empty chat) (needs a migration and can't see "empty chat"); an idempotency key from the client (more plumbing for the same effect); sending the first message from the server at `startRun` (the turn must stream into the run panel); moving phantoms to review instead of cancelling (they'd show as drafts the user never asked for).

## 2026-12-11: Vercel Web Analytics for visitor counts
- **Decision (owner's call):** add `@vercel/analytics` and render `<Analytics />` in the root layout, so the Vercel dashboard's Analytics tab shows visitors, page views, top pages, referrers, countries and devices. It must also be enabled once in the Vercel project's Analytics tab.
- **Why:** the owner wants to see who visits the deployed app. It is first-party to our host (fixed stack), cookieless (no consent banner), free on the Hobby plan, and a one-line component. It only records on Vercel deployments, not `pnpm dev`.
- **Alternatives rejected:** PostHog (session replay and funnels, but a heavier SDK, a cookie banner and another service for a demo); logging page views to a Supabase table ourselves (more code for what Vercel gives free). Custom events (ads generated, approved) need Vercel Pro and are not added.

## 2026-12-24: CI on every PR, and the scaffold pages removed (#285)
- **Decision:** one GitHub Actions workflow (`.github/workflows/ci.yml`) runs `pnpm test`, `lint`, `typecheck` and `build` as four parallel jobs, on pull requests and pushes to main. Read-only token, no secrets, and a new push cancels the PR's older run.
- **Why:** nothing checked a PR automatically, and the job pipeline, UI and auth are about to change. None of the four needs an env var, so CI needs no secrets.
- **Node 26:** `node --test` on `.ts` files needs type stripping on by default (22.18+ or 23.6+). Vercel's default for new projects is 26.x, and this project was created in December 2026, after that became the default; `package.json` has no `engines` to override it. The project's actual setting was not visible from the session, so the owner should confirm it (Settings, Build and Deployment, Node.js Version) and change `node-version` if it differs.
- **Actions pinned to commit SHAs:** a moved tag can't change what runs. `pnpm/action-setup` is the one third-party action; it reads the pnpm version from `packageManager`, so the version lives in one place.
- **Removed `/storage-check` and `/auth-check`:** both were public in production, and the app's real uploads and per-owner reads now cover what they proved.
- **Alternatives rejected:** one job running the four in sequence (fewer installs, but slower and it hides later failures); Node 22 or 24 (both run the tests, but likely don't match Vercel); adding `engines` to `package.json` (it would override the Vercel setting, a deploy change); running the evals in CI (they call paid models); relying on Vercel's preview build alone (it doesn't run tests or lint).

## 2026-12-23: Braintrust traces of the app's model calls
- **Decision (owner's call):** the app sends traces of its model calls (chat turns, research, briefs, ads, text check) to the Braintrust project `ploy-ads-manager`: full text (prompts, replies, tool calls), tokens, cost and latency, never image bytes. It runs locally and in production, wherever `BRAINTRUST_API_KEY` is set, with the environment on every trace. `braintrust` moves from devDependencies to dependencies. This reverses the "offline only" scope of the 2026-12-08 entry (#218).
- **How:** `src/instrumentation.ts` registers Braintrust's AI SDK telemetry once; one parent span per piece of work carries the skill, prompt version and ids from the `AiTrace` the call sites already pass. `callImageModel` logs its own span because the AI SDK has no telemetry for `generateImage`. A masking function (`omitFiles`, unit tested) strips file bytes from everything sent: with attachment capture off alone, a Nano Banana image still went out as base64 (10 MB of spans in testing, 18 KB after).
- **Why:** `ai_calls` shows cost and failures but not content, so a bad turn could not be read back. `ai_calls` stays the record for cost and reports.
- **Accepted:** visitors' chat messages and store research reach a third party. The free plan includes 1 GB of data a month and keeps it 14 days. The score quota that paused evals is separate: traces carry no scores, and evals stay local.
- **Alternatives rejected:** metadata only (mostly repeats `ai_calls`); sending images as attachments (more data stored, and the ads are already in our Storage); `wrapAISDK` (every call site would import a wrapped SDK, where v7 has a telemetry hook); OpenTelemetry with `@vercel/otel` (two more packages for the same traces).

## 2026-12-24: When to use a server action, a route handler or the server render (#292)
- **Problem:** Next runs server actions one at a time per tab. Measured on 16.5.0 in a throwaway app: a second action waited 6.0 s behind a 6 s one, a `fetch` to a route took 0.12 s, and an action whose 6 s of work was in `after()` held nothing up. Two of our slow calls were actions, and research, which returns at once, was a route.
- **Decision:**
  - The rule: actions for the user's changes and short reads; routes for streaming, files, callers that aren't our UI, a separate time budget, and slow work; the server render for what a page shows first.
  - **Research is started by actions only.** `retryResearch` resets and starts in one call, and `resumeResearch` covers a panel opened on a researching brand. `POST /api/brands/[brandId]/research` is deleted. This replaces the route in R10 D3; `after()` is unchanged. The claim now also needs `research_step = 'detect'`: claiming a run that died later couldn't restart it, but moved `updated_at` and hid Retry for 5 more minutes.
  - **The catalog re-read and Refresh from site are routes** (`catalog/sync`, `kit/refresh`).
  - **The brand page reads the first ads and runs on the server.** Before, they loaded only once Realtime connected, so a blocked websocket meant they never loaded. The stale sweeps stay in the `loadBrandLive` action, because they write.
  - `refreshAvailability` is deleted: nothing has called it since R10 (#180), and the 24 h catalog re-read covers stock.
- **Why research changed:** Retry was two calls, so a tab closed in between left the brand waiting, and a failed request looked like "Researching…" for 5 minutes. Now the error is shown.
- **Accepted:** the other read actions stay actions. They are short, and moving about 17 of them would add a route each for little gain. Add angle, Rewrite and Change photo also stay: they hold up the tab's other actions while the model writes, but the user is waiting on them anyway. Next to move, if it matters: the run panel's 3 s chat poll.
- **Alternatives rejected:** all reads as GET routes, or SWR/TanStack Query (a library and a second cache for data Realtime already keeps fresh); Refresh from site through `after()` and a saved result (needs a column for a proposal nobody has accepted yet).

## 2026-12-24: Campaigns come back, the way Pomelli does them
Design input: [research/pomelli-teardown.md](research/pomelli-teardown.md), [research/ploy-flow-audit.md](research/ploy-flow-audit.md).
- **Decision (owner):** we use the notion of campaigns exactly as Pomelli does. This reverses R10 D1 ("campaigns leave the product", 2026-12-07). Not built yet; the spec changes once the remaining decisions are settled.
- **What a campaign is in Pomelli, as observed:** a title and a short description, with a goal and an optional offer when it starts from the user's prompt; the source photos, and a product when one was picked; and the set of ads made for it. It has its own page, where ads are edited, duplicated, deleted or added. It starts from a suggested idea or from a prompt.
- **Why this isn't the campaign we removed:** the old one was a container the user had to set up and manage before making ads (switcher, archive, add and remove products). Here it is the idea itself: the agent proposes it, and the ads come with it.
- **Alternatives rejected:** keeping runs under a product with campaigns only as a label (today's model).

## 2026-12-24: No agent chat on the brand kit page
- **Decision (owner):** the brand kit page has no agent chat. Pomelli shows one beside its Business Profile; we don't copy that. The kit is edited directly, as today. The ad's own agent is a separate question and is unchanged by this.
- **Alternatives rejected:** Pomelli's agent panel beside the brand cards.

## 2026-12-24: Campaign flow: what following Pomelli settles
Follows from "Campaigns come back" above. Proposed to the owner as consequences of that decision; no objection raised.
- **Main screen:** after brand setup the user lands on Campaigns: a prompt box with suggested ideas under it. Products move into a picker on the prompt box.
- **Briefs:** a suggested idea opens straight to its ads. The user's own prompt gets one short campaign brief to confirm (title, description, goal, optional offer). The brief card per ad goes away. Confirming the brand stays as the pause for input.
- **Products:** a campaign can feature more than one. This reverses R10 D4 (one product per run).

## 2026-12-24: Three ideas with four finished ads each, made while the user checks the brand
- **Decision (owner):** match Pomelli. Each new brand gets 3 suggested campaigns with 4 finished ads each, so opening an idea is instant. This reverses "nothing is generated until you confirm".
- **Why:** after the brand screen, a user waits about 75 s for a first ad today, against about 1 s in Pomelli ([research/ploy-flow-audit.md](research/ploy-flow-audit.md)).
- **Cost accepted:** about $0.70 of images per brand, paid even if the user leaves, and 12 of a visitor's 60 images a day.
- **To settle in the prototype:** what happens to ads already made when the user edits the brand, and what shows if the user confirms before all 12 are ready.
- **Alternatives rejected:** 3 ideas with 1 ad each (about $0.18, but opening an idea means waiting about 40 s for the rest); ideas with no images.

## 2026-12-24: Text as its own layer: a minimal version now, polish later (#265)
- **Decision (owner):** rework this minimally for now, and polish it once the overall flow is updated.
- **Read as (to confirm at the prototype):** new campaign ads get a picture with no text, and code sets the headline and CTA over it in one simple layout. No product cutouts. The picture is a generated scene made from the product photo. Existing ads and today's model-drawn path stay as they are. Fonts, more layouts and framed store photos come with the polish.
- **Why:** a headline edit takes 31 s because the image is redrawn. As a layer it needs no redraw.
- **Replaces** the 2026-12-10 deferral of #265, which was never merged (branch `claude/keep-model-drawn-ads`). Skipping cutouts removes its main objections. Still true: this version is untested, and it touches a working pipeline.
- **Alternatives rejected:** a blind test before building; keeping model-drawn text only.

## 2026-12-24: Kept from our app: the ad's agent, approve and reject, Ploy's look
- **Decision (owner):** each ad keeps its own agent, ads keep Approve and Reject, and the app takes Pomelli's layout and pacing with Ploy's colours and type.
- **Why:** the agent changes a scene from a sentence, which we didn't find in Pomelli's editor. The brief asks for approval. This is a Ploy feature.
- **Alternatives rejected:** copying Pomelli's visual style.

## 2026-12-24: R11, the campaign flow is approved and specced
Prototype: [Campaign flow prototype](https://claude.ai/artifact/4V7cuJPtNpRHScQLYR79ZZ) (`spikes/pomelli-flow/`). Feature list: [research/features-to-keep.md](research/features-to-keep.md). The spec now describes this flow; the app still runs R10 until it is built. "R11 D1" and so on in the spec point here.

Approved by the owner:
- **D1, campaigns replace products as the main screen.** Runs, the Products tab, the run chat, the brief card per ad and saved artifacts go. A campaign holds the offer and direction.
- **D2, 12 ads are made while the user checks the brand** (3 campaigns, 4 ads each). If they confirm early, Campaigns opens at once and the ads fill in.
- **D3, brand edits.** Changes to what you do, audience, voice, facts or words to avoid rewrite the headlines of unapproved ads automatically. A picture style change shows the price and asks before redrawing. Colours apply at once. Approved ads never change.
- **D4, the text layer.** The model draws a picture with no text. Code sets the headline, button and optional price in one fixed layout. Only new ads use it. The saved and downloaded file is one finished image, which meets the assignment's "rendered inside the image".
- **D5, no default CTA on the brand.** Every ad still gets its own button, written with its headline. Pomelli has none at brand level either, and our brief prompt already told the model to use ours at most once per set.
- **D6, citations stay.** Voice lines and source quotes stay on the brand cards; the "check this" badges go. "Left out of your brand" items start a campaign instead of saving an artifact.

Settled while writing the spec (to review with it):
- **D7, a version is a picture.** Text edits save on the ad and make no new version, so restoring an older picture keeps the current words. Why: text changes on every keystroke, and a version per change would bury the pictures.
- **D8, a headline or button the user typed is never rewritten automatically** (extends D3).
- **D9, one product per ad.** A campaign can feature several; its ads are shared out between them. Why: the image call works from one product photo.
- **D10, covers first.** Each idea's first ad is drawn before the rest, and research picks the three ideas itself so there is no extra planning call.
- **D11, near the daily limit, the early ads use what is left**, covers first. Ideas without a picture still show their text.
- **D12, the finished image is rendered with `next/og`**, which ships with Next.js, so there is no new library.
- **D13, Instagram waits.** The layer launches with the Website layout only. Instagram's button sits mid-frame, over the product, so it needs its own test first.
- **D14, a picture test comes before the build.** Sunburst often painted a flat band where the headline goes (S2). It is compared with Nano Banana on three stores and the owner picks. Nano Banana would raise the 12 ads from about $0.71 to about $0.89.
- **Alternatives rejected:** a version per text edit (D7); keeping `ad_runs` under campaigns (two containers for one idea); a new image library for the finished file.

## 2026-12-24: R11 as built (#295)
What differs from the spec as approved, or was settled while building. The spec is updated in the same PR.
- **Sunburst stays the image model (D14).** The picture test drew 12 scenes on each model: both passed the picture check 12 of 12. Sunburst p50 27.6 s and $0.053 a picture, Nano Banana 24.9 s and $0.058. The flat band we feared didn't show up with the new prompt, so there was no reason to switch. Results: [research/picture-test.md](research/picture-test.md). The owner hasn't compared the pictures side by side yet.
- **Ad writing isn't streamed.** The checks compare the ads of a set with each other (angles, buttons, scenes), so they need the whole set. Alternative rejected: starting ads one by one as they stream, which would let a later ad break a rule against one already drawing.
- **Actions, not routes, for confirm, Add ads, retry and Get ideas** (rule of #292): they claim the work and answer at once. Only the campaign brief is a route, because the user waits for it.
- **Brand screen edits are held until Looks good.** Saving each one would rewrite the early ads several times while the user is still reading.
- **Research saves the look as soon as it has it**, so colours and fonts show on the research card while the voice is being written.
- **`next/image` for ads.** The pictures are PNGs of several megabytes; cards show them a few hundred pixels wide. It ships with Next.js. Allowed only for our own `ad-images` path. Alternative rejected: storing our own thumbnails.
- **Font files go in the `ad-images` bucket**, one TTF per brand, so the browser and the finished PNG use the same file. Alternative rejected: a second bucket.
- **`editAd` refuses by subject, not by word.** "Change the light behind the headline" is a picture edit; "change the headline" isn't. The first version refused both.
- **Older ads keep the old edit path** instead of being redrawn as layers: redrawing them would cost money and change ads the user may like.
- **The contract migration waits for the owner**, because it deletes the old runs and saved artifacts.
- **The server only fetches and deletes files it owns.** `final_url`, a version's `image_url`, the font's `url` and `final_path` sit in rows the visitor can write. The download, the zip and the renderer accept only our `ad-images` address (`src/lib/ads/stored-url.ts`), and a delete must be in the owner's folder. Found in review before release.
- **The daily limit counts pictures of deleted ads.** It adds image calls whose job is gone (`ai_calls`), so deleting a campaign doesn't give its images back.
- **One rewrite wins.** Two brand edits in a row start two headline rewrites. Each marks the ads with its own time, and a rewrite whose mark was replaced changes nothing.

## 2026-12-25: R12, a base flow that feels like Pomelli (#301)
Owner: "lets get the base flow to feel identical, adapted for our use case". Time to first ads is parked.
- **Two ways in.** Home stays the landing page. "How it works" opens a welcome page, then a page with one URL card. Both start the same research.
- **"What do you want to make?" after the brand kit**, with Campaigns, and Product ads greyed out (owner). It opens on the click and the save runs behind it.
- **A slim rail instead of top tabs**, there from the brand screen on, so the frame doesn't change after setup. Alternative rejected: keeping tabs, which appeared only once the kit was confirmed.
- **The store card appears on the click**, before the server has checked the store, and stays until the brand page is up. An error brings the form back. Alternative rejected: a spinner in the button, which left the user on the old page for a second or more and then flashed an empty one.
- **A product alone can start a campaign.** Pomelli works this way. The brief writer is told the owner wrote nothing and finds the idea. Our own-prompt route keeps its brief; suggestions still have none ([research/campaign-routes.md](research/campaign-routes.md)).
- **The product picker is a panel, one click per product**, instead of a dialog with Done. It uses Radix popover from `radix-ui`, already installed, so there is no new library.
- **Campaign cards show one ad and the whole idea**, not a stack: the count of ads is in words.
- **Kept ours:** Ploy's light look and type, three suggestions with four ads each, a headline and button on every ad, live text, approve and reject, the ad's agent. Left out: aspect ratio (always 9:16), voice and image upload.

## 2026-12-25: The research page goes back to the checklist (#301)
The owner tried R12 and preferred our original research page to the Pomelli-style store card. Everything else in R12 stays.
- **Restored**: the step checklist with its clock, bar, step times and results. Replaces R11 D6's single card.
- **It also shows from the click**, while the server checks the store, so one page doesn't swap for another.
- **The homepage screenshot is gone from research.** Only the card used it, and it cost a second Firecrawl call per brand. `brands.screenshot_url` stays until the contract migration (#298).

## 2026-12-25: Ads being drawn show the brand's colours drifting (#304)
The owner found the shimmer jumpy and picked "Brand drift" from four live previews.
- **The cause**: the shimmer moved 3 card widths a loop but its pattern repeated every 2.5, so each restart jumped half a card.
- **Brand drift for ads**: soft blobs of the kit's colours, moving there and back. The kit exists before the first ad, so it works for new ads and redraws. It is plain CSS that moves only `transform`: no new library.
- **The colours stay until the picture has loaded**, then fade. Before, a finished ad could flash an empty grey frame.
- **Every frame runs on one clock** (`startTime = 0`), so "Writing…" becoming "Drawing…" doesn't restart the motion.
- **Grey placeholders keep the shimmer, fixed**: the light starts and ends outside the box.
- **Alternatives rejected:** a fixed grey shimmer for ads too (plain); the blurred product photo (needs a photo, and wouldn't match the finished ad); a sketch of the layout (busy, and the ad may not match it).

## 2026-12-25: The research headline changes with the step
Owner's request: replace "Researching your store" with text about what is happening, looping within a step.
- **Lines loop, but only name work the step does.** This revises the rule that the status line never loops (§1.3). The brand voice step is one model call of 25-40 s, so a single line there looks stuck. Alternative rejected: reporting real sub-steps, because one call has none to report.
- **Done with CSS animation and one timer.** No new library.

## 2026-12-25: Product ads (R13)
Owner's request: "we suggest templates and the user can select up to 6. each template generates 1 ad", as Pomelli's Photoshoot does. Owner agreed the picks below ("Build it").
- **Finished ads, not photos.** Each template gives an ad with a headline and button. Alternative rejected: Pomelli's bare photo, then a campaign from it, because ads are our whole product.
- **Six templates come picked**, by product kind and season, from a list in code. Alternative rejected: asking a model, which adds a wait and a cost for a choice the user can change in a click.
- **A set is a campaign row** (`origin: 'product'`), so the editor, agent, approval and download need no second version. It is listed on its own page, so Campaigns stays about ideas. Alternative rejected: a new table.
- **One writing call per set**, not one per template: headlines written apart repeated each other.
- **Angles may repeat within a set**; headlines and numbers may not.
- **All 12 templates kept** after 23 test pictures on four real stores (docs/research/product-templates.md).
- **Left out for now:** custom styles, model preferences, uploading a photo.

## 2026-12-25: Motion pass: loading that moves, transitions that answer faster
Owner's request: loading felt static and the spinner plain.
- **Ad frames: circling colours, a passing light and a changing line.** The first "Brand drift" had blobs larger than the card, moving about 8% of its width a second and stopping at each end. Now they move 41-71% a second at an even speed. Still CSS, still only `transform`.
- **One new spinner everywhere**, four dots that gather and spread, instead of the icon set's ring. No library.
- **Shorter transitions with one easing** (`ease-snap`): screens 250 to 200 ms, brand cards 300 to 200, the editor 200 to 150, the welcome step 500 to 250, a finished ad's reveal 700 to 400.
- **Alternative rejected:** a fake percentage on each ad. The model doesn't report progress, so it would be made up.

## 2026-12-25: Time estimates are round, in words, and rounded up
Owner's request: "usually about 1:10" reads as too exact.
- **From the logs since 2026-12-24:** a picture takes 34 s (one in ten over 39 s, 93 ads), a brief 3 s (over 6 s), research about 55 s. So: drawing "less than a minute", a brief "just a few seconds", research and a set's first ads "about a minute".
- **"30 seconds" for drawing rejected**: more than half of ads take longer.
- **Running over is said out loud** ("taking a little longer than usual"), after 75 s for research and 60 s for a picture.
- **Research steps lose their own times**; the one running clock stays, as a sign of life.

## 2026-12-25: Let's go no longer refreshes the page
Bug: after Let's go, making product ads showed the product list again, though the ads were being made.
- **Cause.** Let's go called `router.refresh()`, so that coming back to the page wouldn't show the draft brand. Changing the URL with `pushState` while that refresh was loading left the address bar on the new page and the screen on the old one. Reproduced on Next.js 16.5 with a slow test page.
- **Decision:** remember approved kits in a module-level map for the life of the tab, instead of refreshing.
- **Alternative rejected:** `refresh()` inside the `confirmKit` action. The screen then waits for the whole page to load before it follows the URL.

## 2026-12-25: Ads lean toward the pointer and offer Edit
Owner's request: a cool but subtle hover on ads that leads into the editor.
- **Lift, a small lean, a soft light and an Edit pill.** The motion makes the ad feel like an object to pick up; the pill says what a click does.
- **CSS does the motion**; the card only passes the pointer's place as variables, so nothing re-renders. No library.
- **Alternative rejected:** a dark cover with a button in the middle. It hides the ad just as the user looks at it.

## 2026-12-25: Moving between ads in the editor is a crossfade
Owner's report: the switch was jumpy. Each ad rebuilt the whole page: it faded in over the grid, the picture started blank, and the ad changed size once its versions arrived.
- **The page stays, the picture crossfades**, and the neighbours' pictures, versions and photos are loaded ahead. Each ad still gets a fresh editor inside, so typed words and saves can't cross from one ad to another.
- **The chat isn't loaded ahead**: a copy could miss a reply that arrived since. It holds its space instead.
- **Alternative rejected:** a sideways slide. More movement on something people do many times in a row.

## 2026-12-25: Create campaign, round one (#311)
Found by reading the flow and running 13 prompts through the real brief and ad writers. The owner approved the round ("Build round one").
- **The offer is set on every ad by code, under the headline.** Before, the headline wasn't allowed to state a discount and nothing else drew it, so offers never reached an ad. Under the headline and not by the price, because the space above the button is already taken by the price. Alternatives rejected: letting the model write the terms in the headline (it can get a number or code wrong); showing it only on the offer-angle ad (the other three would hide the sale).
- **It is read from the campaign, not copied to each ad.** No migration. Unapproved ads in older campaigns with an offer now show it; approved files don't change.
- **Offers are capped at 60 characters and codes at 20** (were 120 and 40), so they fit on the ad.
- **An offer typed in the prompt fills in the brief's Offer** (closes #290). The model reads it and code checks the numbers and the code against the prompt. The user still confirms it. Alternative rejected: patterns alone, which miss "buy one, get one" and dates.
- **The brief writer sees up to 150 products, not 30 with a `packshot`.** That label only means the photo has variant ids: it left 1 of 317 available Allbirds products. Research still uses it (#312). Alternatives rejected: sending the whole catalog (some stores have thousands); embeddings (a new service for something word matching does).
- **No product is better than a wrong one.** An idea about something the store doesn't sell gets an empty product field and a note.
- **The examples in the prompt box are the same for every store.** Alternative rejected: writing them per store, which needs another model call; the suggestions below the box already do that.

## 2026-12-25: No ad count beside Let's go
Owner's request: don't show "1 ads ready" on the brand screen.
- **The count, its progress bar and "Making your first ads" are gone.** The line under the title already says the ads are being made, and Campaigns shows their progress.
- **Errors and "We'll finish your ads on the next screen" stay**, since nothing else on the screen says them.

## 2026-12-25: The brand cards read in order
Owner's request: logo and name top left, what you do to its right, and a page that parses in a meaningful order.
- **Who you are, how you look, who you talk to and how, then the rules.** Before, the page opened with a sentence about the brand ahead of its name, and the logo was two rows away from the colours and fonts.
- **The look comes before the words.** Colours, fonts and pictures can be checked at a glance, and Pomelli does the same: name, logo beside fonts, colours, with images in a tall column ([Google's screenshot](https://blog.google/innovation-and-ai/models-and-research/google-labs/pomelli/), [research/pomelli-teardown.md](research/pomelli-teardown.md)).
- **Audience before voice**: who you talk to, then how.
- **Picture style is wide, with large photos**, beside colours stacked over fonts. In three equal columns its long text left the other two mostly empty.
- **Alternative rejected:** audience and voice straight after what you do. It keeps the words together, but puts the slowest cards to check first and splits the logo from the rest of the look.
- **The main colour is labelled "Ad buttons"** (owner agreed). It says what the colour does; "Main" would not. The other colours stay unlabelled, because no other one is drawn on the ad by code.

## 2026-12-25: The research page has no clock
Owner's question: a timer, a spinner or an animation? Owner agreed the pick below ("Make the change").
- **The running clock goes; the estimate and step bar stay.** This reverses "the one running clock stays, as a sign of life" from earlier today. The headline now changes every 2.6 s, which does that job, and "1:08 · usually about a minute" pointed out that we were late.
- **A soft light passes over the filled part of the bar.** The brand voice step takes 25-40 s and the bar stood still for all of it. The light reuses the `sweep` style, claims no progress, and is off under reduced motion.
- **The time is still measured**, to say "Taking a little longer than usual" after 75 s.
- **Alternative rejected:** a spinner beside the estimate. The running row already has one.

## 2026-12-25: A dark theme, olive with Ploy's lime
Owner's request: a dark theme like Pomelli's. The owner chose from mocks: "A with the bright lime buttons", then "Serif italic" for titles. Research and colours: [research/dark-theme.md](research/dark-theme.md).
- **Olive black and serif italic titles come from Pomelli; the lime is Ploy's.** This relaxes "Ploy's look" from 2026-12-24, in dark only. Alternatives rejected: Pomelli's muted lime (too close a copy); a neutral black with our own title font (keeps the old decision, but the owner preferred the warmth).
- **Light doesn't change**, so titles are Geist in light and Playfair Display in dark. The font is only downloaded when dark needs it.
- **It follows the device, with a Light / Dark / System menu.** Alternatives rejected: dark for everyone; light until someone finds the menu.
- **Home stays light**, because it follows ploy.ai. A `.light` wrapper keeps that part of the page out of the theme.
- **A small script in `<head>` sets the theme before the first paint**, as the Next.js guide does, so a dark page never flashes white. Alternatives rejected: a cookie read on the server (every page would wait for the request); `next-themes` (a library for about 60 lines).
- **Photos and logos get a white tile in dark.** This replaces "normal blend in dark" for product photos: a tile also covers logos.

## 2026-12-25: Product ads: suggestions you can see, that move on (#323)
Owner's request: the template page felt like the same one template. Owner agreed the picks below ("Build all four").
- **Suggested for this product is its own row, with a reason under each tile.** Before, the six were only ticks scattered through the full list. Pomelli preselects six too, but doesn't say why.
- **Each kind of product has its own ranked list**, still in code, and phone cases and other tech accessories are a kind of their own. Before, four of the six were the same for every product. Alternative rejected: asking a model, for the same reason as in R13 (a wait and a cost for a choice one click changes).
- **Templates the product already has ads from come last**, so "Other templates" offers something new. They can still be picked.
- **The suggestions hold still while the page is open**, even if an ad finishes in the background.

## 2026-12-25: Product ads: add your own style (#325)
Owner agreed: "describe a look or upload a reference image, then reuse it across the brand" ("Build all four").
- **A picture becomes words before it is used.** The user sees and can change exactly what we'll ask for, and the picture's own product, logo or text can't end up in an ad. Alternative rejected: sending the picture to the image model as a second reference, which may copy the look more closely but also what's in it.
- **A style is a row whose id works like a template's**, so sets, Retry, the editor and the agent needed no second version. No new table link: `briefs.template` stays text.
- **Removing a style hides it.** Its ads keep their name and Retry keeps working.
- **No editing a saved style** for now: changing it would change what older ads are redrawn with. Make another one instead.
- **A new style is picked straight away**, in place of the last pick when six are picked.
- **Tested** on two real products with a typed style and one read from a picture full of another product and text: docs/research/product-templates.md.

## 2026-12-25: Product ads: thumbnails per kind of product (#322)
Owner agreed: thumbnails that match the product type ("Build all four"). 11 of 12 showed the same orange bottle, mostly on beige, so the page read as one template.
- **Five made-up products, one per kind**, each template with its own palette. General products show the mug. Alternative rejected: drawing the templates on the user's own product, which adds a wait and a cost before anything is chosen.
- **Static files**, about $3 once. No text or logo on the products, so no store sees another's.

## 2026-12-25: Product ads: ten bold styles (#324)
Owner agreed: about ten more templates, mostly bold ("Build all four"). We had five quiet styles; Pomelli has ten, many bold.
- **Ten added, ideas of our own** rather than Pomelli's list: Colour pop, Splash, Liquid metal, Neon night, Paper craft, Clay world, On a podium, Larger than life, In bloom, Comic book. Liquid metal is the one we share.
- **Bold happens round the product, never above it**, in one shared framing, because the headline needs the top third.
- **The product stays a photograph** in every style, so what's sold is what's shown.
- **Suggestions now mix one or two bold styles in** with the shots that suit each kind of product.
- **All ten kept** after 20 test pictures on four real stores (docs/research/product-templates.md).

## 2026-12-25: A font menu in the ad editor
Owner's request: change an ad's font from a curated set of 10 to 15, with the text updating live.
- **Fourteen Google Fonts in four groups** (clean, tall, serif, character), each at a heavy weight. All were rendered on screen and as the finished PNG and compared. No script face made it: Caveat was too thin to read on the price and button, and Pacifico's tails ran into the line below.
- **The pick is per ad, and the brand's font stays the default.** Every ad is in the brand's font until someone chooses otherwise. Alternative not taken: a pick that changes the whole campaign or brand, which is a brand kit setting, not an ad edit.
- **One font for all the ad's text**, not a separate one for the headline and button: one choice, and pairs can clash.
- **The files and letter widths ship with the app** (1.6 MB, loaded only when the menu opens or an ad uses one). Alternative rejected: fetching from Google on first pick, as for the brand's font, which adds a wait to something that should feel instant.
- **A menu that stays open after a pick**, not a select, so fonts can be tried in a row. A focused select also jumps to a font by letter, which would clash with A for Approve.
- **The ad's agent can't change the font** yet.

## 2026-12-26: Product ads: stop suggesting In use
Owner's choice, after judging In use ads blind twice: 7 of 18 with today's wording got a Run mark, against 10 of 10 for the other realistic templates. The rejected ones look fake or staged.
- **In use is never among the suggested six**, for any kind of product. It was first for phone cases and general products. It stays in the list for anyone who wants it. Alternative not taken: leaving it suggested.
- **The template's wording stays.** Two rewrites (a real action; the same as a phone snapshot) did no better than today's: 1 and 2 of 8 against 3 of 8 (docs/research/product-templates.md).

## 2026-12-26: A missing brand font gets the closest one, not always Archivo (#333)
Owner's request, after ten new brands ran through the default flow and seven came out in Archivo.
- **A model names the closest Google font.** Paid fonts like Freight Big or Domaine are well known by name, and new ones keep turning up. The name is used only if Google Fonts really has it. Alternatives rejected: a hand-written table (covers only the fonts we thought of); choosing among the 14 curated fonts (coarser, and no closer match for most sans fonts); the store's own font files (most are paid, and their licences cover the store's site, not our ads).
- **The briefs model, not Haiku**, though both named only real fonts for 11 test names: Sonnet was faster (1-3 s against 2-4 s), and it costs under $0.001 a brand. Reused role, so no new setting.
- **Serif or not comes from the site's CSS**, and decides the last resort: Playfair Display or Archivo.
- **Hyphens in a font name are spaces.** "Freight-Big-Pro" was thrown away before it was looked up.
- **Existing brands keep their font**, so ads people have already reviewed don't change under them. For the same reason the finished file uses the stored font.

## 2026-12-26: One ad from the store's own photo
Owner's request, after 30 prototypes on ten stores: "these all look great, and better than the other ads in most cases. Lets build this for both products and campaigns."
- **One of a campaign's four ads, not a fifth.** The owner asked for "one ad per campaign". Four stays the promise on the button, and a campaign now draws three pictures instead of four. Alternative not taken: a fifth ad.
- **In product ads it is a template, first and already picked.** Like the others, it moves to the end once the product has an ad from it.
- **The photo is never redrawn.** Code extends a plain backdrop with `sharp`, which we already use. Alternative rejected: asking an image model to extend it, which can change the product and costs as much as a new picture.
- **A vision model describes the photos and code ranks them.** Always taking the store's first photo worked for about 19 of 30 products by eye: others carried icons or text, or were cut off. One call looks at up to 12 photos. If it fails, plain backdrops decide.
- **There is always a photo to use.** If none has a plain backdrop, the best one is cropped, so no product is left out.
- **Edits and new pictures through the agent use the image model**, and the agent says so. Choosing another photo doesn't.
- **It counts toward the daily limit** like any ad, so the count stays one job, one image.

## 2026-12-26: A redraw shows from the click
Owner's report: after Use another photo, the old ad stayed on screen for seconds as if nothing had happened.
- **The browser marks the ad busy at once**, for every action that ends in a new picture (another photo, a different picture, Retry, the agent). The server only marks it after rewriting the scene, about 5 s later.
- **Laid over the live rows, not written into them**, so a reload or a Realtime event during the wait can't bring the old ad back.
- **Alternative rejected: mark the row before the rewrite on the server.** Other tabs would see it too, but a failed rewrite or a dead server would leave a good ad stuck as drawing until the sweep.
- **The old picture stays covered until the new one has loaded**, and Approve waits for that too.

## 2026-12-26: The ad editor has no clock
Owner's request: no ticking timers. Say what is happening, in text that loops, beside the loader.
- **The editor uses the ad cards' changing line** in place of "Drawing the new picture · 0:23". It was the last clock in the app; the research page lost its own on 2026-12-25.
- **The estimate stays** ("Usually less than a minute", then "Taking a little longer than usual" after 60 s). Owner's choice. Alternative rejected: removing every estimate too.
- **Before the drawing starts, one line names the click** ("Planning a new picture"), as "A redraw shows from the click" set up. The changing lines take over once it draws.
- **Redraws get three lines instead of one**, so the text loops there and on the cards. Checking keeps its single line.
- **Every other wait on a model gets the same loader** (`loading-line.tsx`): the brief, campaign ideas, Refresh from site, reading a style picture, a new photo and the ad's agent. The lines name only work that wait does, as on the research page. Quick saves and page loads keep their button spinners and grey blocks.
- **Refresh from site says it in a bar under the title**, not in its button, which would change width with every line.
