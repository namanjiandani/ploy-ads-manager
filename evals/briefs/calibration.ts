// Judge calibration for the briefs eval (#226). A person labels blind pairs
// of saved answers (`pnpm eval:label briefs`, evals/briefs/label.html);
// `pnpm eval briefs --calibrate` then runs the pairwise judge on the same
// pairs and reports how often it agrees with the person. The pairs, their
// hidden sources and the labels live in evals/briefs/calibration.json.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BriefDraft } from "@/lib/briefs/prompt";
import { CASES, type BriefCase } from "./cases";
import { loadRun, vote } from "./pairwise";
import { caseContext, JUDGE_MODEL, JUDGE_TEMPERATURE, JUDGE_VERSION } from "./score";

export const CALIBRATION_PATH = join(process.cwd(), "evals", "briefs", "calibration.json");
/** Judge-vs-human agreement we want before trusting the judge. */
export const AGREEMENT_TARGET = 0.85;

export type Verdict = "A" | "B" | "tie";
export type CalPair = {
  id: string;
  case: string;
  /** Hidden from the labeler: which saved run each side came from. */
  sources: { A: string; B: string };
  attempts: { A: number; B: number };
  a: BriefDraft[];
  b: BriefDraft[];
  human?: { pick: Verdict; reason: string; at: string };
};
export type Calibration = { created: string; pairs: CalPair[] };

const caseOf = new Map(CASES.map((c) => [c.id, c]));
const strip = (ds: BriefDraft[]) => ds.map(({ angle, headline, cta, scene, show_price }) => ({ angle, headline, cta, scene, show_price }));
const same = (x: BriefDraft[], y: BriefDraft[]) => JSON.stringify(strip(x)) === JSON.stringify(strip(y));

/** A small seeded random source, so the same inputs give the same pairs and sides. */
function rng(seed: string) {
  let h = createHash("sha256").update(seed).digest().readUInt32LE(0);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `n` blind pairs from pairs of saved runs (`[old.jsonl, new.jsonl]`),
 * spread across the run pairs in turn and across cases (one per case
 * before any case repeats). Pairs whose answers are identical are skipped.
 * Each pair's side (A or B) is random.
 */
export function buildPairs(runPairs: [string, string][], n: number): CalPair[] {
  const rand = rng(runPairs.flat().join("|"));
  const shuffle = <T>(xs: T[]) => {
    const out = [...xs];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const pools = runPairs.map(([oldPath, newPath]) => {
    const oldRun = loadRun(oldPath);
    const cands = loadRun(newPath).flatMap((b) => {
      const a = oldRun.find((x) => x.case === b.case && x.attempt === b.attempt);
      if (!a?.output || !b.output || !caseOf.has(b.case) || same(a.output.drafts, b.output.drafts)) return [];
      return [{ case: b.case, old: { file: oldPath.split("/").pop()!, attempt: a.attempt, drafts: a.output.drafts }, new: { file: newPath.split("/").pop()!, attempt: b.attempt, drafts: b.output.drafts } }];
    });
    // One per case first (shuffled), then the rest.
    const byCase = new Map<string, typeof cands>();
    for (const c of shuffle(cands)) byCase.set(c.case, [...(byCase.get(c.case) ?? []), c]);
    const firsts = shuffle([...byCase.values()].map((xs) => xs[0]));
    const rest = shuffle([...byCase.values()].flatMap((xs) => xs.slice(1)));
    return [...firsts, ...rest];
  });
  const pairs: CalPair[] = [];
  const used = new Set<string>();
  for (let round = 0; pairs.length < n && pools.some((p) => p.length); round++) {
    for (const pool of pools) {
      if (pairs.length >= n) break;
      // Prefer a case not used yet across all run pairs.
      const i = Math.max(0, pool.findIndex((c) => !used.has(c.case)));
      const c = pool.splice(i, 1)[0];
      if (!c) continue;
      used.add(c.case);
      const flip = rand() < 0.5;
      const [A, B] = flip ? [c.new, c.old] : [c.old, c.new];
      pairs.push({
        id: `p${String(pairs.length + 1).padStart(2, "0")}`,
        case: c.case,
        sources: { A: A.file, B: B.file },
        attempts: { A: A.attempt, B: B.attempt },
        a: strip(A.drafts) as BriefDraft[],
        b: strip(B.drafts) as BriefDraft[],
      });
    }
  }
  return pairs;
}

export function loadCalibration(path = CALIBRATION_PATH): Calibration | null {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Calibration) : null;
}

export function saveCalibration(cal: Calibration, path = CALIBRATION_PATH) {
  writeFileSync(path, JSON.stringify(cal, null, 2) + "\n");
}

/** What the label page shows for one pair: no sources, no attempt numbers. */
export function blindView(p: CalPair) {
  const c = caseOf.get(p.case) as BriefCase;
  return { id: p.id, context: caseContext(c), task: blindTask(c), a: p.a, b: p.b, human: p.human ?? null };
}

function blindTask(c: BriefCase) {
  if (c.kind === "write") return { kind: "write" as const, text: `Write ${c.count ?? 3} ad briefs for this product, each with a different angle.`, current: null, siblings: [] };
  const ask = c.mode === "fresh" ? "(none: the editor's Rewrite button asks for a new execution of the same angle)" : `"${c.instruction}"`;
  return { kind: "rewrite" as const, text: `Rewrite one brief (${c.mode}). Marketer's instruction: ${ask}`, current: c.current, siblings: c.siblings };
}

export type CalResult = { id: string; case: string; human: Verdict; judge: Verdict; votes: [Verdict, Verdict]; humanReason: string; judgeReasons: [string, string] };

/**
 * Runs the pairwise judge on every labeled pair, in both orders. The judge's
 * verdict is A or B only when both orders agree (as in the pairwise compare),
 * otherwise a tie.
 */
export async function calibrate(cal: Calibration, opts: { concurrency: number; log: (l: string) => void }) {
  const labeled = cal.pairs.filter((p) => p.human);
  const results: CalResult[] = [];
  let cost = 0;
  let next = 0;
  const worker = async () => {
    while (next < labeled.length) {
      const p = labeled[next++];
      const c = caseOf.get(p.case);
      if (!c) continue;
      try {
        const [ab, ba] = await Promise.all([vote(c, p.a, p.b), vote(c, p.b, p.a)]);
        cost += (ab.cost ?? 0) + (ba.cost ?? 0);
        const v1: Verdict = ab.pick === "1" ? "A" : ab.pick === "2" ? "B" : "tie";
        const v2: Verdict = ba.pick === "1" ? "B" : ba.pick === "2" ? "A" : "tie";
        const judge: Verdict = v1 === v2 ? v1 : "tie";
        const r: CalResult = { id: p.id, case: p.case, human: p.human!.pick, judge, votes: [v1, v2], humanReason: p.human!.reason, judgeReasons: [ab.reason, ba.reason] };
        results.push(r);
        opts.log(`${r.judge === r.human ? "agree   " : "DISAGREE"} ${p.id} ${p.case}: human ${r.human}, judge ${r.judge} (${v1}, ${v2})`);
      } catch (error) {
        opts.log(`ERROR ${p.id} ${p.case}: ${String(error).slice(0, 200)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  results.sort((x, y) => x.id.localeCompare(y.id));
  return { results, cost, unlabeled: cal.pairs.length - labeled.length };
}

export function agreement(rs: CalResult[]) {
  const n = rs.length;
  const strict = rs.filter((r) => r.judge === r.human).length;
  // Each order on its own, against the person (2 votes per pair).
  const perVote = rs.reduce((s, r) => s + r.votes.filter((v) => v === r.human).length, 0);
  const decided = rs.filter((r) => r.human !== "tie" && r.judge !== "tie");
  return {
    n,
    strict: n ? strict / n : 0,
    perVote: n ? perVote / (2 * n) : 0,
    decided: decided.length ? decided.filter((r) => r.judge === r.human).length / decided.length : 0,
    decidedN: decided.length,
  };
}

export function calibrationReport(rs: CalResult[], cost: number, unlabeled: number): string {
  const a = agreement(rs);
  const p = (x: number) => `${Math.round(100 * x)}%`;
  const lines = [
    `# Briefs judge calibration: \`${JUDGE_MODEL}\` (${JUDGE_VERSION}) vs the person`,
    "",
    `Judge at temperature ${JUDGE_TEMPERATURE}, each pair judged in both orders; its verdict is A or B only when both orders agree, else a tie. ${rs.length} labeled pairs${unlabeled ? ` (${unlabeled} not labeled yet)` : ""}. Judge cost $${cost.toFixed(2)}.`,
    "",
    "| Measure | Agreement | Target |",
    "|---|---|---|",
    `| Verdict = label (ties count) | ${p(a.strict)} (${rs.filter((r) => r.judge === r.human).length}/${a.n}) | ≥ ${p(AGREEMENT_TARGET)} |`,
    `| Single votes = label | ${p(a.perVote)} | |`,
    `| Both decided (no tie either side) | ${p(a.decided)} (of ${a.decidedN}) | |`,
    "",
    "## Disagreements",
    "",
    "| Pair | Case | Person | Judge (AB, BA) | Person's reason | Judge's reasons |",
    "|---|---|---|---|---|---|",
  ];
  for (const r of rs.filter((x) => x.judge !== x.human)) {
    const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
    lines.push(`| ${r.id} | \`${r.case}\` | ${r.human} | ${r.judge} (${r.votes.join(", ")}) | ${esc(r.humanReason)} | ${esc(r.judgeReasons.map((x) => x.slice(0, 300)).join(" / "))} |`);
  }
  return lines.join("\n") + "\n";
}
