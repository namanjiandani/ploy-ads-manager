# S3: Text model bake-off (brand research, brief writing, chat)

Issue #17. Run on 2026-12-04 through the Vercel AI Gateway with AI SDK v7
(`ai@7.1.1`, `streamText`).
- Scripts and how to rerun: [spikes/text-model/](../../spikes/text-model/README.md)
- Every output side by side, with score inputs and a blind toggle:
  [spikes/text-model/review.html](../../spikes/text-model/review.html)
  (open the file locally; scores save in your browser and export as JSON)
- Raw results: `spikes/text-model/out/<task>/<model>/run-N.json`;
  automatic checks in `out/checks.json` and `out/summary.md`; manual claim
  review in `out/claims-review.json`

**This doc does not pick a winner.** It lays out tradeoffs and measured
evidence; the choice waits on the user's scores in `review.html`.

## TL;DR

- **All six models produced schema-valid structured output on every call
  (54 of 54 runs, 145 model calls).** Every failure during the run was a
  Gateway `429 rate_limit_exceeded`, not a model failure. Mechanical
  instruction slips are rare and model-specific (below).
- **Brand research: no model invented a factual claim.** Every proof point in
  all 18 kits traces to a source quote. All six lead the one-liner with the
  finger loop / drop prevention in 3 of 3 runs. The difference is the
  **holiday campaign**: the three flagships kept it out of the kit (Fable
  explicitly listed it under `avoid` in 3 of 3 runs), while Haiku (3/3),
  Hydrogen (3/3) and Luna (1/3) copied the "spread the holiday magic" line
  into the voice samples or audience.
- **Briefs**: every model respected the headline and CTA limits in all 160
  briefs (Haiku went over the 700-char scene limit 4 times). The
  measurable differences are in variety: Astra never reused the kit's sample
  line as a headline (0/27) and never used "Shop now" (0/27); Luna used "Shop
  now" on 25 of 27 CTAs; Fable is the most repeatable (11 unique headlines in
  27, many identical across runs). Whether the copy is good is for the scorer.
- **Chat loop: every model used both pause mechanisms correctly in every
  run** (asked via the no-`execute` tool and stopped; stopped for approval;
  resumed and revised with `reviseAd`, keeping $42.99). The one automatic
  "fail" (Astra run 2) was a legitimate clarifying question that the scripted
  client could not answer.
- **Speed and cost span two orders of magnitude for the same pass rate on
  chat**: Luna 0.7 s TTFT and ~$0.0002 per chat call; Fable 3.3 s and ~$0.043;
  Carbon 13 s TTFT. Measured spend for the whole spike: **$4.31**.

## Models

Ids from the live catalog (`GET https://ai-gateway.vercel.sh/v1/models`,
snapshot in `out/catalog-raw.json`). All are `type: language` with both
`tool-use` and `structured-output` tags. Every call used Gateway defaults:
no reasoning effort, no temperature, no provider options.

| Family | Tier | Model | $/M in / out | Why |
|---|---|---|---|---|
| Anthropic | flagship | `anthropic/claude-fable-5.2` | 8 / 40 | Newest and top Anthropic tier (above Opus 5.5) |
| Anthropic | fast | `anthropic/claude-haiku-5.5` | 0.10 / 0.50 | Current low-cost tier |
| OpenAI | flagship | `openai/gpt-6.2-astra` | 8 / 40 | Newest frontier model (Astra > Sol in the 6.2 line) |
| OpenAI | fast | `openai/gpt-6-luna` | 0.10 / 0.50 | Current efficient tier; no 6.1/6.2 Luna exists |
| Google | flagship | `google/gemini-4-carbon` | 4 / 20 | Highest-priced Gemini 4, aimed at multi-step agent work |
| Google | fast | `google/gemini-4-hydrogen` | 1.50 / 7.50 | Gemini 4's fast model. `gemini-3.8-flash` ($0.75/$3.75) is the cheaper previous-generation option, not tested |

Note that Google's "fast" pick costs 15× the other two fast tiers.

## Method

Same inputs and same prompts for every model; 3 runs per model per task.
Inputs are in `out/inputs/`.

1. **Brand research** (1 call): the raw S1 scrapes (Shopify `/meta.json`
   description; Firecrawl homepage metadata, `branding`, `json` and markdown;
   Leopard product page metadata, `product` and `json`; image URL lists left
   out), ~31 KB. Output: R3's inferred brand-kit fields as structured output.
   Each proof point and voice sample must carry an exact source quote, which
   is how R3's `provenance` field would be filled and how invented claims
   were checked. The prompt does not mention the holiday campaign.
2. **Briefs** (3 calls, one per product): a fixed hand-written brand kit
   (from S1's `spike2-products.json`, not from any model's task-1 output, so
   briefs are tested independently) + one product. Output: 3 briefs with
   `angle` (enum: offer, problem-solution, social-proof, lifestyle, gift,
   feature), `headline`, `cta`, `price_text`, `scene_description`. **Limits:
   headline ≤ 40 characters, CTA ≤ 4 words and ≤ 20 characters, scene ≤ 700
   characters.** They are in the prompt but deliberately not in the schema,
   so the check measures compliance instead of a validation error. The
   prompt fixes the 9:16 layout (headline band 15–35%, CTA band 68–80%) and
   asks for a scene with no text that keeps those bands calm, for S2's
   "generate scene, composite text in code" hybrid.
3. **Chat loop** (≈4 calls): AI SDK v7 `streamText` with three mock tools.
   `askUser` has no `execute`; `generateAd` is under
   `toolApproval: { generateAd: 'user-approval' }`; `reviseAd` executes.
   A scripted client plays `useChat`: it answers any `askUser` with "Matcha
   Green. You pick the angle." and approves every `generateAd`. Script:
   "Let's make our first ad. Just one product for now." → … → "Make it more
   playful, keep the price." Checks run on the trace (`task-chat.mjs`).

Timing: models ran in parallel, each model's calls in sequence. TTFT is
time to the first text or tool-call token (reasoning excluded). Cost is the
cost the Gateway reported per call (`providerMetadata.gateway.cost`).

## Results

Full table: `spikes/text-model/out/summary.md`. Times are per run.

### 1. Brand research

| Model | Valid | One-liner leads with loop/drops | Holiday content in kit | Invented claims | One-liner similarity across runs | s / run (TTFT) | $ / run (first run) |
|---|---|---|---|---|---|---|---|
| claude-fable-5.2 | 3/3 | 3/3 | 0/3, and listed under `avoid` 3/3 | 0 | 0.92 | 50.0 (36.2) | 0.283 (0.266) |
| claude-haiku-5.5 | 3/3 | 3/3 | **3/3** | 0 | 0.53 | 12.6 (9.9) | 0.003 |
| gpt-6.2-astra | 3/3 | 3/3 | 0/3 (in `avoid` 1/3) | 0 | 0.83 | 9.8 (2.6) | 0.061 (0.125) |
| gpt-6-luna | 3/3 | 3/3 | 1/3 | 0 | 0.67 | 5.6 (3.0) | 0.001 (0.002) |
| gemini-4-carbon | 3/3 | 3/3 | 0/3 | 0 | 0.49 | 17.1 (5.8) | 0.055 (0.070) |
| gemini-4-hydrogen | 3/3 | 3/3 | **3/3** | 0 | 0.74 | 29.3 (26.0) | 0.050 (0.058) |

Similarity = mean pairwise word overlap (Jaccard) between the three runs'
one-liners; higher means more repeatable.

- **Core value prop**: every kit leads with the finger loop and drop
  prevention, a clear improvement over Firecrawl's own `json` extraction in
  S1 ("…supporting meaningful causes"). Giving the models the merchant's
  `/meta.json` description seems to be what fixes it; all of them cite it.
- **Holiday skew** shows up in voice and audience, not the one-liner. Haiku
  run 2 is the worst case: a "give back during holiday promotions" audience
  segment and "holiday-themed scenes" in imagery style. Fable is the only
  model that flagged the campaign as time-bound in every run ("Toys for Tots
  donation messaging outside the December 1-16 campaign window").
- **Invented claims**: none (manual pass, `out/claims-review.json`). The
  only soft spots are audience generalizations: "loyal repeat buyers"
  (Fable 3/3, Hydrogen 3/3) rests on one quoted review ("I will always be
  loyal to Loopy!!"). No model used "8 Foot Drop Tested" (it appears only in
  Firecrawl's extraction), and none used the stale "60,000+" review count.
  Fable, Haiku, Carbon and Hydrogen put one or both into `avoid` unprompted.
- **Source quotes were exact in 100% of proof points and voice samples**
  (automatic check after normalizing ®/™, quotes and markdown).

### 2. Briefs

| Model | Valid | 3 distinct angles | Over limit (headline / CTA / scene) | Price issues | Headline = kit sample line | CTA "Shop now" | Unique headlines / 27 | s per product (TTFT) | $ / run (3 products) |
|---|---|---|---|---|---|---|---|---|---|
| claude-fable-5.2 | 3/3 | 9/9 | 0 / 0 / 0 | 0 | 8 | 1 | 11 | 39.3 (27.6) | 0.392 |
| claude-haiku-5.5 | 3/3 | 9/9 | 0 / 0 / **4** | 0 | 9 | 15 | 16 | 10.7 (5.3) | 0.003 |
| gpt-6.2-astra | 3/3 | 9/9 | 0 / 0 / 0 | 0 | **0** | **0** | **20** | 12.0 (2.2) | 0.087 |
| gpt-6-luna | 3/3 | 9/9 | 0 / 0 / 0 | 0 | 9 | **25** | 14 | 4.8 (2.4) | 0.002 |
| gemini-4-carbon | 3/3 | 9/9 | 0 / 0 / 0 | **5 malformed** | 8 | 5 | 17 | 24.7 (18.2) | 0.097 |
| gemini-4-hydrogen | 3/3 | **8/9** | 0 / 0 / 0 | 0 | 9 | 5 | 11 | 20.5 (16.8) | 0.079 |

- **Limits**: all 160 briefs' headlines and CTAs were within limits. Haiku's 4
  scenes over 700 characters ran 702–788.
- **Instruction slips**: Hydrogen run 3 returned **one** Leopard brief instead
  of three. The output was still schema-valid, because "exactly 3" lived only
  in the field description; a `min(3).max(3)` on the array would turn this
  into a validation error. Carbon appended extras to `price_text` on Leopard
  in every run (`[Save $12]`, `30-day trial`, and once a corrupted
  `$27.99 (was $39.99Data`), which would break text compositing.
- **Angle choice is very repeatable**: most models pick the same three angles
  for a product in all three runs (Astra and Carbon identical across runs
  for every product; Hydrogen too, apart from its one-brief run). "problem-solution" appears in 100% of
  product sets for every model, and its headline is usually the kit's
  sample line "Tired of dropping your phone?" (8–9 of 27 for all but Astra).
- **No hype words** from the check list in any brief. Prices: every
  Leopard brief that shows a price shows both prices, as asked (Haiku left
  the price off some briefs, which the prompt allows); Carbon's extras are
  the only format problem.
- Copy quality, specificity and voice are for the scorer. For example, the
  three runs of Astra produced "Spot Leopard for $12 less", "For your
  butterfingers bestie" and "Phone slipping? Slip a finger in.", while Luna's
  are closer to the kit ("Comfy grip. Easier reach.", "Shop now").

### 3. Chat and agent loop

| Model | Asked via askUser and stopped | Right product | Stopped for approval, then executed | Feedback via `reviseAd` with right `ad_id` | Price kept | First ad showed price | Per-call total s, mean (max) | Per-call TTFT s, mean (max) | $ / conversation |
|---|---|---|---|---|---|---|---|---|---|
| claude-fable-5.2 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 5.5 (11.5) | 3.3 (5.8) | 0.173 |
| claude-haiku-5.5 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 1.9 (3.9) | 0.9 (1.5) | 0.002 |
| gpt-6.2-astra | 3/3 | 3/3 | 3/3 | 3/3 | **2/3** | **0/3** | 4.1 (8.3) | 1.8 (3.1) | 0.041 |
| gpt-6-luna | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 1.4 (2.5) | 0.7 (1.1) | 0.001 |
| gemini-4-carbon | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | **15.2 (41.3)** | **13.0 (34.4)** | 0.078 |
| gemini-4-hydrogen | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 3.8 (8.5) | 3.1 (6.7) | 0.029 |

- **Both pause mechanisms work with every model.** The no-`execute` tool ends
  the loop with `stoppedBy: 'tool-without-execute'`; `toolApproval` ends it
  with `stoppedBy: 'approval'`, and the approved tool runs at the start of
  the next call. No model asked in plain text instead of calling `askUser`,
  and none called `generateAd` before the product was chosen.
- **Astra's "failure" is ambiguity, not a tool error.** Astra never put a
  price on the first ad (`price_text: null`, 0/3). Told "keep the price", it
  added $42.99 in runs 1 and 3. In run 2 it asked through `askUser` whether
  to show $42.99 or leave it off, which is a correct use of the tool, but
  the scripted client answered "Matcha Green…", so the price stayed off.
  A real user would have answered the question.
- "More playful" revisions (all runs in `review.html`): e.g. Fable
  "Butterfingers? Get in the Loop™" (identical in all 3 runs), Astra "Sip,
  sip, hooray for the loop!", Carbon "Look ma, one hand! StoptheDrop®", Luna
  "Loop In. Head Out.", Haiku "Oops, Not Today, Phone! 🙌".
- Harness note: an approved tool's result arrives as a `tool-result` stream
  part of the *next* `streamText` call and is **not** in `steps[].toolResults`.
  Anything that persists tool results (the app's message store) should read
  them from the stream or `responseMessages`.

### 4. Reliability and run-to-run variance

- **Structured output validity: 100%** for every model and task (54/54
  runs; 18 brand calls, 54 brief calls). Instruction slips that the schema
  did not catch: Hydrogen 1 short brief set (1/27 product calls), Carbon 5
  malformed price strings (in 3 of 9 Leopard calls), Haiku 4 long scenes.
- **Gateway errors**: on the first full pass, 19 of the 24 runs 2–3 for the
  four pricier models (Fable, Astra, Carbon, Hydrogen) failed immediately with
  `429 rate_limit_exceeded: "No access to this model at this time."` after
  each had succeeded once or twice. Luna and Haiku were never limited.
  Rerunning with backoff (30 s, then doubling) completed everything; 3 runs
  needed one wait. Another session's spike (S2) was using the same Gateway
  account at the same time, so this may be an account-level limit rather
  than a per-model one. **The app will need retry-with-backoff and a
  fallback model regardless.** (Also seen: a brand-new Gateway account
  rejects all of these models until paid credit is added.)
- **Variance**: Fable is the most repeatable (one-liner similarity 0.92,
  identical revision headline in all chat runs, 11 unique headlines in 27).
  Carbon and Haiku vary most in one-liner wording (0.49, 0.53). Latency
  variance is small for everyone except Carbon in chat (per-call 5.6–41 s).

### 5. Latency and cost

Per job, measured means. "Cold" = run 1 (no cache).

| Model | Research s | Research $ cold | Brief s per product | Brief $ per product | Chat TTFT s per call | Chat $ per call |
|---|---|---|---|---|---|---|
| claude-fable-5.2 | 50.0 | 0.266 | 39.3 | 0.131 | 3.3 | 0.043 |
| claude-haiku-5.5 | 12.6 | 0.003 | 10.7 | 0.001 | 0.9 | 0.0005 |
| gpt-6.2-astra | 9.8 | 0.125 | 12.0 | 0.029 | 1.8 | 0.009 |
| gpt-6-luna | 5.6 | 0.002 | 4.8 | 0.0006 | 0.7 | 0.0002 |
| gemini-4-carbon | 17.1 | 0.070 | 24.7 | 0.032 | 13.0 | 0.020 |
| gemini-4-hydrogen | 29.3 | 0.058 | 20.5 | 0.026 | 3.1 | 0.007 |

Things the price list does not tell you:
- **Default reasoning differs hugely.** At default settings Astra and Carbon
  reported 0 reasoning tokens; Fable used ~2.6k on research, Hydrogen ~4.2k,
  Haiku ~2k, Luna ~0.3k. Fable's briefs averaged ~8.7k output tokens per
  run vs ~1.9k for Astra at the same per-token price, which is why Fable is
  4.5× Astra's cost on briefs. Carbon's long TTFT with 0 reported reasoning
  tokens suggests reasoning that is not reported in usage.
- **Tokenizers differ**: the same research input is 16.3k tokens on Anthropic,
  13.3k on Google and 10.1k on OpenAI.
- **Caching**: OpenAI and Google cached automatically (Astra's research cost
  fell from $0.125 to $0.028 on reruns; 59–67% of chat input tokens were
  cache reads for OpenAI). Anthropic models got no cache hits because Anthropic
  needs explicit cache control, which this harness did not set. That is an
  untested lever for Fable and Haiku cost in chat, where the system prompt
  repeats every call.

## One model for all three jobs, or a split?

Measured facts that bear on it, no recommendation:

- **Chat is the job where the fast tier gave up nothing measurable.** Luna and
  Haiku passed every automatic chat check in 3/3 runs, at 0.7–0.9 s TTFT and
  well under a tenth of a cent per call. The flagships passed the same checks
  at 1.8–13 s TTFT. Whether their playful rewrites are better is a scoring
  question.
- **Research is where the tiers differed on a check that matters**: all
  three flagships kept the holiday campaign out of the kit in 9/9 runs; the
  fast tiers let it in 7/9 (Haiku 3, Hydrogen 3, Luna 1). Research runs once
  per brand, so its cost and latency matter least (at most $0.28 and 50 s).
- **Briefs** split less by tier than by model: Astra had the most varied
  copy and no reuse of the kit's sample line; Luna and Haiku defaulted to
  "Shop now" and the sample line more; Fable was most repeatable and slowest
  (39 s per product).
- Illustrative cost for one brand onboarding (1 research + 3 products × 3
  briefs + 20 chat calls), from the per-job means above:

  | Setup | Research + briefs | 20 chat calls | Total |
  |---|---|---|---|
  | Fable for everything | 0.66 | 0.86 | ~1.52 |
  | Astra for everything | 0.21 | 0.19 | ~0.40 |
  | Carbon for everything | 0.17 | 0.39 | ~0.56 |
  | Fable research + briefs, Luna chat | 0.66 | 0.004 | ~0.66 |
  | Astra research + briefs, Luna chat | 0.21 | 0.004 | ~0.22 |
  | Luna for everything | 0.004 | 0.004 | ~0.01 |

  Cost differences are real but small in absolute terms for a demo. Latency
  is probably the more visible difference: a user waits ~40 s per product
  for Fable briefs vs ~5–12 s for Luna or Astra, and chat replies start in
  under 1 s on the fast tier vs 3 s (Fable) to 13 s (Carbon).
- A split means two models to prompt-tune and test, and the chat model must
  handle tool results and context produced by the other model. Everything
  here used one model per conversation, so that hand-off is untested.

## Caveats

- One brand (Loopy) and three products. The holiday skew is specific to
  this site at this moment.
- Default settings only. Raising reasoning effort on Astra/Carbon or turning
  it down on Fable/Hydrogen would change latency, cost and maybe quality.
  Not tested.
- Text-only research: imagery style was inferred from alt text, not images.
  All six models accept images, so a vision pass is possible later.
- The scripted chat client cannot answer unexpected questions (see Astra run
  2), and the script covers one happy path; denial of an approval was not
  tested.
- Rate limiting during the run means some flagship runs happened minutes
  after others; latency numbers are per call and were not affected by the
  waits.
- "Similarity" is word overlap, a rough proxy for consistency.

## Open questions for D1 (#10)

- Which model(s) per job, after the user's scores.
- Whether to tell the research prompt to set time-limited promotions aside,
  or keep relying on the model to notice (only Fable did reliably).
- Enforce counts and formats in schemas (`min/max` on arrays, a price
  regex) rather than in prompt text.
- Explicit prompt caching for Anthropic models if one is chosen for chat.
- Retry and fallback policy for Gateway 429s.
