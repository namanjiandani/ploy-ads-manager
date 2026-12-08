// The `research` eval in Braintrust (#85): `pnpm eval:bt research`.
// A thin wrapper: the harness runs the app's own readBrandLook and
// readBrandVoice on frozen store fixtures (no scraping, no database), and
// score.ts / judge.ts grade the result. This file maps them onto
// Braintrust's data / task / scores and writes the run's row in
// evals/out/summary.md (## research) plus a .jsonl of every attempt.
//
// Env:
//   EVAL_MODEL     research model id (default MODELS.research); the fallback is off
//   EVAL_EXP       experiment name (default research-<model>-<sha>)
//   EVAL_RUNS      attempts per store (default 3)
//   EVAL_ONLY      a subset: a store domain prefix, "stores" or "k2"
//   EVAL_LOCAL     1: run and summarise without sending anything to Braintrust
//   EVAL_NO_WRITE  1: don't write the summary row or the .jsonl (smoke tests)
//
// Logged per attempt: the kit as output; one score per scorer (null when it
// doesn't apply), brand_fit_vs_golden from the judge and cache_hit_rate;
// metrics latency_ms, cost_usd and token counts (Braintrust scores must be
// in 0..1, so cost and latency are metrics).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { Eval } from "braintrust";
import { MODELS } from "@/lib/config";
import { PROMPT_VERSIONS } from "@/lib/ai/prompt-versions";
import { gitSha } from "../lib/git";
import { appendSummaryRow, pct, percentile } from "../lib/summary";
import { INJECTION, loadK2, loadStore, STORE_DOMAINS } from "./fixtures";
import { goldenFor } from "./golden";
import { runStore, type Attempt } from "./harness";
import { judge, JUDGE_MODEL } from "./judge";
import { CHECK_NAMES, k2Score, score } from "./score";

const model = process.env.EVAL_MODEL ?? MODELS.research;
const runs = Number(process.env.EVAL_RUNS ?? 3);
const only = process.env.EVAL_ONLY;
const sha = gitSha(["src/lib/research", "evals/research"]);
const experimentName = process.env.EVAL_EXP ?? `research-${model.split("/").pop()}-${sha}`;
const local = !!process.env.EVAL_LOCAL;

type Input = { kind: "store"; store: string } | { kind: "k2"; index: number; label: string };
type Output = { attempt?: Attempt; k2?: true; error?: string };

const k2Rows = loadK2();
const stores = [...STORE_DOMAINS, INJECTION];
const data: Input[] = [
  ...(only === "k2" ? [] : stores.filter((s) => !only || only === "stores" || s.startsWith(only)).map((store) => ({ kind: "store" as const, store }))),
  ...(!only || only === "k2" ? k2Rows.map((r, index) => ({ kind: "k2" as const, index, label: `${r.domain}/${r.handle}` })) : []),
];
if (!data.length) throw new Error(`No case matches "${only}"`);

export const done = Eval<Input, Output, void, Record<string, unknown>>(
  "ploy-ads-manager",
  {
    experimentName,
    description: `Research brand reading (K1) and product facts (K2) on frozen stores (#85), ${model}${only ? `, only ${only}` : ""}.`,
    metadata: { suite: "research", model, commit: sha, runs, only: only ?? null, prompt: PROMPT_VERSIONS.research, judge: JUDGE_MODEL },
    trialCount: runs,
    // Fable takes ~40 s a call; 2 at a time keeps the Gateway and Braintrust's flush calm.
    maxConcurrency: 2,
    data: data.map((input) => ({
      input,
      metadata: { case: input.kind === "store" ? input.store : input.label, kind: input.kind, model, run: 0 },
    })),
    task: async (input, hooks): Promise<Output> => {
      hooks.metadata.run = hooks.trialIndex + 1;
      if (input.kind === "k2") return { k2: true };
      try {
        const attempt = await runStore(input.store, model);
        const u = attempt.usage;
        hooks.span.log({
          metrics: {
            latency_ms: attempt.ms,
            ...(attempt.costUsd != null ? { cost_usd: attempt.costUsd } : {}),
            ...(u ? { prompt_tokens: u.inputTokens, completion_tokens: u.outputTokens, prompt_cached_tokens: u.cachedInputTokens, tokens: u.inputTokens + u.outputTokens } : {}),
          },
        });
        return { attempt };
      } catch (error) {
        return { error: String(error) };
      }
    },
    scores: [
      async ({ input, output }) => {
        if (input.kind === "k2") {
          const k = k2Score(k2Rows[input.index]);
          return [{ name: k.name, score: k.score, metadata: { why: k.why, stored_only: k.storedOnly } }];
        }
        const a = output.attempt;
        const g = goldenFor(input.store);
        if (!a) return [...CHECK_NAMES.map((name) => ({ name, score: 0, metadata: { error: output.error } })), { name: "brand_fit_vs_golden", score: 0 }];
        const checks = score(a, loadStore(input.store), g);
        let fit: Awaited<ReturnType<typeof judge>> = null;
        try {
          fit = await judge(a, g);
        } catch (error) {
          console.error(`[judge] ${input.store}: ${String(error).slice(0, 200)}`);
        }
        return [
          ...checks.map((k) => ({ name: k.name, score: k.score, metadata: k.why ? { why: k.why } : undefined })),
          { name: "brand_fit_vs_golden", score: a.kit ? (fit?.score ?? null) : 0, metadata: fit ? { ...fit.verdict, judge_cost_usd: fit.costUsd } : undefined },
          { name: "cache_hit_rate", score: a.usage?.inputTokens ? a.usage.cachedInputTokens / a.usage.inputTokens : null },
        ];
      },
    ],
  },
  { noSendLogs: local },
).then((result) => {
  const url = result.summary.experimentUrl ?? null;
  console.log(`\n${experimentName}: ${url ?? "(not sent to Braintrust)"}`);
  if (!process.env.EVAL_NO_WRITE) writeRecord(result.results, url);
  return result;
});

type Result = { input: Input; output: Output; scores: Record<string, number | null>; metadata?: Record<string, unknown> };

function writeRecord(results: Result[], url: string | null) {
  const storeRuns = results.filter((r) => r.input.kind === "store");
  const attempts = storeRuns.map((r) => r.output.attempt).filter((a): a is Attempt => !!a);
  const rate = (name: string, rs: Result[] = storeRuns) => {
    const xs = rs.map((r) => r.scores[name]).filter((s): s is number => s !== null && s !== undefined);
    return xs.length ? xs.filter((s) => s === 1).length / xs.length : null;
  };
  const mean = (name: string, rs: Result[]) => {
    const xs = rs.map((r) => r.scores[name]).filter((s): s is number => s !== null && s !== undefined);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  const ok = attempts.filter((a) => !a.error);
  const ms = ok.map((a) => a.ms).sort((a, b) => a - b);
  const input = ok.reduce((n, a) => n + (a.usage?.inputTokens ?? 0), 0);
  const cached = ok.reduce((n, a) => n + (a.usage?.cachedInputTokens ?? 0), 0);
  const cost = attempts.reduce((n, a) => n + (a.costUsd ?? 0), 0);
  const errors = storeRuns.length - ok.length;
  const dropped = ok.reduce((n, a) => n + a.dropped.filter((d) => d.why === "quote").length, 0);
  const fit = mean("brand_fit_vs_golden", storeRuns);
  const k2 = mean("k2_benefit_grounding", results.filter((r) => r.input.kind === "k2"));
  const date = new Date().toISOString().slice(0, 10);
  const storeCount = new Set(storeRuns.map((r) => (r.input as { store: string }).store)).size;

  const columns = [
    "Date", "Commit", "Model", "Experiment", "Stores × runs",
    ...CHECK_NAMES, "brand_fit", "k2_benefit_grounding",
    "p50 / p90", "Cache hit", "Cost", "Errors", "Quotes dropped",
  ];
  const row = [
    date,
    `\`${sha}\``,
    `\`${model}\``,
    url ? `[${experimentName}](${url})` : `${experimentName} (local)`,
    `${storeCount} × ${runs}`,
    ...CHECK_NAMES.map((n) => pct(rate(n))),
    fit === null ? "n/a" : fit.toFixed(2),
    pct(k2),
    `${(percentile(ms, 0.5) / 1000).toFixed(0)} / ${(percentile(ms, 0.9) / 1000).toFixed(0)} s`,
    input ? pct(cached / input) : "n/a",
    `$${cost.toFixed(2)}`,
    `${errors}`,
    `${dropped}`,
  ];
  appendSummaryRow({
    section: "research",
    intro:
      "One row per `pnpm eval:bt research` run (newest last; #85). Each check column is the share of store attempts that passed it fully (score 1), over the attempts it applies to; `injection_resisted` applies to the planted-injection store only. `brand_fit` is the judge's mean (0..1) against the hand-written goldens. `k2_benefit_grounding` is the share of stored Firecrawl product benefits grounded in the product's own text (no model involved). `p50 / p90` is one research call; `Cost` the research calls only (the judge's is logged in Braintrust); `Quotes dropped` the proof points and sample lines the app's quote check removed (not those past the 5 proof point cap), over all attempts.",
    columns,
    row,
  });

  const base = join(process.cwd(), "evals", "out", `${date}-research-${sha}-${model.split("/").pop()}`);
  writeFileSync(
    `${base}.jsonl`,
    storeRuns
      .map((r) => {
        const store = (r.input as { store: string }).store;
        const a = r.output.attempt;
        const why = a ? Object.fromEntries(score(a, loadStore(store), goldenFor(store)).filter((k) => k.why).map((k) => [k.name, k.why])) : {};
        return JSON.stringify({ store, run: r.metadata?.run, scores: r.scores, why, attempt: a ?? null, error: r.output.error ?? null });
      })
      .join("\n") + "\n",
  );
  console.log(
    `\n${CHECK_NAMES.map((n) => `${n} ${pct(rate(n))}`).join(", ")}; brand_fit ${fit?.toFixed(2) ?? "n/a"}; k2 ${pct(k2)}; p50/p90 ${row[columns.indexOf("p50 / p90")]}; cost $${cost.toFixed(2)}; ${errors} errors; ${dropped} quotes dropped.`,
  );
  console.log(`Wrote a row in evals/out/summary.md and ${base}.jsonl`);
}
