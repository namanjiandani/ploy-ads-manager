# Model selection: which model does what, and why

What each AI job in the app runs on, the experiments behind each choice, and
what we decided not to do. Current as of 2026-12-09 (main `ff5cf1c`).
- Sources: `src/lib/config.ts` (`MODELS`), `docs/decisions.md` (entries of
  2026-12-05 to 2026-12-09), `evals/out/summary.md` (one row per eval
  run), `evals/out/*.md|jsonl` (per-case reports), the spikes S2
  ([image-gen.md](image-gen.md)) and S3 ([text-model.md](text-model.md)).
- Explainer: [Ploy Model Selection](https://claude.ai/artifact/Mi7MyF86KHHuTpRPiRQwCm) (Claude artifact, 2026-12-09); HTML copy: [ploy-model-selection.html](../explainers/ploy-model-selection.html)

## TL;DR

| Job | Primary | Fallback | Cost per call | p50 | Decided by |
|---|---|---|---|---|---|
| Brand research (once per brand) | Claude Fable 5.2 | GPT-6.2 Astra | about $0.23 | 41 s | Research eval, 4 models × 6 stores × 3 runs |
| Brief writing and rewrites | Claude Sonnet 5.5 | GPT-6.2 Astra | about $0.015 | 5.6 s | Owner's 15 blind pairs + code checks, 5 models |
| Ad image (generate, edit) | GPT Image 2.6 Sunburst | Gemini Nano Banana 2.1 (new images only) | $0.053 | 28 s | S2 spike (6 models) + image eval with pre-set rules |
| Text check (OCR + margins) | Claude Sonnet 5.5 | GPT-6 Luna | $0.0070 | 3.1 s | Two OCR bake-offs against Sonnet, then a 26-image negative set (#249), pre-set rules |
| Chat agents (run and ad sessions) | Claude Haiku 5.5 | GPT-6 Luna (Gateway fallback) | about $0.0002 a turn | 1.5 s | Agent eval, 4 models × 342 turns |
| Fast drafts | Flux 3.1 (configured, unused) | none | $0.021 | 5 s | S2: kept out of every flow |

## Why one model per job

Making one ad touches five AI jobs, run by four models (Sonnet does two).
From a pasted store URL to the first
three ads for one product:

| Step | Job | Model | Runs | Roughly costs |
|---|---|---|---|---|
| 1 | Read the store, write the brand kit | Fable 5.2 | once per brand | $0.23 |
| 2 | Write 3 ad briefs for a product | Sonnet 5.5 | per product, per rewrite | $0.015 |
| 3 | Draw each ad (product, headline, price, button) | Sunburst | per ad, per edit | $0.053 each |
| 4 | Read each image back: exact text, inside the margins | Sonnet 5.5 | after every image | $0.0070 each |
| 5 | Chat ("make it warmer", "rewrite the headline") | Haiku 5.5 | every message | $0.0002 a turn |

About $0.43 for those three ads (eval averages; retries add a little), half
of it research, which is paid once per brand.

The jobs want opposite things:
- **Research** runs once, and every later ad inherits its mistakes: a
  holiday promotion saved as brand voice shows up in every brief. It gets the
  most careful model, even at 41 s and 23 cents.
- **Chat** runs on every message: it must answer in about a second and call
  the right tool every time. Haiku scored 100%; Sonnet scored 93% at 17× the
  cost, because it can't be forced to call a specific tool.
- **Images and the text check** aren't the same kind of model at all: one
  draws pictures, one reads them.
- **Briefs** are taste: with the code checks tied, the owner's blind picks
  decided it.

One model for everything would overpay on every chat message or make worse
brand kits, and would still need separate image models.

**How it's built.** All models live in `MODELS` in `src/lib/config.ts`. Code
asks for a role ("this is research"), never a model name, so a swap is one
line and that role's eval says whether it is safe. Each role has a fallback
from another provider (`fallbackFor(role)` in `src/lib/ai/text.ts` for
one-shot text, Gateway model fallback for the streamed chat, a single
Nano Banana attempt for new images). An ad is always edited by the model that
drew it.

**The cost of the design:** four primary models, three fallbacks and three
providers' quirks to keep track of (Sonnet can't be forced to call a tool; OpenAI caches automatically
and Anthropic doesn't). That is why each role has its own eval: a quirk shows
up as a failed check before it reaches a user.

Three rules shaped every choice:
1. **Each job gets its own model.** The jobs differ by orders of magnitude in
   how often they run and how much a mistake costs. Research runs once per
   brand and feeds everything after it, so we pay for judgment. Chat runs on
   every message, so we pay for speed and tool discipline.
2. **Every fallback is from another provider.** A fallback exists for
   outages, 429s and timeouts; one from the same provider tends to fail at
   the same moment. Sonnet scored higher than Astra as a research fallback
   and still lost for this reason.
3. **The owner picks; evals inform.** No `MODELS` line changed without the
   owner's approval or a rule the owner wrote in advance (the image track
   ran overnight on three such rules).

## How we tested

Each AI job went through **Measure → Mature → Select**:
- **Measure.** An offline eval in `evals/<job>/` calls the real prompt,
  schema and guard code (no database writes, no live scraping: research
  uses stores frozen on 2026-12-08). Checks are written in code where the
  answer is exact: the right tool, the exact headline in the image, a quote
  that really is on the page. `pnpm eval <job>` writes a report and one row
  in `evals/out/summary.md`.
- **Mature.** Fix what the eval finds at its root (prompt, guard or code),
  bump the prompt version, re-run. Every bake-off below ran on the matured
  prompts, so models were compared on the prompts we ship.
- **Select.** Run 2–5 candidate models through the same eval with the
  fallback turned off, so a candidate's own failures count against it.

Model judges were tried and set aside where they didn't earn trust. The
brief judge (Gemini 2.5 Pro, out of family) agreed with the owner's blind
labels only 40% of the time (target 85%), so the brief choice rests on
the owner's labels and code checks, not on judge scores.

Braintrust was the plan for experiment tracking; its quota ran out on
2026-12-08, so every result is local, in `evals/out/`.

## 1. Brand research: Claude Fable 5.2, fallback GPT-6.2 Astra

**The job.** Read the store (Firecrawl branding and copy, Shopify catalog) and
write the brand kit: voice, audience, proof points with real quotes, colours,
logo, and the products worth making ads for. It runs once per brand, and every
brief and image is built on it.

**History.** S3 (2026-12-04) tested six models. All were factually clean, but
only the flagships kept the Loopy holiday campaign out of the kit, and Fable
did it in 3 of 3 runs; the fast tiers let it in 7 of 9 times. Fable was picked
then (decision 2026-12-05 "Text models, split by job").

**The bake-off** (#85, research@3, 6 stores × 3 runs, judge Gemini 2.5 Pro
against hand-written goldens):

| Model | All 9 code checks | brand_fit | p50 / p90 | Cost per call | Errors |
|---|---|---|---|---|---|
| Claude Fable 5.2 | 100% on every check | 0.91 | 41 / 47 s | $0.23 | 0 |
| Claude Sonnet 5.5 | set-aside 94%, rest 100% | 0.88 | 17 / 21 s | $0.05 | 0 |
| GPT-6.2 Astra | product picks 83%, rest 100% | 0.81 | 19 / 21 s | $0.066 | 0 |
| GPT-6 Luna | 83–94% on six checks | 0.75 | 18 / 23 s | $0.002 | 1 hang |

**Decision.** Fable stays (owner: "Keep 5.2"). It is the only model at 100% on
every check, with the best brand fit and no quote dropped. It is the slowest and
dearest, about 23 cents per brand, which is fine for a one-off call that every
later ad depends on.

**Fallback: Astra, not Luna.** The research fallback used to be the shared
Luna. In the bake-off Luna hung once in 18 calls, missed set-aside promotions
and length bounds, and scored 0.75. Astra is the best non-Anthropic model
(0.81, no errors, p90 21 s inside the 60 s fallback timeout). Sonnet scored
higher but is Anthropic, like Fable.

**Maturing that came first** (#223): a stricter quote check (3+ words, whole
words), fencing the scraped site as untrusted data, never taking Shopify's default link blue as a
brand colour, header logo first unless it looks seasonal. Before those fixes
Fable itself scored 50% on boilerplate quotes and 67% on palette.

## 2. Brief writing: Claude Sonnet 5.5, fallback GPT-6.2 Astra

**The job.** Write three ad briefs per product (headline, CTA, scene, angle) and
every rewrite the user asks for. It runs often and is where copy taste shows.

**History.** S3 picked Astra for briefs: the most varied copy, no reused sample
lines. That held until the owner judged real briefs blind.

**The bake-off** (#226, briefs@3, 29 cases × 3 runs, code checks: pass, copy
lint, distinct angles and scenes, angle lock):

| Model | Code checks | First pass | p50 / p90 | Suite cost | Owner's blind labels |
|---|---|---|---|---|---|
| Claude Sonnet 5.5 | 100% (87/87) | 88% | 5.6 / 15.5 s | $1.45 | beat Astra 3-0, 1 tie |
| GPT-6.2 Astra | 100% (87/87) | 91% | 10.8 / 17.9 s | $1.79 | beat Fable 3-1 |
| Claude Fable 5.2 | 6 timeouts in 87 | – | 36 s | about 5× | lost to Astra |
| Claude Haiku 5.5 | 93% (briefs@2) | – | – | – | beat Luna 2-1 |
| GPT-6 Luna | 82% (briefs@2) | – | – | – | lost to Haiku |

**Decision.** Sonnet (owner's call). With code checks tied at 100%, the
choice came down to taste: in 15 blind pairs the owner preferred Sonnet's
short, warm, concrete headlines. Sonnet is also twice as fast and about 20%
cheaper. Astra, slightly steadier on the first answer and from another
provider, became the dedicated briefs fallback (`MODELS.briefsFallback`).

**Maturing that came first:** briefs@2 and @3 took the owner's picks
into the prompt (two-beat headlines, plain proof points, no "X, meet Y"
clichés) and added a cliché lint. Sonnet went from 96% to 100% pass, 1
timeout to 0, p50 7.7 to 5.6 s.

## 3. Ad images: GPT Image 2.6 Sunburst, fallback Nano Banana 2.1

**The job.** Draw the 9:16 ad with the product, the headline, the price and
the button in the image; edit it on request ("make it warmer", "change the
headline").

**History: S2 (2026-12-05), six models.** Text was exact in 60/60 images, so the
model draws the text and code checks it after (decision "Text in the image is
drawn by the model, then checked in code"). Model by model:
- **Sunburst:** exact text and in the safe band 10/10, never the wrong
  product, $0.049 and about 26 s. Default.
- **Nano Banana:** never the wrong product, never faked empty space, and its
  edits kept the composition. Fallback for new images.
- **Flux 3.1:** 5 s and $0.021, but text outside the safe band 7/10 and 4
  jobs refused by its filter. Configured, never used.
- **Rejected:** gpt-image-2 ($0.169, 60 s), Gemini 3 Pro ($0.139, faked
  empty space 12/18), Seedream 5.5 (wrong product 13/13, watermark).

**The bake-off** (#231, image_generate@2, 8 cases: 4 website, 2 Instagram, 2
edits; owner's rules set in advance):

| Model | Pass | First pass | p50 / p90 | Per image |
|---|---|---|---|---|
| Sunburst | 8/8 | 8/8 | 28.3 / 35.4 s | $0.053 |
| Nano Banana | 8/8 | 7/8 (drew "hours." for "hours,") | 26.5 / 31.9 s | $0.059 |

**Decision.** Rule 1 (combined text + band pass, tie-break first pass): a
tie at 8/8, Sunburst wins on first pass. The owner confirmed: Sunburst
primary, Nano Banana kept as the fallback for redundancy.

**Cross-model edit stays off.** Nano Banana editing Sunburst's images (rule 2:
on only if 2/2 clean) did the headline swap cleanly but pushed the button to
97% of the height on the lighting edit, passing only on retry. 1/2 clean, so
an ad is always edited by the model that drew it.

**Since then** (#232, image_generate@3): website buttons were landing at
90–95% of the height, right on the 94% margin, so the band check flipped on
a pixel or two. Moving the price and button to 70–84% with "the button ends
above 86%" put them at 86.7–91.5%. Pass stays 8/8, first pass 8/8. The text
check now also reads the price exactly and flags extra text (#83): price
exact 4/4, retries 0/8.

## 4. Text check (OCR): Claude Sonnet 5.5, fallback GPT-6 Luna

**The job.** Read every generated image back: is the headline, CTA and price
exactly right, is there extra text, and is everything inside the margins?
A miss gets one retry, then a warning on the ad.

**History.** S2 ran this exact check on Sonnet (60/60 strict matches, usable
boxes), so it went in proven. Haiku was cheaper but untested.

**The bake-off** (#231, 20 rendered images, scored as agreement with
Sonnet; rule 3: switch only at ≥ 95% text and band agreement and faster or
cheaper):

| Model | Text agreement | Band agreement | p50 | Per check |
|---|---|---|---|---|
| Sonnet 5.5 | reference (self re-read: text 20/20, band 18/20) | | 3.1 s | $0.0070 |
| Haiku 5.5 | 20/20 | 16/20 | 4.0 s | $0.0006 |
| GPT-6 Luna | 19/19 (1 Gateway 500) | 13/19 | 5.1 s | $0.0005 |

**First decision (2026-12-08).** Sonnet stays (rule 3). Both cheaper
models read text perfectly but disagreed on the margins, and both were
slower. Every band disagreement was a website button at 94–97%, the issue
#232 then fixed. After the fix Haiku and Luna agreed 6/6 on website images,
so a cheaper OCR model may be worth a re-test. It is a 12× saving on a 0.7
cent call.

**Re-test (#245, 2026-12-09).** On 30 current images (image_generate@3 /
image_edit@4, 15 with a price) Haiku agreed with Sonnet on text 30/30, price
15/15, extra text 30/30, band and pass/fail 29/30, at p50 4.0 s and
$0.0006 per check. The one miss was a malformed Sonnet read that Sonnet's own
re-read also disagreed with: Haiku matched Sonnet exactly as often as Sonnet
matched itself (`evals/out/2026-12-09-images-ocr-c274b72-haiku-retest.md`).

**Decision (2026-12-09).** Rule 3 passes, and the owner switched the text
check to Haiku. Luna stays the fallback (another provider; it agreed as
Haiku did). That Sonnet misread (a button at 770% of the width) also showed
the band check counting impossible boxes as misses; such boxes are now
skipped, so they no longer redraw a good image. Caveat: the re-test had
almost no failing images, so watch the retry and warning rate in #82.

**Negative set (#249, 2026-12-09).** Both bake-offs only had good images,
so they measured agreement, not whether a reader catches a bad one. The
main risk with a vision model is that it quietly "auto-corrects" a
misspelling into the word it expects. The OCR prompt never sees the brief,
so only the model can make that mistake, and a test that only changes the
expected text can't find it. So we built 26 images with one known defect
each (`evals/images/negatives/`). 13 are Sunburst renders asked to draw the
text wrong (every one checked by eye; Sunburst drew each defect as asked).
13 are sharp edits of #245 images: text moved past a margin, a sticker
added, or a headline re-set in SVG with a subtle typo. All three readers
also re-read the 30 good #245 images for false alarms:

| Model | Recall (26) | Headline (9) | CTA / price / extra / margin | Auto-correct | False alarms (30 good) | p50 | Per check |
|---|---|---|---|---|---|---|---|
| Sonnet 5.5 | 26/26 | 9/9 | 3/3 · 3/3 · 5/5 · 6/6 | none | 1 (a re-read: 0) | 3.1 s | $0.0070 |
| Haiku 5.5 | 25/26 | 8/9 | 3/3 · 3/3 · 5/5 · 6/6 | "momings" read as "mornings" | 0 | 4.2 s | $0.0006 |
| GPT-6 Luna | 25/26 | 8/9 | 3/3 · 3/3 · 5/5 · 6/6 | "mornigs" read as "mornings" | 0 | 4.9 s | $0.0005 |

Both auto-corrects are repeatable (6/6 reads each at temperature 0), and
Sonnet caught both images 12/12. The rule set before the run was: keep
Haiku if its recall is at least Sonnet's minus 1 and it never auto-corrects
a headline or price. Recall passes; auto-correct doesn't. So the rule sends
the text check **back to Sonnet 5.5** (#249's second PR). The cost is
about 0.6 cents more per image check, next to a 5.3 cent image. Every
defect type was caught by at least one model, so no prompt change (`ocr@2`)
was needed. Luna, the fallback, made the same kind of mistake on a
different image; see Caveats. Report:
`evals/out/2026-12-09-images-ocr-374afca-negatives.md`.

## 5. Chat agents: Claude Haiku 5.5, fallback GPT-6 Luna

**The job.** The run session (writes briefs, starts generation) and the ad
session (edit or regenerate one ad) are agents with tools, on every user
message. They need a fast reply and must call the right tool with the right
arguments, and refuse well when the action isn't allowed.

**History.** S3: Haiku had a 0.9 s first token and passed every tool-use check.
Gemini Carbon took 13 s.

**The bake-off** (Track 1, matured prompts, 114 cases × 3 = 342 turns):

| Model | Pass | Right tool | Refusals | Turn p50 / p90 | Cost (342 turns) |
|---|---|---|---|---|---|
| Claude Haiku 5.5 | 100% | 100% | 100% | 1.5 / 2.1 s | $0.075 |
| GPT-6 Luna | 98.5% | 100% | 100% | 1.6 / 2.1 s | $0.044 |
| Claude Sonnet 5.5 | 93% | 96% | 97% | 1.9 / 3.2 s | $1.25 |
| Gemini 3.5 Flash-Lite | 81% | 96% | 73% | 1.6 / 1.9 s | $0.39 |

**Decision.** Haiku stays, Luna stays the fallback (owner). Haiku is the only
model at 100%. Sonnet, the "smarter" model, did worse: it doesn't support a
forced tool choice, which our status gate uses to make "write briefs" and
"generate" impossible to skip, and it costs 17×. Luna is as fast, the
cheapest and from another provider; its one repeat miss (dropping a brand
note when Generate is forced) is acceptable in a fallback turn. Flash-Lite
missed refusals and barely cached.

**Maturing that came first** (#193, #220): moving the workflow order out of
prompt prose into code (`prepareStep` gates), plus prompt fixes, took Haiku
from 92–95% (79 cases) to 100% (114 cases).
The first version of that gate hid tools by status and dropped refusals from
97% to 79%. Haiku called the hidden tools anyway and told users to "try again",
so hiding is now limited to what the turn has ruled out.

## What we chose not to do

- **No model choice in the UI.** The marketer judges ads, not models. A
  Draft / Final switch stays possible later; each role is one config line.
- **No prompt caching on research and briefs** (#234). In a realistic
  session 1 of 8 brief calls hit the cache and the session cost 3% more:
  Anthropic puts the schema before the instructions, and each product and
  rewrite has its own. The chat sessions do cache (about 83% of input
  tokens).
- **No cross-model edits** (1/2 clean, above).
- **No Flux drafts.** Fast and cheap, but its text misses are exactly what
  the text check exists to catch.

## Caveats and what to watch

- **Small samples.** Images ran 8 cases once; 100% there means "no misses
  seen", not a rate. Research ran 6 stores × 3; OCR 20 then 30 images once.
- **No trusted judge for copy.** Brief taste rests on 15 labels by one
  person. Track 5 (creative strategy) is where that gets more data.
- **The retry rate in production** may rise with the price check (#83);
  watch it in the telemetry report (#82).
- **Re-test candidates:** Sonnet as a cheaper research model if Fable's
  cost ever matters. (Haiku for OCR was re-tested and switched, #245, then
  failed the negative set on an auto-correct, #249.)
- **The OCR fallback auto-corrects too.** GPT-6 Luna read "mornigs" as
  "mornings" 6/6 (#249). It only reads when the primary fails, but a
  fallback that doesn't auto-correct is worth a look.
- **Negative set size.** 26 images, 9 headline typos; each cheaper model
  missed one. That is one image each, but the miss repeats on every read.
