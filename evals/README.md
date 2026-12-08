# Evals

Offline evals that call the app's **real** prompt and tool code (no copies),
so a run measures what ships. Two suites: `agents` (#192) and `briefs`
(#226); the layout is the one #84 planned for the others (brand kit,
fidelity).

```bash
pnpm eval agents                          # every case, 3 runs each, writes evals/out/
pnpm eval agents --only ad.edit --runs 1 --no-write --verbose
pnpm eval agents --model chat=anthropic/claude-sonnet-5.5
```

Needs `AI_GATEWAY_API_KEY` in `.env.local`. No database: the suite never
touches Supabase. A full `agents` run is 114 cases × 3 = 342 turns, about
90 seconds and about $0.08 on Haiku. `EVAL_MODEL=<id>` does the same as
`--model`.

### Braintrust (#218)

The same suite, logged as a Braintrust experiment in the project
`ploy-ads-manager`, for comparing prompt versions and models side by side:

```bash
pnpm eval:bt agents                                                    # MODELS.chat, 3 runs per case
EVAL_MODEL=anthropic/claude-sonnet-5.5 EVAL_EXP=agents-sonnet pnpm eval:bt agents
EVAL_ONLY=ad.edit EVAL_RUNS=1 EVAL_LOCAL=1 pnpm eval:bt agents         # local only, nothing sent
```

Needs `BRAINTRUST_API_KEY` too (except with `EVAL_LOCAL=1`). The default
experiment name is `agents-<model>-<sha>`. `agents/agents.eval.ts` is a thin
wrapper over the same `CASES`, `runTurn` and `score`. Each attempt logs:
- **output**: the trajectory
- **metadata**: `caseId`, `session`, `group`, `table`, `refusal`, `run`,
  `promptHash`
- **scores**: `pass_all`, each check (null when the case doesn't run it) and
  `cache_hit_rate`
- **metrics**: `cost_usd`, `latency_ms` and token counts

Offline only: the app never imports Braintrust (`decisions.md`, 2026-12-08).
`evals/out/` stays the record in git. Add a row to `summary.md` with
`pnpm eval` whenever a Braintrust run is worth keeping.

## Layout

```
evals/
  run.ts              CLI: pnpm eval <agents|briefs|briefs-pairwise|briefs-rejudge> [--model chat=<id> | briefs=<id>] [--runs n] [--only x] [--no-write] [--verbose]
  label.ts            CLI: pnpm eval:label briefs, the local blind-labeling page for judge calibration
  bt.ts               CLI: pnpm eval:bt <suite>, runs <suite>/<suite>.eval.ts in Braintrust
  lib/git.ts          the short sha (+dirty) both CLIs name a run by
  register.mjs        resolves `server-only` to an empty module (lib files import it)
  lib/empty.cjs       that empty module
  agents/
    harness.ts        one session turn, as sessionTurn runs it, with stubbed tool executes
    fixtures.ts       RunState / AdState objects (Loopy), history builders
    run-cases.ts      run session cases
    ad-cases.ts       ad session cases
    score.ts          checks: route, args, reply, validArgs, noMissingUi, length
    suite.ts          runs cases × N, metrics (pass rates, p50/p90 turn, cache hit)
    agents.eval.ts    the Braintrust wrapper
  briefs/             #226, local only
    fixture-data.json frozen brand kits, products, notes and stored briefs (5 stores)
    fixtures.ts       loads them; baseFor() builds what loadBriefContext would
    cases.ts          18 write + 11 rewrite cases, 7 hold-out
    harness.ts        one case through draftBriefs / draftRewrite, no fallback
    score.ts          deterministic checks and the four judges
    suite.ts          cases × N, metrics (overall, tuned, hold-out, angle use)
    report.ts         the .md report and the summary row
    pairwise.ts       two saved runs, judged in both orders
    calibration.ts    blind pairs, labels, judge-vs-person agreement
    label.html        the labeling page (A / B / Tie, keys 1 / 2 / 3, a reason)
    calibration.json  the pairs, their hidden sources and the person's labels (committed)
  lib/summary.ts      appends a row to its suite's table in summary.md
  out/
    summary.md                       one row per run, newest last (committed)
    <date>-<suite>-<sha>.md          per-case report (committed)
    <date>-<suite>-<sha>.jsonl       one line per attempt: trajectory, checks, tokens, cost (committed, < 5 MB)
```

`<sha>` is `HEAD`, with `+dirty` when `src/lib/chat` has uncommitted
changes, so a report says which prompts it measured. The report also prints
a hash of each session's ROLE prompt.

## How the agent harness works

`runTurn` (`agents/harness.ts`) does what `sessionTurn`
(`src/lib/chat/session-turn.ts`) does, minus the database and the stream:

1. System messages from the real `runInstructions` / `adInstructions` on a
   fixture state, with the case's brand notes.
2. Tools from the real `runTools` / `adTools`, built with no Supabase client,
   then each `execute` swapped for a stub that records the call and returns
   the case's canned output (or the tool's normal success shape). Schemas,
   descriptions and `askUser` (a client tool) are untouched. The ad
   session's default `editAd` stub applies the real quoted-text guard
   (`quotedTextProblem`, #89), so a call that quotes a new headline without
   `headline` is refused as in the app.
3. The case's history (UIMessages, as `chat_messages` stores them) goes
   through `closeWaitingCalls` and `convertToModelMessages`, like a real turn.
4. `generateText` with `MODELS.chat` (or `--model`), `isStepCount(12)` and
   the session's `toolApproval`. As in the app, a tool that needs the user's
   approval or `askUser` ends the turn.
5. The same status gate as the app (`prepareStep` with `runGate` / `adGate`
   from `src/lib/chat/gating.ts`, #193), with the gate's `steer` line
   (`withSteer`, #220) and the same `repairToolCall` (#203). The fixture's
   status stands in for the database and moves as the real tools move it: a
   brief write takes a `briefing` run to `review`, a started edit or
   regenerate makes the ad `generating`.

The trajectory is every tool call in order (executed, paused on approval,
client tool, invalid input, or `gated`: a tool the gate didn't offer in that
step, which the SDK refuses and the chat doesn't show) plus the reply text.
Scoring leaves `gated` calls out of the route and `validArgs`.

If `sessionTurn` gains an option that changes what the model sees or can
call (for example #193's `prepareStep`), add it to `runTurn` too, or the
eval stops measuring the app.

## Scoring

Every case runs the global checks:
- **validArgs**: no tool input failed its schema (a case can allow one tool
  to fail and retry with `allowInvalid`, e.g. an avoid note sent as a
  sentence).
- **noMissingUi**: the reply (and any `askUser` question) doesn't point at UI
  that doesn't exist. The list is `MISSING_UI` in `score.ts`; today it's the
  Cancel button the brief cards lost in the studio UX pass.
- **length**: at most 3 sentences (both prompts say one to three), or the
  case's own limit.

Plus its own:
- **route**: the tool names in call order match one of the case's allowed
  sequences (`[]` is "no tool").
- **args**: a case function over the calls (direction passed or not, the
  right brief ids once each, `headline` set when a new headline is quoted,
  note kind and a bare avoid term).
- **reply**: regexes the reply must or must not match.

An attempt passes when every check passes. The report gives pass rates per
session, the right-tool rate on spec §2.2 cases (bar ≥ 95%), the full pass
rate on refusal cases (bar 100%), and per case k/3 with the failures.

## Adding a case

Add an entry to `run-cases.ts` or `ad-cases.ts` with the `run(...)` /
`ad(...)` helper:

```ts
ad("edit.logo-smaller", "edit", "Local change: editAd, no text args.",
  [user("make the logo smaller")],
  { tools: [["editAd"]], args: edit() },
  { table: true });
```

- `id` is stable: reports are compared by it, so don't rename a case.
- Mark `table: true` for a spec §2.2 routing row and `refusal: true` when
  the agent must refuse or pass a refusal on.
- Cases with ids `run.stored.*` / `ad.stored.*` come from stored traffic
  (#202): the user messages in `chat_messages`, read once with the secret
  key (read-only), without "Write the briefs." duplicates or personal data,
  with angle names mapped to the fixture's briefs.
- For a tool's failure, give `outputs: { editAd: { ok: false, error: "…" } }`.
- For a later turn, build the history with `fixtures.ts` (`firstTurn()`,
  `toolAnswered(...)`, `askAnswered(...)`).
- Allow every trajectory a careful reader would accept, and no more. If a
  case fails, read the trajectory (`--verbose`) before blaming the prompt: a
  stub output that looks wrong to the model is a case bug.

## The `briefs` suite (#226)

Brief writing (K3) and the three brief rewrites (K4), local only (no
Braintrust: its score quota is used up).

```bash
pnpm eval briefs                                     # 29 cases × 3, Gemini 2.5 Pro judges, writes evals/out/
pnpm eval briefs --model briefs=anthropic/claude-haiku-5.5
pnpm eval briefs --only rewrite.revise --runs 1 --no-write --verbose
pnpm eval briefs --only holdout                      # also: tuned, write, rewrite, a group, an id prefix
pnpm eval briefs --no-judge                          # deterministic checks only, much cheaper (no summary row)
pnpm eval briefs-rejudge evals/out/<run>.jsonl...     # score saved runs with the current judges
pnpm eval briefs-pairwise evals/out/<old>.jsonl evals/out/<new>.jsonl
pnpm eval:label briefs --new --pair <old>.jsonl <new>.jsonl [--pair ...]  # build 15 blind pairs, open http://localhost:4377
pnpm eval briefs --calibrate                         # judge vs your labels, target ≥ 85 % agreement
```

A full run is 87 brief calls (plus repairs) and about 300 judge calls:
about $3 of brief calls on Astra and $2-3 of judges, 15-20 minutes at the
default concurrency of 6.

**Harness** (`briefs/harness.ts`). Calls `draftBriefs` / `draftRewrite`
(`src/lib/briefs/draft.ts`): the exact production prompt, schema, code
checks and one repair, with no database. The model under test answers
with no fallback (`noFallback`), so a schema failure counts against it and
is recorded as an errored attempt. Write cases pick angles with the same
`setAngles` as `writeBriefs`; rewrite cases pass what their caller passes
(run chat `revise`, ad chat `regenerate`, editor Rewrite `fresh`).

**Fixtures** (`briefs/fixtures.ts`, `fixture-data.json`). 17 products from
the five test stores (Loopy, Fishwife, Dieux, Allbirds, Fellow): brand
kits, the Loopy brand's two standing notes, `products.page_copy`, and
stored briefs for the rewrite cases. Read once on 2026-12-08 with
read-only selects; five products with no page copy use the public Shopify
`/products/<handle>.js` description, as the app does when the scrape
fails. Public store data only.

**Cases** (`briefs/cases.ts`): 18 write (plain, offer, thin copy, kits and
multi-packs, colorways, standing notes and avoid lists, direction, 4-5
briefs with preferred angles) and 11 rewrite (5 revise, 3 regenerate, 3
fresh), each with the product's other briefs as siblings. 7 are
`holdout: true`: reported apart and never used to tune the prompt.

**Deterministic checks** (`briefs/score.ts`, the eval's own rules, not
`findProblems`, so a lint change can't move its own goalposts):
`first_pass_clean` (the first answer, before the repair, passes every check
below), `final_valid` (count, allowed and preferred angles, length limits,
a CTA with words), `no_price_or_discount_in_copy`, `no_hype_words`,
`no_sample_line_copy`, `avoid_respected` (headline, CTA and scene),
`angles_distinct` and `scenes_distinct` (within a set; a rewrite against
its siblings), `angle_locked_on_revise` (a rewrite keeps its angle, or
takes the one its instruction asks for). An attempt passes when every
check but `first_pass_clean` passes; `copy lint` is the four copy checks.

**Judges** (`google/gemini-2.5-pro` at temperature 0: out of family, so no
bake-off candidate grades itself), prompted as a senior DTC ecommerce
creative director judging 9:16 product ads on the brand's own site
(`JUDGE_PERSONA`), structured output with the reason first:
`direction_adherence` (0 / 0.5 / 1; write cases with a direction and
rewrites with an instruction), `revise_locality` (0 / 0.5 / 1; revise and
regenerate: only the asked-for change), `product_grounding` (0 / 1; no
invented colorway, claim or misnamed kit component) and `creative_quality`
(mean of four yes/no checks: hook specificity, art-direction depth,
headline-scene synergy, visual variety in the set or against siblings).
Runs judged by Sonnet 5.5 before the switch sit in their own summary
table; `briefs-rejudge` scores a saved run again with the current judges.

**Pairwise** (`briefs/pairwise.ts`). For each case and attempt both runs
have, the judge compares the two outputs twice, in both orders. A win or
loss needs both orders to agree; anything else is a tie.

**Calibration** (`briefs/calibration.ts`, `label.ts`, `briefs/label.html`).
`pnpm eval:label briefs --new --pair <old> <new> [--pair ...]` picks 15
pairs of differing answers from the given run pairs (one per case before
any repeats, sides shuffled with a fixed seed) and serves a local page at
http://localhost:4377 that hides which run wrote which side. Each label
(A, B or Tie, plus a one-line reason) is saved to
`evals/briefs/calibration.json` at once; running it again without `--new`
resumes. `pnpm eval briefs --calibrate` runs the pairwise judge on the
labeled pairs in both orders and reports agreement (verdict = label, ties
counted; target ≥ 85 %), per-vote agreement and every disagreement with
both reasons, in `evals/out/<date>-briefs-calibration-<judge>.md`.

**Output.** `evals/out/<date>-briefs-<sha>[-<model>].md` (metrics overall,
tuned and hold-out, every check, the angle mix, per-case failures and
judge reasons, and each case's first answer), the `.jsonl` of every
attempt, and a row in `summary.md`'s Briefs table.
