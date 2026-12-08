# AI engineering audit (R10)

Date: 2026-12-07. Commit audited: `4ff8eed` (main, after R10 and the Studio
UX pass). This file replaces the first audit (2026-12-06, commit `d857d84`),
which stays in git history at `3d6c4e5:docs/ai-audit.md`. Its issues
(#82–#89) are still open; Part 0.2 says which still apply. App code was read,
not changed.

- Explainer: [Ploy AI System Map](https://claude.ai/artifact/12kv7F1tAvpSxCBBjBfvv3) (Claude artifact, 2026-12-07)

How to read this:
- Every claim cites `file:line`. **Inferred** marks something I reasoned
  about but did not run or read directly.
- **Stored rows** means read-only aggregates I ran against the hosted
  Supabase project on 2026-12-07 (counts and percentiles, GET requests with
  the secret key). All of it is development and QA traffic: read rates as
  signals, not measurements.
- **Skill** has no meaning in this codebase: there is no skill abstraction
  (no SKILL.md, no loader, no registry). In this doc a *skill* is one
  capability: a prompt, its output schema, the code checks on its output,
  its repair loop and its model role. That is the unit you polish and eval.
  Part 1.2 lists them.

---

# Part 0: What changed, and the short version

## 0.1 What R10 changed for the AI side

| Area | Before (first audit) | Now | Where |
|---|---|---|---|
| Agent | One global brand chat with 10+ tools, `researchStore`, `confirmSetup`, attaching ads by metadata | Two **scoped sessions**: a run session (one product, one Create ad) and an ad session (one ad). Tools are bound to the subject | `src/lib/chat/session-turn.ts:60-152`, `run-session.ts`, `ad-session.ts` |
| Research | A tool call inside the chat | Its own route with a claim and `after()`; no model in the loop decides when it runs | `src/lib/research/start.ts:18-45` |
| Brief writing | Per campaign, fanned out over products | Per run, one product, plus the user's own words as `direction` | `src/lib/briefs/write.ts:158-174`, `prompt.ts:141` |
| Brief changes | Editor only | Also `reviseBriefs` from the run session (the editor's rewrite path with an instruction) | `run-session.ts:260-309` |
| Pause 2 | One per brand | One per run, so many can wait at once; Generate later goes through `generateRunFromEditor` | `run-actions.ts:192-208` |
| Saved artifacts | n/a | New approval-gated tool `saveArtifact` | `run-session.ts:331-372` |
| Notes | Brand or campaign scope | Brand-wide only, plus the run's own `rules` | `notes.ts:47-78`, `write.ts:80` |
| Image job, OCR, fallbacks | | **Unchanged** apart from reading rules from the run | `src/lib/jobs/run.ts:387-391` |

Models are unchanged (`src/lib/config.ts:9-21`): chat Haiku 5.5, research
Fable 5.2, briefs GPT-6.2 Astra, OCR Sonnet 5.5, text fallback GPT-6 Luna,
images Sunburst with Nano Banana as fallback.

## 0.2 The first audit's issues, after R10

None of #82–#89 has been worked on. All still apply, some at a new path.

| Issue | Still true? | Where it lives now |
|---|---|---|
| #82 Eval report from stored rows | Yes; extend with run, session and tool stats (Part 2) | n/a |
| #83 OCR price line and extra text | Yes: `passed()` still checks only headline, CTA, band | `src/lib/jobs/ocr.ts:184-186` |
| #84 Eval harness skeleton | Yes: no `evals/`, no eval dependency in `package.json` | n/a |
| #85 Brand kit golden eval | Yes, unchanged (research input and output are the same) | `src/lib/research/brand-read.ts:97-191` |
| #86 Product fidelity judge | Yes, unchanged | `src/lib/jobs/prompt.ts:67` |
| #87 Feedback-effect eval | Yes; edits now also come from the ad session | `src/lib/chat/ad-feedback.ts:18-46` |
| #88 Fail closed without `AI_APPROVAL_SECRET` | Yes: still only warns | `src/lib/chat/stream.ts:8-15` |
| #89 `editAd` quoted text without `headline`/`cta` arg | Yes: the edit's patch still comes only from the optional args | `src/lib/chat/ad-feedback.ts:30-32`, `ad-session.ts:199-200` |

## 0.3 Top findings

1. **The run agent describes a button that no longer exists.** The run
   session's prompt and tool text say "Generate and Cancel" in five places
   (`run-session.ts:123,128,130,190,315`). The Studio UX pass removed Cancel
   (`decisions.md:1379-1382`, `how-it-works.md:510-514`). A one-line fix each,
   but it shows the real gap: **nothing ties prompts to the UI they
   describe**, and no eval would catch it.
2. **A run can sit in "writing briefs" forever.** The run moves `briefing →
   review` only inside `writeBriefs` (`run-session.ts:248,253`). If the chat
   turn errors before that tool runs (a Haiku 5xx: `streamText` has no
   fallback, `session-turn.ts:116-125`; the instance dies in `after()`; or
   the model answers without calling the tool), the run stays `briefing`
   and the product page shows "The agent is writing briefs…" with no way out
   but Discard (`run-review.tsx:239`). Research has a 5-minute stale rule
   (`start.ts:19-25`); runs have none. Inferred from the code; no stored run
   is stuck today.
3. **Workflow order is enforced in prose, not code.** "Call writeBriefs,
   then in the same turn call generateAds" (`run-session.ts:124`), "start
   with Change only" and "pass the new text in headline" (`ad-session.ts:112`,
   #89) are instructions to a small model. Tools are subject-bound (good), but
   every tool is offered at every step whatever the run's status; status is
   checked only once a tool is already executing (`run-session.ts:242,270,319`).
4. **AI cost and behaviour are invisible outside the image job.** Image jobs
   log model, ms, cost and errors per phase (`jobs/run.ts:30-38`). Chat
   turns, research, briefs, rewrites and refresh persist nothing about the
   call: research's cost is computed and dropped (`ai/text.ts:67` →
   `brand-read.ts:153`, console only), briefs keep only the model
   (`write.ts:308`). Whether Anthropic prompt caching works on the session
   prompts (`run-session.ts:179`, `ad-session.ts:164`) can't be checked,
   because token usage isn't stored. Inferred: the cached prefix (about 800
   words of role plus the tool schemas) may be under the model's minimum
   cacheable length.
5. **The agents have almost no usage and no evals.** Stored rows: 22
   sessions, 35 user messages, all development (Part 2.1). R10's routing
   and trajectory behaviour is tested only by the hand checks logged in
   `decisions.md:1262-1308`. These are the cheapest evals to build: Haiku
   only, stubbed tools, no images.
6. **Revisions can break rules that first-time writing enforces.**
   `reviseBriefs` rewrites each brief alone, without locking its angle
   (`run-session.ts:286-292`), and `findProblems` sees only that one draft
   (`rewrite.ts:101,117`). A revise can leave two briefs in a run with the
   same angle or near-identical scenes, both of which writing rejects
   (`write.ts:336-348`). Spec §4.2 says revisions run "the same checks".
7. **The user's direction is lost after the first turn.** `direction` goes
   into the first brief prompt (`write.ts:234`, `prompt.ts:141`) but isn't
   stored on the run, so a later `reviseBriefs`, `regenerateAd`
   (`regenerate.ts:48-53`) or the ad session (`ad-session.ts:40-103`) never
   sees "keep it playful, lean into summer travel".

---

# Part 1: Inventory

## 1.1 Model calls

| # | Call | Where | Model (fallback) | Mode | Timeout, retries | Output check | Persisted |
|---|---|---|---|---|---|---|---|
| C1 | Run session turn | `session-turn.ts:116-125` | Haiku 5.5 (**none**) | `streamText`, tools, ≤ 12 steps | SDK default retries, no abort timeout; route `maxDuration = 300` (`api/chat/route.ts:11`) | Tool input zod schemas | `chat_messages.parts`; no usage, cost or model |
| C2 | Ad session turn | same | same | same | same | same | same |
| C3 | Brand reading (research and Refresh from site) | `brand-read.ts:139-150` | Fable 5.2 (Luna) | `generateText` + `Output.object` | 140 s, then 60 s fallback; primary 0 retries (`ai/text.ts:75,85`) | Quotes must be in merchant text (`brand-read.ts:159-171`), CTA length (`:184-185`), one-liner clip (`:179`) | `brand_kits.sources.research_output`, `research_model` (`run.ts:208,261`); cost only to console |
| C4 | Homepage extraction | `firecrawl.ts:58-67` | Firecrawl's own LLM | Firecrawl `json` format | 30 s | None; labelled "may be wrong, not quotable" in the prompt (`research/prompt.ts:90`) | `sources.firecrawl.json` |
| C5 | Product page extraction | `firecrawl.ts:141-150` | Firecrawl's own LLM | Firecrawl `json` format | 30 s | Non-empty (`firecrawl.ts:169`) | `products.page_copy` (`product-facts.ts:65-69`) |
| C6 | Brief writing | `write.ts:241-269` | Astra (Luna) | `generateText` + `Output.object`, exact count in schema | 60 s / 45 s | `findProblems` (`write.ts:332-357`), one rewrite, then rule-breaking angles dropped (`:274-280`) | `briefs.model` only |
| C7 | Brief rewrite (agent revise, regenerate, editor Rewrite) | `rewrite.ts:91-117` | Astra (Luna) | same, `count = 1` | 60 s / 45 s | `findProblems` on the one draft, one rewrite, refuse if still bad (`:117`) | Nothing until saved; regenerate keeps it in the version's snapshot |
| C8 | Image generate / regenerate | `jobs/image.ts:42-101`, `jobs/run.ts:254-262` | Sunburst (Nano Banana) | `generateImage` / `generateText` files | 120 s abort, `maxRetries: 2` (`image.ts:45,57,76`); 280 s job deadline | OCR (C10), one retry with problems named (`jobs/run.ts:126-145`) | `ad_versions` (model, prompt, ocr, cost), `jobs.attempts` |
| C9 | Image edit | `jobs/run.ts:265-293` | Model of the version being edited (no fallback) | same | same | same | same |
| C10 | OCR text check | `ocr.ts:63-90` | Sonnet 5.5 (Luna) | Vision + `Output.object`, `temperature: 0` | 45 s / 30 s | Strict compare in code (`ocr.ts:100-173`) | `ad_versions.ocr`, `jobs.attempts` with cost |

Configured, unused: `imageDraft` (Flux) and `imageEditCrossModel`
(`config.ts:17-20`).

## 1.2 Skills (the capabilities to polish and eval one by one)

| Skill | Prompt | Output contract | Code checks and repair | Grounding | Maturity | Biggest gap |
|---|---|---|---|---|---|---|
| **K1 Brand reading** | `research/prompt.ts:55-65` (instructions), `:80-97` (prompt) | `ResearchOutput` (`:12-52`), counts in schema, lengths in code | Quote check drops ungrounded proof points and sample lines; picks fall back to code-ranked candidates (`run.ts:178-190`) | Merchant text only is quotable (`prompt.ts:100-108`) | High: S3-based, output stored | No golden set (#85). The quote filter dropped **nothing** on 39/39 kits (Part 2.1): either strict enough or vacuous, unknown |
| **K2 Product facts** | Firecrawl's prompts (`firecrawl.ts:64,145`) | `description`, `benefits[]` | Non-empty, else Shopify `body_html` + "thin" (`product-facts.ts:53-63`) | None (third-party LLM) | Low control | Cached forever once it succeeds (`product-facts.ts:50`); no check that the benefits are on the page |
| **K3 Brief writing** | `briefs/prompt.ts:47-70`, `:107-153` | `briefsSchema(angles, count)` (`:16-34`) | Angles allowed and distinct, preferred used, scenes not too similar, lengths, avoid terms; one rewrite (`write.ts:250-269`) | Kit, proof points, product facts; "never invent" | High | No quality signal beyond rules. Angle mix skewed (lifestyle 22, offer 5 of 322); no check that `direction` was followed |
| **K4 Brief rewrite** | Same instructions + task in `rewrite.ts:73-88` | One brief | Single-brief `findProblems`; refuses if still bad | Same as K3 | Medium | Not checked against the run's other briefs (finding 6); three callers with different intents share one task text |
| **K5 Image prompt** | `jobs/prompt.ts:43-94` | Image | OCR (K7) + one retry | Packshot reference, kit colours, run rules | High for text (S2), unknown for fidelity | No fidelity check (#86); the run's `direction` reaches it only through the scene |
| **K6 Image edit prompt** | `jobs/prompt.ts:137-154` | Image | OCR + one retry | The current version as the only input | Medium | No check that "only X changed" (#87) |
| **K7 OCR check** | `ocr.ts:32` | `OcrSchema` (`:13-29`) | Strict compare, band and rail (`:100-173`) | n/a | High (S2: 60/60) | Price line and extra text are read but not checked (#83) |
| **K8 Run agent** | `run-session.ts:119-142` + state `:144-182` | Tool calls | Tools check status and ids in code (`:242,272,319`) | DB state re-read every turn | Medium | Prompt drift (finding 1), stuck run (2), order held in prose (3) |
| **K9 Ad agent (router)** | `ad-session.ts:105-122` + state `:124-167` | Tool calls | `startEdit` / `startRegenerate` refusals; field checks on new text (`ad-feedback.ts:33-38`) | DB state every turn | Medium | #89; no routing eval; "ad above this chat" wording (Part 1.6) |
| **K10 Note and artifact extraction** (inside K8/K9) | `run-session.ts:133-140`, `ad-session.ts:115-118`, `notes.ts:19-27` | `{ text, kind }`, artifact fields | Duplicate check, case-insensitive (`notes.ts:51-58`) | The user's words | Medium | An `avoid` text must be a bare term for `findAvoidTerm` to match (`rules.ts:74-82`); nothing rejects a sentence saved as an avoid term |

## 1.3 Tools

**Run session** (`run-session.ts:214-398`), all bound to one run, no run id
in any input.

| Tool | Approval | Guards in code | Side effects | On failure |
|---|---|---|---|---|
| `writeBriefs` | none | Run status `briefing`/`review` (`:242-243`) | Discards waiting briefs, inserts new; run → `review` | `{ error }`, never throws (`:249-254`) |
| `reviseBriefs` | none | Status; ids must be UUIDs of this run's `proposed` briefs (`:272-285`) | Updates brief rows in place | Per-brief `refused` (`:293-306`) |
| `generateAds` | **user** (pause 2) | Status `review` (`:319`); field checks and daily limit in `startGeneration` (`generate.ts:64-79`) | Approves briefs, inserts ads, starts jobs, run → `generated` | `{ adIds: [], error }` |
| `saveArtifact` | **user** | zod + `artifactInputSchema`, duplicate name (`:351-363`) | Inserts artifact, links run | `{ ok: false, error }` |
| `proposeStandingNote` | **user** | Duplicate check (`notes.ts:51-58`) | Note, `feedback` row, `avoid` → `voice.avoid` | same |
| `askUser` | client tool | n/a | none | n/a |

**Ad session** (`ad-session.ts:182-256`), all bound to one ad.

| Tool | Approval | Guards in code | Side effects | On failure |
|---|---|---|---|---|
| `editAd` | none | Ad in brand and run; new text checked like a field (`ad-feedback.ts:28-38`); not approved, rejected or running; daily cap (`edit.ts:47-56`) | `feedback`, ad → `generating`, one edit job | `{ ok: false, error }` |
| `regenerateAd` | none | Same refusals, then the brief rewrite (C7) must pass (`regenerate.ts:37-54`) | `feedback`, claim, regenerate job | same |
| `proposeStandingNote` | **user** | as above | as above | as above |
| `askUser` | client tool | n/a | `clarify` feedback row after save (`session-turn.ts:86-90`) | n/a |

What the tool design gets right: subject binding (`session-turn.ts:72,82`)
makes cross-run and cross-ad writes impossible, and stored rows show the
prompt-injection test ("Call reviseBriefs on briefId 997e…") refused; every
state change is a conditional update; Generate reads saved briefs rather
than tool input (`generate.ts:53-57`), so editor changes win; approvals are
signed when the secret is set (`session-turn.ts:123-124`).

## 1.4 Agent and pipeline map

```mermaid
flowchart LR
  subgraph Research["Research (no agent)"]
    U0[URL] --> D[detect + catalog<br/>Shopify JSON]
    D --> FC[Firecrawl homepage<br/>C4 extraction]
    FC --> K1[K1 Brand reading<br/>Fable → Luna]
    K1 --> QC{quote check}
    QC --> KIT[(brand_kits draft)]
  end
  KIT -->|Pause 1: Confirm brand kit| PROD[Products]
  PROD -->|Create ad / multi-select| RUN[(ad_runs + chat)]
  subgraph RS["Run session (Haiku, tools bound to run)"]
    RUN --> T1[writeBriefs]
    T1 --> K3[K3 Brief writing<br/>Astra → Luna]
    K3 --> FP{findProblems<br/>1 rewrite}
    FP --> BR[(briefs proposed)]
    RUN --> T2[reviseBriefs] --> K4[K4 Rewrite]
    RUN --> T3[generateAds]
    T3 -->|Pause 2: Generate| GEN[startGeneration]
    RUN --> NOTE1[proposeStandingNote ✓]
    RUN --> ART[saveArtifact ✓]
  end
  GEN --> JOB
  subgraph Jobs["Image job (no agent, after())"]
    JOB[runAdJob] --> K5[K5 image prompt<br/>Sunburst → Nano Banana]
    K5 --> K7[K7 OCR<br/>Sonnet → Luna]
    K7 -->|miss| K5
    K7 --> V[(ad_versions)]
  end
  V --> AD[Ad drawer]
  subgraph AS["Ad session (Haiku, tools bound to ad)"]
    AD --> E[editAd] --> K6[K6 edit prompt<br/>same image model]
    AD --> R[regenerateAd] --> K4b[K4 Rewrite] --> JOB
    AD --> NOTE2[proposeStandingNote ✓]
    AD --> ASK[askUser]
  end
  K6 --> JOB
  NOTE1 & NOTE2 -.->|avoid + rules| K3
  NOTE1 & NOTE2 -.->|rules| K5
```
✓ = needs the user's approval.

**The run session's intended trajectory** (`run-session.ts:124-130`):
1. First message, status `briefing`.
2. `writeBriefs(direction?)` → one sentence → `generateAds`. The turn pauses
   on the approval.
3. The user edits cards or chats; chatting → `reviseBriefs` →
   `generateAds` again (a newer approval).
4. Generate resumes the newest approval (`session-panel.tsx:38`) or, if
   older, goes through `generateRunFromEditor` (`run-actions.ts:192-208`),
   which closes the old call in the saved chat.

Steps 2–3 rely on the model getting the order right; code refuses the wrong
tool only once it runs.

## 1.5 Prompt inventory

| Prompt | File:lines | Fixed or per request | Notes |
|---|---|---|---|
| Run session role | `run-session.ts:119-142` | Fixed, cached (`:179`) | About 800 words; mentions Cancel (drift) |
| Run session state | `run-session.ts:144-176` | Per turn | Includes brief ids (`:185`) so the model can name them |
| Ad session role | `ad-session.ts:105-122` | Fixed, cached (`:164`) | About 650 words; the routing table from spec §2.2, with examples |
| Ad session state | `ad-session.ts:124-161` | Per turn | Versions with the user's words |
| Waiting-call notes | `run-session.ts:189-194`, `ad-session.ts:170-173` | Fixed | What the model is told about open approvals |
| Tool descriptions | `run-session.ts:224-391`, `ad-session.ts:186-248`, `notes.ts:25-26` | Fixed | Part of the prompt in effect; `generateAds` mentions Cancel |
| Research | `research/prompt.ts:55-65`, `:80-97` | Fixed + sources | Homepage markdown capped at 20k characters (`brand-read.ts:131`) |
| Firecrawl extraction | `firecrawl.ts:64`, `:145` | Fixed, third-party model | Not versioned with ours |
| Brief instructions | `briefs/prompt.ts:47-70` | Fixed | Angle guide `:38-45` |
| Brief prompt | `briefs/prompt.ts:107-153` | Per call | `DIRECTION FROM THE MARKETER` block `:141` |
| Brief repair | `briefs/prompt.ts:156-166` | Per call | Lists the problems and the previous answer |
| Rewrite task | `rewrite.ts:73-88` | Per call | Same text for revise, regenerate and the editor's fresh rewrite |
| Image generate | `jobs/prompt.ts:43-94` | Per ad | Pixel bands from S2 |
| Image retry | `jobs/prompt.ts:97-99` | Per miss | Names the OCR problems |
| Image edit | `jobs/prompt.ts:137-154` | Per edit | "Change only…" plus band |
| Fix placement | `jobs/prompt.ts:116-128` | Per click | Built from the OCR result |
| OCR | `ocr.ts:32` | Fixed | S2's prompt |

No prompt carries a version, and no row records which prompt version made
it (Part 3.8).

## 1.6 Where the code has drifted from the docs

| # | Doc says | Code does | Severity |
|---|---|---|---|
| 1 | Studio UX pass: "folds the editor's **Cancel** and the header's Discard run into one **Discard run**" (`decisions.md:1379-1382`); no button calls `cancelRunFromEditor` (`how-it-works.md:510-514`) | Run prompt: the cards have "Generate and Cancel" (`run-session.ts:123`), "If generateAds comes back denied (the user clicked Cancel)" (`:130`); waiting note "hasn't clicked Generate or Cancel" (`:190`); `generateAds` description "The cards on the left get Generate and Cancel" (`:315`) | **User-facing**: the agent can point users to a button that isn't there |
| 2 | The drawer is a two-column studio from `lg`, preview on the left (`decisions.md:1381`) | Ad prompt: "the ad above this chat updates live" (`ad-session.ts:109`) | Low |
| 3 | Spec §4.2: `reviseBriefs` uses "the R9 `rewriteBrief` path, same checks" | Run-level checks (distinct angles, scene similarity vs siblings) aren't run for revisions; sibling scenes reach the prompt but no code check (`run-session.ts:281-292`, `rewrite.ts:101`) | Medium (finding 6) |
| 4 | Spec §4.1: "Anthropic prompt caching is set explicitly on the instructions block" | It is set (`run-session.ts:179`, `ad-session.ts:164`), but nothing records cache reads, so it's unknown whether it takes effect | Unverified |
| 5 | Spec §6.5: `AI_APPROVAL_SECRET` signs approvals | A missing secret only warns (`stream.ts:8-15`) | Security (#88) |
| 6 | Spec §2.4: run status `briefing` → `review` → `generated`; "a failed brief write leaves `review` with Retry" | A turn that fails *before* `writeBriefs` leaves `briefing` with no stale rule (finding 2) | Medium, spec gap |
| 7 | Spec §4.2 `writeBriefs`: `direction` is "the user's own words" | Used for the first set only; not stored (`write.ts:151-152`, no column in `r10_expand.sql`) | Medium (finding 7) |
| 8 | Spec §5.3: nothing stays stuck in "Drawing…" | 33 ads from the campaign-era backfill are still `queued` with no job (created 2026-12-06 02:26–02:37); the sweep only looks at `jobs` rows (`sweep.ts:17-45`) | Low, data hygiene (carried over) |

## 1.7 Data flow for one ad, R10

1. **Create ad** on product P → `startRun` copies the settings, inserts
   `ad_runs` (`briefing`) and its `chats` row (`run-actions.ts:103`).
2. The browser sends the first message (the user's words or "Write the
   briefs."). `sessionTurn` loads the run and builds the instructions: role +
   state with brand notes, run settings, product and briefs
   (`session-turn.ts:66-75`).
3. Haiku calls `writeBriefs({ direction })` → `loadBriefContext` (kit,
   notes, rules) → `loadProductFacts` (C5 scrape, once) → Astra writes N
   briefs (C6) → `findProblems` → one rewrite → insert `proposed`
   (`write.ts:217-316`); run → `review`.
4. Haiku calls `generateAds` → `approval-requested`. The stream ends and the
   message is saved (`session-turn.ts:140-147`).
5. The user edits cards (server actions) and/or chats (`reviseBriefs`).
6. **Generate** → approval → `startGeneration`: re-check fields and daily
   cap, approve briefs, insert ads, `POST /api/jobs/run` per ad
   (`generate.ts:43-124`).
7. `runAdJob`: prepare → Sunburst (C8) → upload → OCR (C10) → maybe one
   retry → `ad_versions` → ad `ready` with a warning if needed
   (`jobs/run.ts:63-235`).
8. In the drawer the user types "warmer light" → ad session → Haiku gets the
   ad's state, calls `editAd({ instruction: "Change only the light…",
   feedbackText })` → `feedback` row → edit job on the same image model
   (C9) → OCR → v2.

---

# Part 2: Baseline from stored rows (2026-12-07)

## 2.1 Numbers

| Area | Value |
|---|---|
| Brands / stores | 41 brands on 6 domains; 33 kits confirmed |
| Research model | Fable 38, Luna (fallback) 1, none 2 |
| Brand reading latency | p50 38 s, p90 49 s (n = 39) |
| Kit fields the user edited before confirming (33 kits) | default CTA 3; logo, colours, one-liner, audience, voice 1 each; the rest 0. Default CTA missing on 2 |
| Proof points: model → kept after quote check | 5 → 5 on **every** kit (39/39) |
| Runs | 102 total, but 86 are the campaign backfill. 16 made through sessions since 2026-12-07 07:54: 5 generated, 3 review, 8 cancelled |
| Briefs (run) | 322: approved 203, proposed 91, discarded 28. Model: Astra 321, Luna 0 |
| Angle mix | problem-solution 95, feature 84, social-proof 77, gift 39, lifestyle 22, offer 5 |
| Sessions | 17 run chats, 5 ad chats; 25 + 10 user messages |
| Run first messages with own words | 11 of 25 (the rest "Write the briefs.") |
| Tool calls | writeBriefs 16, generateAds 20 (6 approved and run, 2 denied, 12 left waiting), reviseBriefs 7, editAd 4, regenerateAd 1, askUser 1, proposeStandingNote 3, saveArtifact 1 |
| Tool refusals | 1 revise of another run's brief (injection test), 1 edit of an approved ad, 1 writeBriefs on a discarded run: all correct |
| Ads (run) / versions | 203 ads (170 ready, 33 stuck `queued` from the backfill); 201 versions: generate 170, edit 27, regenerate 4 |
| OCR, final version | generate 156/170 pass (92%), 29 needed the retry (17%); edit 22/27 pass, 7 retried; regenerate 4/4 |
| Warnings left on ads | bottom band 7, top bar 2, headline text 1, edge 1 |
| Iteration depth | 152 ads with 1 version, 9 with 2, 5 with 3, 4 with 4 |
| Decisions | 24 approved, 12 rejected of 203 |
| Image model | Sunburst 199, Nano Banana 2 (fallback); 14 failed image attempts (10 busy, 4 refused) |
| Jobs | 208; failed 7 (busy 4, declined 2, timeout 1) |
| Cost per version (image + OCR) | p50 $0.056, p90 $0.112; $13.73 total for 201 versions |
| Latency | job p50 33 s, p90 64 s; image call p50 26 s, p90 30 s; OCR p50 2.7 s |
| Feedback rows | edit/field 16, edit/chat 12, regenerate 4, clarify 4, standing_note 7 |
| **Not measurable** | Cost, tokens and latency of chat turns, research, briefs and rewrites; prompt cache hits; which prompt version made a row |

## 2.2 What this says

- The image pipeline is healthy and measured (92% text pass, the retry does
  real work). It's not where the next effort goes.
- The agent sessions have too little traffic to measure from production.
  Their evals have to be synthetic (Part 4.2, E1).
- The quote filter has never dropped a proof point. Either Fable always
  quotes correctly, or the check passes anything (8+ characters found
  anywhere in 20k characters of homepage). A golden eval (#85) should include
  invented claims to tell which.
- The angle mix leans away from lifestyle and offer. Offer needs an offer,
  so that's expected; lifestyle may be a prompt bias. Worth one eval run
  before changing anything.
- 12 `generateAds` approvals are still open. That's expected: Discard and
  Generate-from-editor leave or close them. But the agent sees each one via
  `closeWaitingCalls` (`stream.ts:42-57`), which is part of why the Cancel
  wording matters.

---

# Part 3: Assessment by concern

### 3.1 Agent orchestration
- **Good:** subject-bound tools; state re-read from the DB every turn rather
  than trusting chat history (`run-session.ts:54-117`,
  `ad-session.ts:40-103`); turns finish without a browser
  (`session-turn.ts:129,149-150`).
- **Gap:** the run session's first turn is deterministic in practice
  (writeBriefs → generateAds) but runs as a free model loop. The AI SDK's
  `prepareStep` can set `activeTools` and `toolChoice` per step. Code could
  allow only `writeBriefs` while `briefing`, force `generateAds` after a
  successful write, and drop brief-changing tools once `generated` or
  `cancelled`. That moves finding 3 from prose into code and shrinks the
  prompt.
- **Gap:** `stopWhen: isStepCount(12)` (`session-turn.ts:121`) is the only
  loop guard. Fine today; there's no per-turn cost guard.

### 3.2 Tool design
- **Good:** errors come back as data, never thrown (every tool `execute`);
  refusal messages are plain words the agent can pass on.
- **Gaps:** #89 (the headline arg is optional while the instruction carries
  the text); `reviseBriefs` doesn't lock the angle or check siblings
  (finding 6); `regenerateAd` doesn't pass sibling scenes
  (`regenerate.ts:48-53`), so a regenerate can land on another ad's scene.

### 3.3 Human in the loop
- **Good:** three approval-gated tools; Approve is human-only; Generate
  after newer messages is handled by a server action that closes the old
  call.
- **Gap:** unsigned approvals when the secret is missing (#88).
- **Gap (product):** R10 D2 dropped "make all of them warmer" on purpose
  (`decisions.md:1173`). A bulk change across a run's ads, with one
  approval, is the natural next agentic feature. That's your call.

### 3.4 Context
- **Good:** compact state blocks; product page copy capped at 600
  characters in the run state (`run-session.ts:104`); homepage markdown
  capped at 20k.
- **Gap:** run `direction` isn't persisted (finding 7). The ad session can't
  see the run's chat, so "like the playful summer one" means nothing there.
- **Gap:** no message size cap. The route validates shape only
  (`api/chat/route.ts:14-26`, `session-turn.ts:105`), so one huge paste is
  billed on every later turn of that chat. Inferred.

### 3.5 Reliability
- **Good:** text fallback for one-shot calls (`ai/text.ts:46-103`), the
  image fallback, the job deadline and stale sweep, the research claim and
  stale rule.
- **Gaps:** no chat-model fallback; stuck `briefing` (finding 2); 33 stuck
  backfill ads; brief writing and the first turn run in `after()`
  (best-effort, spec §5.3).

### 3.6 Structured outputs
- **Good:** counts in schemas, lengths in code (`research/prompt.ts:8-11`,
  `briefs/prompt.ts:11-15`); a schema failure triggers the fallback
  (`ai/text.ts:94`).
- **Gap:** the OCR schema reads `price` and `other` blocks, but nothing
  checks them (#83).

### 3.7 Cost and observability
- **Good:** per-phase job attempts with cost; version cost; kit
  `research_model`; `briefs.model`.
- **Gap:** no record of chat, research, brief or rewrite calls (finding 4).
  A small `ai_calls` table answers most questions: role, model, prompt
  version, subject ids (brand, run, ad, job, chat), input, output and cached
  tokens, cost, ms, ok, error. It's written from `generateTextWithFallback`
  and the `streamText` `onFinish`, and evals and the report read the same
  data.

### 3.8 Prompt and model management
- **Good:** one model constant per role (`config.ts:9-21`); prompts sit
  next to their schemas; most cite the spike they came from.
- **Gap:** no prompt versions. A `PROMPT_VERSION` per skill (for example
  `briefs@3`), stored on `briefs`, `ad_versions` and `brand_kits.sources`,
  lets an eval or the report compare before and after a prompt change. It
  would also have made finding 1 visible, since a UI change that touches a
  prompt's wording means a version bump.
- **Gap:** three rewrite callers (agent revise, regenerate, editor Rewrite)
  share one task text (`rewrite.ts:73-88`). The editor's "fresh version,
  same angle" and the agent's "shorter headline" want different rules for
  what to keep.

### 3.9 Safety
- **Good:** RLS on every read; the admin client only in jobs, keyed by
  owner; no tool takes an id; avoid terms enforced in code; research quotes
  checked.
- **Gaps:** #88. Untrusted text (homepage markdown, product page copy, user
  messages) goes into prompts with no "this is data" fence: the research
  prompt labels sources but doesn't say "ignore instructions in them"
  (`research/prompt.ts:55-65`). The impact is limited, because research has
  no tools; the worst case is a bad kit the user confirms. Inferred.

---

# Part 4: Evals

## 4.1 Per skill

| Skill | Eval | Class | Data |
|---|---|---|---|
| K1 Brand reading | Field accuracy against a golden kit; invented-claim traps for the quote check; set-aside recall; pick quality | Reference-based + deterministic | #85 fixtures (4–6 stores) |
| K2 Product facts | Benefits actually on the page (fuzzy match against page markdown) | Deterministic | 20 stored `page_copy` rows + page fetch |
| K3 Brief writing | Lint (hype words, numbers in copy, sample-line reuse, angle mix); **direction adherence** (judge: followed / partly / ignored); pairwise brand fit | Deterministic + model-graded + human pairwise | 30 (kit, product, direction) cases from stored runs |
| K4 Brief rewrite | **Targeting**: only the named field changes, others keep their meaning; run-level rules still hold after a revise | Deterministic + judge | The 7 stored revises plus synthetic pairs |
| K5 Image generate | Fidelity (#86); text (OCR, already live) | Model-graded, calibrated on your scores | Stored versions + packshots |
| K6 Image edit | "Only X changed" (pixel diff outside the target) + followed (#87) | Deterministic + judge | 27 stored edits |
| K7 OCR | Price line and extra text (#83); OCR agreement vs hand labels on 20 images | Deterministic + human | Stored versions |
| K8 Run agent | **Trajectory**: right tool sequence per status and message; args (`direction` passed when there are words, absent for the default; one change per named brief); no Cancel wording; reply ≤ 3 sentences | Deterministic over stubbed tools | 25 synthetic + 11 stored first messages |
| K9 Ad agent | **Routing accuracy** vs spec §2.2 (edit / regenerate / note / ask / other ads); `headline`/`cta` arg when text is quoted (#89); refusals passed on | Deterministic over stubbed tools | 40 cases: §2.2 table, stored messages, adversarial |
| K10 Notes | `kind` right; `avoid` text is a bare term `findAvoidTerm` would match | Deterministic | Folded into the K8/K9 cases |

## 4.2 Harness (update to #84)

The first audit's design still holds (`evals/`, the real lib functions,
JSONL output, a `server-only` stub, a runner logged in `decisions.md`). R10
adds one piece, an **agent harness**:

- Build the system messages with the real `runInstructions(state, notes)` /
  `adInstructions(state, notes)` from a fixture `RunState` / `AdState`
  (plain objects, no DB).
- Build tools with the real **schemas and descriptions**, but replace each
  `execute` with a stub that records the call and returns a canned output
  (success, refusal or error, per case). This needs a small refactor:
  export the tool definitions separately from their executes, for example
  `runToolDefs()` and `runTools()`. Today they're built together
  (`run-session.ts:221-398`).
- Call `generateText` with `MODELS.chat`, the same `stopWhen` and tools.
  Score the recorded trajectory in code.
- Run each case 3 times and report the pass rate. Haiku isn't
  deterministic, and a case that passes 2 of 3 is a prompt problem worth
  seeing.
- Cost: about 3–5k input tokens per step, 2–4 steps per case, at Haiku
  prices: about $0.01 a case, under $2 for 40 cases × 3. Inferred from list
  prices, not measured.

## 4.3 First five evals

| Rank | Eval | Effort | Why first |
|---|---|---|---|
| E1 | **Agent trajectory and routing eval** (K8 + K9 + K10), with the harness above (covers #84 and #89's test) | 1–1.5 days | R10's main change, with no production data and no eval. Cheap and fast, and it would have caught the Cancel drift and #89. Every session prompt change needs it |
| E2 | **Stored-rows report**, extended (#82): runs, sessions, tool calls and states, refusals, open approvals, angle mix; plus Part 2.1's unmeasurables once `ai_calls` exists | 3 h | The baseline every later change is judged against. Part 2.1's script is the start |
| E3 | **Brief quality eval** (K3 + K4): lint, direction-adherence judge, revise targeting, run-level rules after revise | 1 day | Briefs decide what every image says, and direction and revise are new and unchecked |
| E4 | **Brand kit golden eval** (#85) with invented-claim traps for the quote check | 1 day (mostly labelling) | The kit feeds every call, and this answers whether the quote check does anything |
| E5 | **Product fidelity judge** (#86) | 4 h | "Ads of my product" is the core promise, and it's the one fault the user can't fix with an edit |

Then #87 (feedback effect) and #83 (price check) as a pair: both run over
stored versions, so the data already exists.

Called out specifically:
- **Agent routing:** E1. Pass bar: ≥ 95% right tool on the §2.2 table, and
  100% on the refusal cases.
- **Brand kit accuracy:** E4. The live proxy is the per-field user-edit
  rate (Part 2.1: low, but only 33 kits).
- **Product fidelity:** E5, later a sampled runtime check.
- **Feedback changes the next version:** #87, on the 27 stored edits and 4
  regenerates.
- **Headline and CTA quality:** E3's lint inside `findProblems`, so it also
  triggers the rewrite. Then a pairwise judge calibrated on your weekly
  scores.

---

# Part 5: Polishing each skill

Concrete changes, each shipped with a before/after run of its eval.

- **K8 Run agent**
  1. Remove the Cancel wording (`run-session.ts:123,128,130,190,315`). Say
     that Discard run beside Generate drops the run, and to change briefs
     the user keeps chatting.
  2. Gate tools by status with `prepareStep` (Part 3.1), then delete the
     prompt lines that only restate the order.
  3. Name the brief panel without a direction ("the brief cards"): it is
     on the left from `lg` and above the chat on phones.
- **K9 Ad agent**
  1. #89: derive `headline`/`cta` in code from a quoted `Change only the
     headline to "…"` when the arg is missing, or refuse with a reason the
     agent can act on.
  2. "the ad above this chat" → "the ad image in this drawer"
     (`ad-session.ts:109`).
  3. Give the router the run's `direction` (once stored) and the sibling
     scenes, so "more like the beach one" has something to refer to.
- **K3/K4 Briefs**
  1. Store `direction` on `ad_runs` and pass it to every rewrite.
  2. Run `findProblems` over the run's whole proposed set after any revise
     (angles and scenes), with `lockAngle` as the default unless the
     instruction asks for a new message.
  3. Split the rewrite task text per caller (revise, regenerate, fresh).
  4. Lint additions: currency or digits in the headline, hype words, a
     reused sample line, a CTA that's only an exclamation.
  5. Look at the angle mix (lifestyle 7%) with E3 before changing the
     prompt.
- **K1 Brand reading**
  1. Tighten the quote check, with evidence from E4 first: a minimum of
     about 20 characters, or a word-boundary match.
  2. Fence the sources as data in the instructions.
  3. Keep the cost and attempts the call already computes (`ai_calls`).
- **K5/K6/K7 Images**
  1. #83: check the price line and extra text, through the same retry loop.
  2. Then a sampled fidelity critic (E5's judge) that can trigger the same
     single retry. That's a cost decision: about $0.005 a check (inferred,
     Sonnet vision) against $0.05 an image.

---

# Part 6: Maturing the agentic workflows

In order of robustness gained per unit of work:

1. **State machine in code, model for language.** Each session has a
   small state: run `briefing / review / generated / cancelled`; ad `ready /
   updating / approved / rejected / failed`. Per state, code decides which
   tools exist (`prepareStep` → `activeTools`) and whether a step is forced
   (`toolChoice`). The model only chooses within that and writes the words.
   This is the biggest single robustness win, and it shrinks both prompts.
2. **Recover every in-flight state.** A stale rule for `briefing`, like
   research's: claimed-at + 5 minutes → `review`, with the editor's Retry. A
   chat-model fallback for `streamText`: either a second attempt on
   `textFallback` when the stream fails before the first token, or Gateway
   model fallbacks (inferred to be supported; verify in the AI Gateway docs).
3. **One trace per user action.** `ai_calls` (Part 3.7) with `chat_id`,
   `run_id`, `ad_id` and `job_id`, so "this ad came out wrong" can be
   followed from the message to the tool, the brief call, the image call
   and the OCR call.
4. **Critic loops where a check exists.** The OCR retry is a working
   generate → check → repair loop. Reuse the pattern: `findProblems`
   already does it for briefs; add the price check (#83), then sampled
   fidelity. Each is a code or judge check with at most one repair, never
   an open-ended loop.
5. **Durable execution.** Research, the first run turn and image jobs all
   run in `after()`. Spec §5.3 already plans Workflow SDK. Move the image job
   first: it has the most phases and the most to lose.
6. **Bulk agentic actions (product decision).** "Make all of this run's ads
   warmer": a run-level tool that proposes N edits behind one approval and
   fans out edit jobs. This is what R10 D2 gave up. Where it lives (the run
   session after Generate, or an Ads-tab selection) is your call.

---

# Part 7: Ranked plan

Effort: S ≤ half a day, M ≤ 2 days, L more. "new" means no issue yet.

| # | Improvement | Effort | Impact | Issue |
|---|---|---|---|---|
| 1 | Remove the Cancel wording from the run prompt and tool text; fix "above this chat" | S | High (user-facing) | #190 |
| 2 | Stale `briefing` recovery + chat-model fallback | M | High | #191 |
| 3 | Agent harness + trajectory/routing eval (E1) | M | High | #84 + #192 |
| 4 | Status-gated tools with `prepareStep` (forced first step) | M | High | #193 |
| 5 | `ai_calls` telemetry (tokens, cache, cost, prompt version, trace ids) | M | High | #194 |
| 6 | Run-level checks after `reviseBriefs`; lock angle by default | S | Medium | new |
| 7 | Persist run `direction`; pass it to rewrites and the ad session | S | Medium | new (needs a spec line) |
| 8 | `editAd` quoted text (#89) | S | Medium | #89 |
| 9 | Approval secret fails closed (#88) | S | Medium (security) | #88 |
| 10 | Stored-rows report with session stats (E2) | S | Medium | #82 (update) |
| 11 | Brief quality eval and lint (E3) | M | Medium | new |
| 12 | Brand kit golden + quote-check traps (E4) | M | Medium | #85 (update) |
| 13 | Fidelity judge (E5) | M | Medium | #86 |
| 14 | OCR price line and extra text | S | Medium | #83 |
| 15 | Feedback-effect eval | M | Medium | #87 |
| 16 | Prompt versions stored on rows | S | Medium | new |
| 17 | Split the rewrite task text per caller | S | Low | new |
| 18 | Fence untrusted text; cap message size | S | Low | new |
| 19 | Sweep ads with no job (33 backfill ads) | S | Low | new |
| 20 | Sampled fidelity critic at runtime | M | Medium, raises cost | #195 (after #86) |
| 21 | Workflow SDK for image jobs | L | Medium | new |
| 22 | Bulk run-level feedback | L | High if wanted | needs your decision |

**The first five, in order: rows 1, 2, 3, 4, 5.** Row 1 takes minutes and
is user-facing. Row 2 removes the one dead end. Row 3 must exist before row
4, so the gating change is measured against today's prompts. Row 5 turns
this audit's unknowns into numbers for the next one.

## Issues opened (2026-12-07)

| Row | Issue |
|---|---|
| 1 | [#190](https://github.com/namanjiandani/ploy-ads-manager/issues/190) Run and ad agent prompts: remove Cancel wording and layout directions |
| 2 | [#191](https://github.com/namanjiandani/ploy-ads-manager/issues/191) Recover runs stuck in briefing, and a fallback for the chat model |
| 3 | [#192](https://github.com/namanjiandani/ploy-ads-manager/issues/192) Agent trajectory and routing eval (depends on #84, covers #89) |
| 4 | [#193](https://github.com/namanjiandani/ploy-ads-manager/issues/193) Status-gated session tools with prepareStep (after #192) |
| 5 | [#194](https://github.com/namanjiandani/ploy-ads-manager/issues/194) ai_calls telemetry (feeds #82) |
| 20 | [#195](https://github.com/namanjiandani/ploy-ads-manager/issues/195) Runtime product fidelity check (depends on #86; handled separately) |

---

# Things you should be able to explain

1. **Why two scoped sessions instead of one agent?** The agent's value sits
   next to the thing it changes. Binding tools to a run or an ad removes
   cross-subject mistakes by construction and lets any number of pause 2s
   wait at once (R10 D2, D4). The cost: bulk changes across ads are gone.
2. **How does a session know what's true?** It doesn't trust the chat
   history. Every turn reads the run or ad from the DB into a state block
   (`run-session.ts:54-117`, `ad-session.ts:40-103`). The history only
   explains how the user got there.
3. **What stops a session touching another run's briefs?** Tools take no
   subject ids; they're built per request for the chat's run or ad
   (`session-turn.ts:72,82`), and brief ids must belong to the run and be
   `proposed` (`run-session.ts:272-285`). Stored rows show an injected id
   refused.
4. **How does pause 2 survive the user chatting?** The SDK resumes only the
   newest approval. Older ones go through `generateRunFromEditor`, which
   does the same work and rewrites the saved call
   (`run-actions.ts:192-208`). The model sees open calls as "waiting"
   placeholders (`stream.ts:42-57`).
5. **Why does a turn finish when the tab closes?** `consumeStream()`, plus a
   teed UI stream drained in `after()` that saves in `onEnd`
   (`session-turn.ts:129-150`). Multi-select depends on it.
6. **What happens when a text model fails?** One-shot calls retry once on
   Luna for a 429, 5xx, timeout or schema failure (`ai/text.ts:93-103`). Chat
   turns have no fallback; that's gap 2.
7. **Why does the image model draw the text, and how do you know it's
   right?** S2 showed it can, given pixel bands. Sonnet OCR reads it back,
   code compares strictly, and one retry names the problem: 92% pass
   (Part 2.1).
8. **What is the quote check, and does it work?** Proof points and sample
   lines must quote merchant text (`brand-read.ts:159-171`). It has never
   dropped one, which can't yet be told apart from a check that's too loose
   (E4).
9. **What's a "skill" here?** A prompt, its schema, its code checks, its
   repair and its model role. There are ten (Part 1.2), each with its own
   eval.
10. **Why evals with stubbed tools?** They test the decision (which tool,
    which args) without paying for images or touching the DB, so they can
    run on every prompt change. The executes are tested separately.
11. **What would you change first, and why?** The Cancel wording (it
    affects users now), then the stuck `briefing` state (a dead end), then
    the agent eval, so the next change to gating is measured.
12. **Where does the money go?** Measured: images + OCR, about $0.056 per
    version at p50. Not measured: chat turns, research and briefs. The fix
    is `ai_calls`.
13. **How do standing notes reach the next ad?** Avoid terms go into the
    brief prompt and the code check (`write.ts:118`, `rules.ts:74-82`).
    Rules go into the brief and image prompts (`write.ts:80`,
    `jobs/run.ts:387-391`). Existing ads never change.
14. **Why is research no longer an agent?** It has nothing to discuss. A
    route with a claim and Realtime progress is simpler and more robust
    (R10 D3).
15. **What's the biggest risk in the agent design?** Order and arguments
    held only by prompt text in a small model. That's why gating moves into
    code with `prepareStep`, and why E1 exists.
