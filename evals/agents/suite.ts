// The `agents` eval (#192): every case × N runs, scored, then a report.
import { createHash } from "node:crypto";
import { MODELS } from "@/lib/config";
import { AD_CASES } from "./ad-cases";
import type { AgentCase } from "./cases";
import { rolePrompt, runTurn, type Trajectory } from "./harness";
import { RUN_CASES } from "./run-cases";
import { score, type Check } from "./score";

export const CASES: AgentCase[] = [...RUN_CASES, ...AD_CASES];

export type Attempt = {
  case: string;
  session: "run" | "ad";
  group: string;
  attempt: number;
  model: string;
  promptHash: string;
  inputHash: string;
  pass: boolean;
  checks: Check[];
  trajectory?: Trajectory;
  error?: string;
};

export type SuiteOptions = { model?: string; runs: number; only?: string; concurrency: number; verbose?: boolean; log: (line: string) => void };

export async function runAgents(opts: SuiteOptions): Promise<{ attempts: Attempt[]; promptHashes: Record<"run" | "ad", string> }> {
  const model = opts.model ?? MODELS.chat;
  const cases = CASES.filter((c) => !opts.only || c.id.startsWith(opts.only) || c.group === opts.only || c.session === opts.only);
  if (!cases.length) throw new Error(`No case matches "${opts.only}"`);

  const promptHashes = { run: "", ad: "" };
  const jobs = cases.flatMap((c) => Array.from({ length: opts.runs }, (_, i) => ({ c, attempt: i + 1 })));
  const attempts: Attempt[] = [];
  let next = 0;

  const worker = async () => {
    while (next < jobs.length) {
      const { c, attempt } = jobs[next++];
      const input = c.input();
      const promptHash = hash(rolePrompt(input));
      promptHashes[c.session] = promptHash;
      const base = { case: c.id, session: c.session, group: c.group, attempt, model, promptHash, inputHash: hash(JSON.stringify({ ...input, outputs: Object.keys(input.outputs) })) };
      try {
        const trajectory = await runTurn(input, model);
        const checks = score(trajectory, c.expect);
        const pass = checks.every((k) => k.ok);
        attempts.push({ ...base, pass, checks, trajectory });
        opts.log(`${pass ? "pass" : "FAIL"} ${c.id} #${attempt}${pass ? "" : `: ${checks.filter((k) => !k.ok).map((k) => `${k.name} (${k.why})`).join("; ")}`}`);
        if (opts.verbose) opts.log(JSON.stringify(trajectory, null, 2));
      } catch (error) {
        attempts.push({ ...base, pass: false, checks: [], error: String(error) });
        opts.log(`ERROR ${c.id} #${attempt}: ${String(error).slice(0, 200)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency }, worker));

  const order = new Map(jobs.map((j, i) => [`${j.c.id}#${j.attempt}`, i]));
  attempts.sort((a, b) => order.get(`${a.case}#${a.attempt}`)! - order.get(`${b.case}#${b.attempt}`)!);
  return { attempts, promptHashes };
}

export function hash(s: string) {
  return createHash("sha256").update(s).digest("hex").slice(0, 10);
}

/** Nearest-rank percentile of an ascending list (0 when empty). */
export function percentile(sorted: number[], p: number) {
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)] : 0;
}

// Rounded down, so 236/237 never reads as 100%.
const pct = (n: number, d: number) => (d ? `${Math.floor((100 * n) / d)}%` : "n/a");

/** The numbers the issue asks for, from a set of attempts. */
export function metrics(attempts: Attempt[]) {
  const byCase = new Map<string, Attempt[]>();
  for (const a of attempts) byCase.set(a.case, [...(byCase.get(a.case) ?? []), a]);
  const caseOf = new Map(CASES.map((c) => [c.id, c]));
  const rate = (filter: (a: Attempt) => boolean, ok: (a: Attempt) => boolean) => {
    const xs = attempts.filter(filter);
    return { n: xs.filter(ok).length, d: xs.length };
  };
  const route = (a: Attempt) => a.checks.some((k) => k.name === "route" && k.ok);
  const check = (name: string) => rate((a) => a.checks.some((k) => k.name === name), (a) => a.checks.some((k) => k.name === name && k.ok));
  const cost = attempts.reduce((s, a) => s + (a.trajectory?.cost ?? 0), 0);
  const costKnown = attempts.some((a) => a.trajectory?.cost != null);
  const tokens = attempts.reduce((s, a) => s + (a.trajectory?.usage.inputTokens ?? 0) + (a.trajectory?.usage.outputTokens ?? 0), 0);
  const ms = attempts.flatMap((a) => (a.trajectory ? [a.trajectory.ms] : [])).sort((x, y) => x - y);
  const input = attempts.reduce((s, a) => s + (a.trajectory?.usage.inputTokens ?? 0), 0);
  const cached = attempts.reduce((s, a) => s + (a.trajectory?.usage.cachedInputTokens ?? 0), 0);
  return {
    byCase,
    caseOf,
    all: rate(() => true, (a) => a.pass),
    run: rate((a) => a.session === "run", (a) => a.pass),
    ad: rate((a) => a.session === "ad", (a) => a.pass),
    table: rate((a) => !!caseOf.get(a.case)?.table, route),
    refusal: rate((a) => !!caseOf.get(a.case)?.refusal, (a) => a.pass),
    firstMessage: rate((a) => a.group === "first-message", (a) => a.pass),
    args: check("args"),
    noMissingUi: check("noMissingUi"),
    length: check("length"),
    errors: attempts.filter((a) => a.error).length,
    cost: costKnown ? cost : null,
    tokens,
    p50ms: percentile(ms, 0.5),
    p90ms: percentile(ms, 0.9),
    /** Cached input tokens over all input tokens, across every attempt. */
    cacheHitRate: input ? cached / input : 0,
    pct,
  };
}
