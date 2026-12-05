# Decisions: append-only log of decisions (date, decision, why, alternatives rejected).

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
