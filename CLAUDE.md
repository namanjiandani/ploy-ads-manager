# Ploy AI Ads Manager (take-home)

URL -> research brand + products -> generate 9:16 image ads -> manage (review,
iterate, approve). Full brief: docs/brief.md. Ignore the time budget mentioned
in the brief; there is no time limit on this project. Working software that
feels good still matters more than breadth.

## Fixed stack (do not substitute)
Next.js App Router, React, Tailwind. Vercel AI SDK + AI Gateway + AI Elements
for agent, chat UI and image generation. Supabase for Postgres, Storage and
optional auth (single demo user). Firecrawl for research. Hosted on Vercel.

## Where shared context lives
- docs/brief.md: the assignment. Never edit.
- docs/research/: one file per research question, findings with source links.
- docs/spec.md: source of truth for what we build. Code follows the spec; if
  code must diverge, update the spec in the same PR.
- docs/decisions.md: append-only log. Date, decision, why, alternatives rejected.
- docs/how-it-works.md: plain-English walkthrough of every pipeline, updated in
  the same PR as the code it describes.
- docs/note.md: draft of the submission note (product decisions and reasons).

## Task status
GitHub Issues are the only task board. Labels: research, spec, eng, spike, blocked.
- Start of session: `gh issue list`, read your issue and its comments, then
  `git fetch && git rebase origin/main`.
- During: comment on the issue when you make a decision or hit a blocker.
- End: open a PR with "Closes #N", and comment what was done and what is left.
- Work you discover but won't do now: open a new issue, don't expand scope.

## Working rules
- One issue per session, one branch per issue, small PRs.
- Research sessions write only under docs/research/. Spec sessions write only
  docs/spec.md and docs/decisions.md. Eng sessions do not change the spec
  without logging a decision.
- Spike sessions write under spikes/<slug>/ and put their written findings in
  docs/research/<slug>.md. Spike code is throwaway: standalone scripts, no
  imports from or into the app, never deployed. Anything worth keeping gets
  reimplemented properly under an eng issue.
- Spike outputs (images, raw JSON) are committed under spikes/<slug>/out/ so
  other sessions and I can see them. Keep individual files under 5 MB.
- I must be able to explain every part in a review. Do not add a library,
  pattern or abstraction without a line in docs/decisions.md saying why.
- Any product decision the brief leaves open: propose options, ask me, then
  log the answer in docs/decisions.md and docs/note.md.
- Never commit secrets. Keys live in .env.local.

## Commands
Package manager is pnpm. Next.js 16: read `node_modules/next/dist/docs/` before
using an API you are unsure of (see AGENTS.md).
- `pnpm dev`: dev server on http://localhost:3000.
- `pnpm build`: production build (also type-checks).
- `pnpm test`: unit tests (`node --test`).
- `pnpm lint`: ESLint.
- `pnpm typecheck`: generate route types, then `tsc --noEmit`.
- CI (`.github/workflows/ci.yml`) runs test, lint, typecheck and build on every
  PR and push to main, on Node 26 with no secrets. It does not run the evals.
- `pnpm db:new <name>`: new SQL migration in `supabase/migrations/`.
- `pnpm db:push`: apply pending migrations to the hosted project. Needs a
  one-time `npx supabase login` and `npx supabase link --project-ref <ref>`.
- Deploy: `npx vercel deploy --prod` (project `ploy-ads-manager`). Env vars
  live in Vercel for all three environments; add new ones with
  `npx vercel env add NAME --environment production` (and preview, development).

Env vars (`.env.local`, names in `.env.example`): `AI_GATEWAY_API_KEY`,
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
`SUPABASE_SECRET_KEY` (server only), `FIRECRAWL_API_KEY`,
`BRAINTRUST_API_KEY` (optional: model call traces and `eval:bt`).

Supabase clients: `src/lib/supabase/client.ts` (browser), `server.ts` (server,
publishable key + cookies), `admin.ts` (server only, secret key, bypasses RLS).
