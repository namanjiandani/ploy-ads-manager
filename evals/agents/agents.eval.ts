// The `agents` eval in Braintrust (#218): `pnpm eval:bt agents`.
// A thin wrapper. Cases, the harness and the scoring are the ones
// `pnpm eval agents` runs (suite.ts, harness.ts, score.ts); this file only
// maps them onto Braintrust's data / task / scores, so a Braintrust
// experiment and a local report measure the same thing.
//
// Env:
//   EVAL_MODEL   chat model id, as `--model chat=<id>` (default MODELS.chat)
//   EVAL_EXP     experiment name (default agents-<model>-<sha>)
//   EVAL_RUNS    attempts per case (default 3, like `pnpm eval agents`)
//   EVAL_ONLY    a subset, as `--only` (case id prefix, group or session)
//   EVAL_LOCAL   set to 1 to run and summarise locally without sending anything (no key needed)
//
// Logged per attempt: the trajectory as output; scores pass_all, route,
// args, validArgs, noMissingUi, reply, length (null when the case doesn't
// run that check) and cache_hit_rate; metrics cost_usd, latency_ms and the
// token counts. Cost and latency are metrics, not scores: Braintrust scores
// must be in 0..1.
import { Eval } from "braintrust";
import { MODELS } from "@/lib/config";
import { gitSha } from "../lib/git";
import type { AgentCase } from "./cases";
import { rolePrompt, runTurn, type Trajectory } from "./harness";
import { CHECK_NAMES, score } from "./score";
import { CASES, hash } from "./suite";

const model = (process.env.EVAL_MODEL ?? MODELS.chat).replace(/^chat=/, "");
const runs = Number(process.env.EVAL_RUNS ?? 3);
const only = process.env.EVAL_ONLY;
const sha = gitSha();
const experimentName = process.env.EVAL_EXP ?? `agents-${model.split("/").pop()}-${sha}`;

const cases = CASES.filter((c) => !only || c.id.startsWith(only) || c.group === only || c.session === only);
if (!cases.length) throw new Error(`No case matches "${only}"`);
const byId = new Map<string, AgentCase>(cases.map((c) => [c.id, c]));
const promptHash = (c: AgentCase) => hash(rolePrompt(c.input()));

type Output = { trajectory?: Trajectory; error?: string };

// Not top-level await: tsx loads the evals as CommonJS (no "type": "module").
export const done = Eval("ploy-ads-manager", {
  experimentName,
  description: `Agent trajectory and routing eval (#192) on ${model}${only ? `, only ${only}` : ""}.`,
  metadata: { suite: "agents", model, commit: sha, runs, only: only ?? null },
  trialCount: runs,
  maxConcurrency: 6,
  data: cases.map((c) => ({
    input: { caseId: c.id, about: c.about, history: c.input().history },
    metadata: { caseId: c.id, session: c.session, group: c.group, table: !!c.table, refusal: !!c.refusal, run: 0, promptHash: promptHash(c), model },
  })),
  task: async (input, hooks): Promise<Output> => {
    hooks.metadata.run = hooks.trialIndex + 1;
    try {
      const trajectory = await runTurn(byId.get(input.caseId)!.input(), model);
      const u = trajectory.usage;
      hooks.span.log({
        metrics: {
          latency_ms: trajectory.ms,
          ...(trajectory.cost != null ? { cost_usd: trajectory.cost } : {}),
          prompt_tokens: u.inputTokens,
          completion_tokens: u.outputTokens,
          prompt_cached_tokens: u.cachedInputTokens,
          tokens: u.inputTokens + u.outputTokens,
        },
      });
      return { trajectory };
    } catch (error) {
      // As in suite.ts: an errored attempt fails, with no checks.
      return { error: String(error) };
    }
  },
  scores: [
    ({ input, output }) => {
      const t = output.trajectory;
      if (!t) return [{ name: "pass_all", score: 0, metadata: { error: output.error } }, ...CHECK_NAMES.map((name) => ({ name, score: null }))];
      const checks = score(t, byId.get(input.caseId)!.expect);
      const failed = checks.filter((k) => !k.ok).map((k) => `${k.name}: ${k.why}`);
      return [
        { name: "pass_all", score: checks.every((k) => k.ok) ? 1 : 0, metadata: failed.length ? { failed } : undefined },
        ...CHECK_NAMES.map((name) => {
          const k = checks.find((x) => x.name === name);
          return { name, score: k ? (k.ok ? 1 : 0) : null, metadata: k?.why ? { why: k.why } : undefined };
        }),
        { name: "cache_hit_rate", score: t.usage.inputTokens ? t.usage.cachedInputTokens / t.usage.inputTokens : null },
      ];
    },
  ],
}, { noSendLogs: !!process.env.EVAL_LOCAL }).then((result) => {
  console.log(`\n${experimentName}: ${result.summary.experimentUrl ?? "(not sent to Braintrust)"}`);
  return result;
});
