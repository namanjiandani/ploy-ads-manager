// Pairwise compare of two saved `briefs` runs (#226): for each case and
// attempt number both runs have, the judge sees both outputs twice, once
// in each order. The new run wins a pair only when both orders pick it,
// loses only when both pick the old one; anything else is a tie. That
// cancels the judge's position bias instead of averaging it in.
import { readFileSync } from "node:fs";
import { generateText, Output } from "ai";
import { z } from "zod";
import { gatewayCost } from "@/lib/ai/text";
import type { BriefDraft } from "@/lib/briefs/prompt";
import { CASES, type BriefCase } from "./cases";
import { caseContext, JUDGE_MODEL, JUDGE_PERSONA, JUDGE_TEMPERATURE } from "./score";
import type { BriefAttempt } from "./suite";

export type PairResult = { case: string; holdout: boolean; attempt: number; outcome: "win" | "tie" | "loss"; votes: [string, string]; reasons: [string, string] };

export function loadRun(path: string): BriefAttempt[] {
  return readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as BriefAttempt);
}

export const fmt = (ds: BriefDraft[]) => ds.map((d) => `- angle: ${d.angle}\n  headline: ${d.headline}\n  cta: ${d.cta}\n  scene: ${d.scene}`).join("\n");

export function taskLine(c: BriefCase): string {
  if (c.kind === "write") return `TASK: write ${c.count ?? 3} ad briefs for this product, each with a different angle.`;
  const ask = c.mode === "fresh" ? "a new execution of the same angle (the editor's Rewrite button)" : `"${c.instruction}"`;
  return [
    `TASK: rewrite one brief (${c.mode}). Instruction: ${ask}`,
    "CURRENT BRIEF",
    fmt([{ ...c.current }]),
    "THE PRODUCT'S OTHER BRIEFS",
    fmt(c.siblings.map((s) => ({ ...s }))),
  ].join("\n");
}

/** One judgement of two answers in the order given ("1" is `first`). */
export async function vote(c: BriefCase, first: BriefDraft[], second: BriefDraft[]): Promise<{ pick: "1" | "2" | "tie"; reason: string; cost: number | null }> {
  const r = await generateText({
    model: JUDGE_MODEL,
    temperature: JUDGE_TEMPERATURE,
    maxRetries: 2,
    abortSignal: AbortSignal.timeout(120_000),
    system: `${JUDGE_PERSONA}\n\nYou compare two answers to the same ad-brief task.`,
    prompt: `${caseContext(c)}\n\n${taskLine(c)}\n\nANSWER 1\n${fmt(first)}\n\nANSWER 2\n${fmt(second)}\n\nWhich answer would make the better ads on this brand's site, all things considered: doing what the task and direction ask, staying true to the product facts, immediate clarity, brand-authentic copy with no fluff or clichés, art direction an image model can render (framing, light, setting, room for the text), headline and scene working as one idea, and variety? Pick "tie" only if they are truly equal.`,
    output: Output.object({ schema: z.object({ reason: z.string(), better: z.enum(["1", "2", "tie"]) }), name: "pairwise" }),
  });
  const o = r.output as { reason: string; better: "1" | "2" | "tie" };
  return { pick: o.better, reason: o.reason, cost: gatewayCost(r.providerMetadata) };
}

/** `oldRun` is A (the baseline), `newRun` is B. */
export async function pairwise(oldRun: BriefAttempt[], newRun: BriefAttempt[], opts: { concurrency: number; log: (l: string) => void }) {
  const caseOf = new Map(CASES.map((c) => [c.id, c]));
  const jobs: { c: BriefCase; attempt: number; a: BriefDraft[]; b: BriefDraft[] }[] = [];
  for (const b of newRun) {
    const a = oldRun.find((x) => x.case === b.case && x.attempt === b.attempt);
    const c = caseOf.get(b.case);
    if (!a?.output || !b.output || !c) continue;
    jobs.push({ c, attempt: b.attempt, a: a.output.drafts, b: b.output.drafts });
  }
  const results: PairResult[] = [];
  let cost = 0;
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      try {
        const [ab, ba] = await Promise.all([vote(j.c, j.a, j.b), vote(j.c, j.b, j.a)]);
        cost += (ab.cost ?? 0) + (ba.cost ?? 0);
        // In order AB, "2" is the new run; in order BA, "1" is.
        const v1 = ab.pick === "2" ? "new" : ab.pick === "1" ? "old" : "tie";
        const v2 = ba.pick === "1" ? "new" : ba.pick === "2" ? "old" : "tie";
        const outcome = v1 === "new" && v2 === "new" ? "win" : v1 === "old" && v2 === "old" ? "loss" : "tie";
        results.push({ case: j.c.id, holdout: !!j.c.holdout, attempt: j.attempt, outcome, votes: [v1, v2], reasons: [ab.reason, ba.reason] });
        opts.log(`${outcome.padEnd(4)} ${j.c.id} #${j.attempt} (${v1}, ${v2})`);
      } catch (error) {
        opts.log(`ERROR ${j.c.id} #${j.attempt}: ${String(error).slice(0, 200)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  results.sort((x, y) => x.case.localeCompare(y.case) || x.attempt - y.attempt);
  return { results, cost };
}

export function tally(rs: PairResult[]) {
  const n = (o: PairResult["outcome"]) => rs.filter((r) => r.outcome === o).length;
  const win = n("win");
  const tie = n("tie");
  const loss = n("loss");
  const decided = win + loss;
  return { win, tie, loss, total: rs.length, winRate: rs.length ? win / rs.length : 0, decidedWinRate: decided ? win / decided : 0 };
}

export function pairwiseReport(oldPath: string, newPath: string, results: PairResult[], cost: number): string {
  const t = (rs: PairResult[]) => {
    const x = tally(rs);
    return `${x.win} / ${x.tie} / ${x.loss} of ${x.total} (win rate ${Math.round(100 * x.winRate)}%, ${Math.round(100 * x.decidedWinRate)}% of decided pairs)`;
  };
  const lines = [
    `# Pairwise \`briefs\`: new \`${newPath.split("/").pop()}\` vs old \`${oldPath.split("/").pop()}\``,
    "",
    `Judge \`${JUDGE_MODEL}\` at temperature ${JUDGE_TEMPERATURE}, each pair judged twice with the order swapped; a win or loss needs both orders to agree. Judge cost $${cost.toFixed(2)}.`,
    "",
    "| Cases | Win / tie / loss (new vs old) |",
    "|---|---|",
    `| All | ${t(results)} |`,
    `| Tuned | ${t(results.filter((r) => !r.holdout))} |`,
    `| Hold-out | ${t(results.filter((r) => r.holdout))} |`,
    "",
    "| Case | Hold-out | Pairs | Reasons (first pair, both orders) |",
    "|---|---|---|---|",
  ];
  const ids = [...new Set(results.map((r) => r.case))];
  for (const id of ids) {
    const rs = results.filter((r) => r.case === id);
    lines.push(
      `| \`${id}\` | ${rs[0].holdout ? "yes" : ""} | ${rs.map((r) => r.outcome).join(", ")} | ${rs[0].reasons.map((x) => x.slice(0, 220)).join(" / ").replace(/\|/g, "\\|").replace(/\n/g, " ")} |`,
    );
  }
  return lines.join("\n") + "\n";
}
