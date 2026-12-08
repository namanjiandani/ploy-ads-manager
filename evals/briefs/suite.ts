// The `briefs` eval (#226): every case × N runs through the real brief
// code, scored by the deterministic checks and the judges, then metrics.
import { MODELS } from "@/lib/config";
import { ANGLES, type Angle } from "@/lib/briefs/rules";
import type { BriefDraft } from "@/lib/briefs/prompt";
import { percentile } from "../agents/suite";
import { CASES, type BriefCase } from "./cases";
import { promptId, runCase, type CaseOutput } from "./harness";
import { CHECKS, COPY_LINT, runJudges, scoreDeterministic, type Check, type JudgeName, type Judgement } from "./score";

export type BriefAttempt = {
  case: string;
  kind: BriefCase["kind"];
  group: string;
  holdout: boolean;
  attempt: number;
  model: string;
  prompt: string;
  /** Every deterministic check passed (judges aside). */
  pass: boolean;
  checks: Check[];
  judges: Judgement[];
  output?: Omit<CaseOutput, "prompt">;
  error?: string;
};

export type BriefOptions = { model?: string; runs: number; only?: string; concurrency: number; judges: boolean; verbose?: boolean; log: (line: string) => void };

export function selectCases(only?: string): BriefCase[] {
  const cases = CASES.filter(
    (c) => !only || c.id.startsWith(only) || c.group === only || c.kind === only || (only === "holdout" && c.holdout) || (only === "tuned" && !c.holdout),
  );
  if (!cases.length) throw new Error(`No case matches "${only}"`);
  return cases;
}

export async function runBriefs(opts: BriefOptions): Promise<{ attempts: BriefAttempt[]; prompt: string }> {
  const model = opts.model ?? MODELS.briefs;
  const cases = selectCases(opts.only);
  const prompt = promptId();
  const jobs = cases.flatMap((c) => Array.from({ length: opts.runs }, (_, i) => ({ c, attempt: i + 1 })));
  const attempts: BriefAttempt[] = [];
  let next = 0;

  const worker = async () => {
    while (next < jobs.length) {
      const { c, attempt } = jobs[next++];
      const base = { case: c.id, kind: c.kind, group: c.group, holdout: !!c.holdout, attempt, model, prompt };
      try {
        const out = await runCase(c, model);
        const checks = scoreDeterministic(c, out);
        const pass = checks.every((k) => k.ok || k.name === "first_pass_clean");
        const judges = opts.judges ? await runJudges(c, out.drafts) : [];
        // The prompt is the same on every attempt of a case: keep the .jsonl small.
        const output: Omit<CaseOutput, "prompt"> & { prompt?: string } = { ...out };
        delete output.prompt;
        attempts.push({ ...base, pass, checks, judges, output });
        const j = judges.map((x) => `${x.name.split("_")[0]} ${Number.isNaN(x.score) ? "ERR" : x.score.toFixed(2)}`).join(", ");
        opts.log(`${pass ? "pass" : "FAIL"} ${c.id} #${attempt} ${(out.ms / 1000).toFixed(1)}s${pass ? "" : `: ${checks.filter((k) => !k.ok && k.name !== "first_pass_clean").map((k) => `${k.name} (${k.why})`).join("; ")}`}${j ? ` [${j}]` : ""}`);
        if (opts.verbose) {
          for (const d of out.drafts) opts.log(`    ${d.angle} · "${d.headline}" · [${d.cta}] · ${d.scene}`);
          for (const x of judges.filter((x) => x.error || x.score < 1)) opts.log(`    ${x.name} ${x.score}: ${x.error ?? x.reason}`);
        }
      } catch (error) {
        // A schema failure or a dead call counts against the model under test.
        attempts.push({ ...base, pass: false, checks: CHECKS.map((name) => ({ name, ok: false, why: "errored" })), judges: [], error: String(error).slice(0, 500) });
        opts.log(`ERROR ${c.id} #${attempt}: ${String(error).slice(0, 200)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency }, worker));

  const order = new Map(jobs.map((j, i) => [`${j.c.id}#${j.attempt}`, i]));
  attempts.sort((a, b) => order.get(`${a.case}#${a.attempt}`)! - order.get(`${b.case}#${b.attempt}`)!);
  return { attempts, prompt };
}

// Rounded down, so 86/87 never reads as 100%.
export const pct = (n: number, d: number) => (d ? `${Math.floor((100 * n) / d)}%` : "n/a");

type Rate = { n: number; d: number };

export function briefMetrics(attempts: BriefAttempt[]) {
  const rate = (xs: BriefAttempt[], ok: (a: BriefAttempt) => boolean): Rate => ({ n: xs.filter(ok).length, d: xs.length });
  const has = (a: BriefAttempt, name: string) => a.checks.some((k) => k.name === name);
  const okCheck = (a: BriefAttempt, name: string) => a.checks.some((k) => k.name === name && k.ok);
  const checks = Object.fromEntries(
    CHECKS.map((name) => [name, rate(attempts.filter((a) => has(a, name)), (a) => okCheck(a, name))]),
  ) as Record<(typeof CHECKS)[number], Rate>;
  const judgeMean = (xs: BriefAttempt[], name: JudgeName) => {
    const s = xs.flatMap((a) => a.judges.filter((j) => j.name === name && !Number.isNaN(j.score)).map((j) => j.score));
    return { mean: s.length ? s.reduce((x, y) => x + y, 0) / s.length : null, n: s.length };
  };
  const judges = (xs: BriefAttempt[]) => ({
    direction_adherence: judgeMean(xs, "direction_adherence"),
    revise_locality: judgeMean(xs, "revise_locality"),
    product_grounding: judgeMean(xs, "product_grounding"),
    creative_quality: judgeMean(xs, "creative_quality"),
  });
  const split = (xs: BriefAttempt[]) => ({
    pass: rate(xs, (a) => a.pass),
    firstPassClean: rate(xs, (a) => okCheck(a, "first_pass_clean")),
    copyLint: rate(xs, (a) => COPY_LINT.every((n) => okCheck(a, n))),
    judges: judges(xs),
  });

  const drafts: BriefDraft[] = attempts.filter((a) => a.kind === "write").flatMap((a) => a.output?.drafts ?? []);
  const mix = Object.fromEntries(ANGLES.map((x) => [x, 0])) as Record<Angle, number>;
  for (const d of drafts) mix[d.angle]++;
  // The mix depends on which angles each case allows; this is the bias test:
  // how many of the sets that could use an angle did.
  const allowedIn = Object.fromEntries(ANGLES.map((x) => [x, 0])) as Record<Angle, number>;
  const usedIn = Object.fromEntries(ANGLES.map((x) => [x, 0])) as Record<Angle, number>;
  for (const a of attempts.filter((x) => x.kind === "write" && x.output)) {
    for (const g of a.output!.angles) allowedIn[g]++;
    for (const g of new Set(a.output!.drafts.map((d) => d.angle))) usedIn[g]++;
  }
  const ms = attempts.flatMap((a) => (a.output ? [a.output.ms] : [])).sort((x, y) => x - y);
  const input = attempts.reduce((s, a) => s + (a.output?.usage.inputTokens ?? 0), 0);
  const cached = attempts.reduce((s, a) => s + (a.output?.usage.cachedInputTokens ?? 0), 0);
  const tokens = attempts.reduce((s, a) => s + (a.output ? a.output.usage.inputTokens + a.output.usage.outputTokens : 0), 0);
  const costKnown = attempts.some((a) => a.output?.cost != null);
  const cost = attempts.reduce((s, a) => s + (a.output?.cost ?? 0), 0);
  const judgeCost = attempts.reduce((s, a) => s + a.judges.reduce((x, j) => x + (j.cost ?? 0), 0), 0);
  const repairs = attempts.filter((a) => a.output && a.output.calls.length > 1).length;
  const byCase = new Map<string, BriefAttempt[]>();
  for (const a of attempts) byCase.set(a.case, [...(byCase.get(a.case) ?? []), a]);
  return {
    all: split(attempts),
    tuned: split(attempts.filter((a) => !a.holdout)),
    holdout: split(attempts.filter((a) => a.holdout)),
    checks,
    mix,
    mixTotal: drafts.length,
    useWhereAllowed: ANGLES.filter((x) => allowedIn[x]).map((x) => `${x} ${usedIn[x]}/${allowedIn[x]}`).join(", "),
    p50ms: percentile(ms, 0.5),
    p90ms: percentile(ms, 0.9),
    cacheHitRate: input ? cached / input : 0,
    tokens,
    cost: costKnown ? cost : null,
    judgeCost,
    repairs,
    errors: attempts.filter((a) => a.error).length,
    byCase,
  };
}

export function mixText(mix: Record<Angle, number>, total: number) {
  return ANGLES.filter((a) => mix[a])
    .map((a) => `${a} ${Math.round((100 * mix[a]) / (total || 1))}%`)
    .join(", ");
}
