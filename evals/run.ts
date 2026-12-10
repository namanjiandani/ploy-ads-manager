// Eval runner (#84, #192): `pnpm eval <name> [options]`.
//   --model <id> | --model chat=<id>   model for the chat role (default EVAL_MODEL, then MODELS.chat)
//   --runs <n>                         attempts per case (default 3)
//   --only <prefix|group|session>      a subset, e.g. run.first, edit, ad
//   --concurrency <n>                  parallel calls (default 6)
//   --no-write                         print only; don't write evals/out/
//   --verbose                          print each trajectory
// Writes evals/out/<date>-<name>-<sha>.jsonl (one line per attempt) and
// .md (the report), and appends one row to evals/out/summary.md.
//
// `pnpm eval briefs` (#226) takes `--model briefs=<id>` and `--no-judge`;
// `pnpm eval briefs-pairwise <old.jsonl> <new.jsonl>` compares two saved runs;
// `pnpm eval briefs-rejudge <run.jsonl>...` scores saved runs with the current
// judges; `pnpm eval briefs --calibrate` checks the judge against the labels
// from `pnpm eval:label briefs`.
//
// `pnpm eval briefs-photo [--runs 2]` (#255): scenes vs the reference photo, evals/briefs/photo-fit.ts.
// `pnpm eval images`, `images-sheet` and `images-ocr` (#231): see evals/images/main.ts.
// `pnpm eval images-negatives` (#249): the OCR negative set, evals/images/negatives/build.ts.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { metrics, runAgents, type Attempt } from "./agents/suite";
import { agreement, AGREEMENT_TARGET, calibrate, calibrationReport, loadCalibration } from "./briefs/calibration";
import { CASES } from "./briefs/cases";
import { photoFitMain } from "./briefs/photo-fit";
import { loadRun, pairwise, pairwiseReport, tally } from "./briefs/pairwise";
import { briefReport, DETERMINISTIC_INTRO, DETERMINISTIC_SECTION, summaryRow, summarySection, SUMMARY_COLUMNS, SUMMARY_INTRO } from "./briefs/report";
import { JUDGE_MODEL, JUDGE_VERSION, runJudges } from "./briefs/score";
import { runBriefs, type BriefAttempt } from "./briefs/suite";
import { imagesMain, imagesOcrMain, imagesSheetMain } from "./images/main";
import { negativesMain } from "./images/negatives/build";
import { gitSha } from "./lib/git";
import { appendSummaryRow } from "./lib/summary";

const SUITES = ["agents", "briefs", "briefs-pairwise", "briefs-rejudge", "briefs-photo", "images", "images-sheet", "images-ocr", "images-negatives"] as const;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const name = process.argv[2];
  if (!SUITES.includes(name as (typeof SUITES)[number])) {
    console.error(`Usage: pnpm eval <${SUITES.join("|")}> [--model chat=<id>] [--runs 3] [--only <prefix>] [--concurrency 6] [--no-write]`);
    process.exit(1);
  }
  if (!process.env.AI_GATEWAY_API_KEY) {
    console.error("AI_GATEWAY_API_KEY is not set (put it in .env.local).");
    process.exit(1);
  }
  if (name === "briefs" && process.argv.includes("--calibrate")) return calibrateMain();
  if (name === "briefs") return briefsMain();
  if (name === "briefs-rejudge") return rejudgeMain();
  if (name === "briefs-pairwise") return pairwiseMain();
  if (name === "briefs-photo") return photoFitMain();
  if (name === "images") return imagesMain();
  if (name === "images-sheet") return imagesSheetMain();
  if (name === "images-ocr") return imagesOcrMain();
  if (name === "images-negatives") return negativesMain();
  const model = (arg("model") ?? process.env.EVAL_MODEL)?.replace(/^chat=/, "");
  const runs = Number(arg("runs") ?? 3);
  const only = arg("only");
  const write = !process.argv.includes("--no-write");

  const started = Date.now();
  const { attempts, promptHashes } = await runAgents({ model, runs, only, concurrency: Number(arg("concurrency") ?? 6), verbose: process.argv.includes("--verbose"), log: (l) => console.log(l) });
  const seconds = Math.round((Date.now() - started) / 1000);

  const sha = gitSha();
  const date = new Date().toISOString().slice(0, 10);
  const m = metrics(attempts);
  const usedModel = attempts[0]?.model ?? model ?? "?";
  const row = [
    date,
    `\`${sha}\``,
    `\`${usedModel}\``,
    `run \`${promptHashes.run || "-"}\` · ad \`${promptHashes.ad || "-"}\``,
    only ? `${only} × ${runs}` : `all ${m.byCase.size} × ${runs}`,
    `${m.pct(m.all.n, m.all.d)} (${m.all.n}/${m.all.d})`,
    m.pct(m.run.n, m.run.d),
    m.pct(m.ad.n, m.ad.d),
    m.pct(m.table.n, m.table.d),
    m.pct(m.refusal.n, m.refusal.d),
    m.pct(m.noMissingUi.n, m.noMissingUi.d),
    m.cost === null ? "n/a" : `$${m.cost.toFixed(3)}`,
    `${seconds}s`,
    `${(m.p50ms / 1000).toFixed(1)} / ${(m.p90ms / 1000).toFixed(1)} s`,
    `${Math.round(100 * m.cacheHitRate)}%`,
  ];

  console.log(`\n${m.all.n}/${m.all.d} attempts passed. Run ${m.pct(m.run.n, m.run.d)}, ad ${m.pct(m.ad.n, m.ad.d)}, §2.2 route ${m.pct(m.table.n, m.table.d)}, refusals ${m.pct(m.refusal.n, m.refusal.d)}. Turn p50/p90 ${row[13]}, cache hit ${row[14]}. Cost ${row[11]}, ${seconds}s.`);
  if (!write) return;

  const dir = join(process.cwd(), "evals", "out");
  mkdirSync(dir, { recursive: true });
  const base = join(dir, `${date}-${name}-${sha}${only ? `-${only.replace(/[^a-z0-9.-]/gi, "_")}` : ""}`);
  writeFileSync(`${base}.jsonl`, attempts.map((a) => JSON.stringify(a)).join("\n") + "\n");
  writeFileSync(`${base}.md`, report(name, attempts, row, promptHashes));
  appendSummaryRow({
    section: "agents",
    intro:
      "One row per `pnpm eval agents` run (newest last). Pass rates are per attempt; `route` is the right-tool rate on spec §2.2 cases; `refusals` the full pass rate on refusal cases; `no missing UI` the share of replies that don't point at UI that doesn't exist; `turn p50 / p90` the latency of one session turn; `cache hit` cached input tokens over all input tokens.",
    columns: ["Date", "Commit", "Model", "Prompt hashes", "Cases × runs", "Pass", "Run session", "Ad session", "§2.2 route", "Refusals", "No missing UI", "Cost", "Time", "Turn p50 / p90", "Cache hit"],
    row,
  });
  console.log(`Wrote ${base}.jsonl, ${base}.md and a row in evals/out/summary.md`);
}

function report(name: string, attempts: Attempt[], row: string[], promptHashes: Record<string, string>) {
  const m = metrics(attempts);
  const lines = [
    `# Eval \`${name}\`: ${row[0]}, commit ${row[1]}`,
    "",
    `Model ${row[2]}; prompts ${row[3]}; ${row[4]}. ${row[12]}, cost ${row[11]}, ${m.tokens.toLocaleString("en-US")} tokens, turn p50 ${(m.p50ms / 1000).toFixed(1)} s, p90 ${(m.p90ms / 1000).toFixed(1)} s, cache hit ${row[14]} of input tokens${m.errors ? `, ${m.errors} errored attempts` : ""}.`,
    "",
    "| Metric | Pass | Bar |",
    "|---|---|---|",
    `| All attempts | ${m.pct(m.all.n, m.all.d)} (${m.all.n}/${m.all.d}) | |`,
    `| Run session | ${m.pct(m.run.n, m.run.d)} (${m.run.n}/${m.run.d}) | |`,
    `| Ad session | ${m.pct(m.ad.n, m.ad.d)} (${m.ad.n}/${m.ad.d}) | |`,
    `| Right tool on spec §2.2 cases | ${m.pct(m.table.n, m.table.d)} (${m.table.n}/${m.table.d}) | ≥ 95% |`,
    `| Refusal cases, full pass | ${m.pct(m.refusal.n, m.refusal.d)} (${m.refusal.n}/${m.refusal.d}) | 100% |`,
    `| First message, full pass | ${m.pct(m.firstMessage.n, m.firstMessage.d)} (${m.firstMessage.n}/${m.firstMessage.d}) | 100% after #193 |`,
    `| Arguments right (where checked) | ${m.pct(m.args.n, m.args.d)} (${m.args.n}/${m.args.d}) | |`,
    `| No missing UI in the reply | ${m.pct(m.noMissingUi.n, m.noMissingUi.d)} (${m.noMissingUi.n}/${m.noMissingUi.d}) | 100% |`,
    `| Reply within its sentence limit | ${m.pct(m.length.n, m.length.d)} (${m.length.n}/${m.length.d}) | |`,
    "",
    "## Cases",
    "",
    "| Case | Group | Pass | Failures (first per attempt) |",
    "|---|---|---|---|",
  ];
  for (const [id, xs] of m.byCase) {
    const c = m.caseOf.get(id);
    const fails = xs
      .filter((a) => !a.pass)
      .map((a) => `#${a.attempt}: ${a.error ? `error ${a.error.slice(0, 80)}` : a.checks.filter((k) => !k.ok).map((k) => `${k.name}: ${k.why}`).join("; ")}`)
      .join("<br>");
    const flags = [c?.table && "§2.2", c?.refusal && c.group !== "refusal" && "refusal"].filter(Boolean).join(", ");
    lines.push(`| \`${id}\` | ${c?.group ?? ""}${flags ? ` (${flags})` : ""} | ${xs.filter((a) => a.pass).length}/${xs.length} | ${fails.replace(/\|/g, "\\|") || ""} |`);
  }
  lines.push("", `Prompt hashes: run \`${promptHashes.run}\`, ad \`${promptHashes.ad}\` (sha256 of each ROLE prompt, first 10 hex).`, "");
  return lines.join("\n");
}

async function briefsMain() {
  const model = (arg("model") ?? process.env.EVAL_MODEL)?.replace(/^briefs=/, "");
  const runs = Number(arg("runs") ?? 3);
  const only = arg("only");
  const write = !process.argv.includes("--no-write");
  const started = Date.now();
  const { attempts, prompt } = await runBriefs({
    model,
    runs,
    only,
    concurrency: Number(arg("concurrency") ?? 6),
    judges: !process.argv.includes("--no-judge"),
    verbose: process.argv.includes("--verbose"),
    log: (l) => console.log(l),
  });
  const seconds = Math.round((Date.now() - started) / 1000);
  const sha = gitSha(["src/lib/briefs", "src/lib/ai"]);
  const date = new Date().toISOString().slice(0, 10);
  const usedModel = attempts[0]?.model ?? model ?? "?";
  const scope = only ? `${only} × ${runs}` : `all ${new Set(attempts.map((a) => a.case)).size} × ${runs}`;
  const row = summaryRow(attempts, { date, sha, model: usedModel, prompt, scope });
  console.log(
    `\nPass ${row[5]}, first pass ${row[6]}, copy lint ${row[8]}; direction ${row[12]}, locality ${row[13]}, grounding ${row[14]}, creative ${row[15]}; hold-out ${row[16]}. Mix: ${row[17]}. p50/p90 ${row[18]}, cache ${row[19]}, cost ${row[20]} + judges ${row[21]}, ${seconds}s.`,
  );
  if (!write) return;
  const dir = join(process.cwd(), "evals", "out");
  mkdirSync(dir, { recursive: true });
  const suffix = [model ? usedModel.split("/").pop() : null, only ? only.replace(/[^a-z0-9.-]/gi, "_") : null].filter(Boolean).join("-");
  const base = join(dir, `${date}-briefs-${sha}${suffix ? `-${suffix}` : ""}`);
  writeFileSync(`${base}.jsonl`, attempts.map((a) => JSON.stringify(a)).join("\n") + "\n");
  writeFileSync(`${base}.md`, briefReport(attempts, row, seconds));
  // A run without judges goes in its own table (deterministic checks only); `briefs-rejudge` can score it later.
  const noJudge = process.argv.includes("--no-judge");
  appendSummaryRow({ section: noJudge ? DETERMINISTIC_SECTION : summarySection(), intro: noJudge ? DETERMINISTIC_INTRO : SUMMARY_INTRO, columns: SUMMARY_COLUMNS, row });
  console.log(`Wrote ${base}.jsonl, ${base}.md and a row in evals/out/summary.md`);
}

/** Scores saved runs again with the current judges (#226): no brief calls, so runs from before a judge change stay comparable. */
async function rejudgeMain() {
  const paths = process.argv.slice(3).filter((a) => a.endsWith(".jsonl"));
  if (!paths.length) {
    console.error("Usage: pnpm eval briefs-rejudge <run.jsonl>... [--concurrency 6] [--no-write]");
    process.exit(1);
  }
  const caseOf = new Map(CASES.map((c) => [c.id, c]));
  for (const path of paths) {
    const started = Date.now();
    const attempts = loadRun(path);
    let next = 0;
    const worker = async () => {
      while (next < attempts.length) {
        const a: BriefAttempt = attempts[next++];
        const c = caseOf.get(a.case);
        if (!c || !a.output) continue;
        a.judges = await runJudges(c, a.output.drafts);
        console.log(`${a.case} #${a.attempt} [${a.judges.map((x) => `${x.name.split("_")[0]} ${Number.isNaN(x.score) ? "ERR" : x.score.toFixed(2)}`).join(", ")}]`);
      }
    };
    await Promise.all(Array.from({ length: Number(arg("concurrency") ?? 6) }, worker));
    const seconds = Math.round((Date.now() - started) / 1000);
    const file = path.split("/").pop()!.replace(/\.jsonl$/, "");
    const m = file.match(/^(\d{4}-\d{2}-\d{2})-briefs-([0-9a-f]{7})/);
    const runs = Math.max(...attempts.map((a) => a.attempt));
    const scope = `all ${new Set(attempts.map((a) => a.case)).size} × ${runs} (rejudge)`;
    const row = summaryRow(attempts, { date: m?.[1] ?? "?", sha: m?.[2] ?? "?", model: attempts[0]?.model ?? "?", prompt: attempts[0]?.prompt ?? "?", scope });
    console.log(`\n${file}: direction ${row[12]}, locality ${row[13]}, grounding ${row[14]}, creative ${row[15]}; hold-out ${row[16]}. Judge cost ${row[21]}, ${seconds}s.`);
    if (process.argv.includes("--no-write")) continue;
    const base = join(process.cwd(), "evals", "out", `${file}-rejudge-${JUDGE_MODEL.split("/").pop()}-${JUDGE_VERSION}`);
    writeFileSync(`${base}.jsonl`, attempts.map((a) => JSON.stringify(a)).join("\n") + "\n");
    writeFileSync(`${base}.md`, briefReport(attempts, row, seconds));
    appendSummaryRow({ section: summarySection(), intro: SUMMARY_INTRO, columns: SUMMARY_COLUMNS, row });
    console.log(`Wrote ${base}.jsonl, ${base}.md and a row in evals/out/summary.md`);
  }
}

/** `pnpm eval briefs --calibrate`: the pairwise judge vs the person's labels in evals/briefs/calibration.json. */
async function calibrateMain() {
  const cal = loadCalibration();
  if (!cal?.pairs.some((p) => p.human)) {
    console.error("No labels yet: run pnpm eval:label briefs and label some pairs first.");
    process.exit(1);
  }
  const { results, cost, unlabeled } = await calibrate(cal, { concurrency: Number(arg("concurrency") ?? 6), log: (l) => console.log(l) });
  const a = agreement(results);
  const p = (x: number) => `${Math.round(100 * x)}%`;
  console.log(
    `\nJudge ${JUDGE_MODEL} agrees with you on ${p(a.strict)} of ${a.n} pairs (target ≥ ${p(AGREEMENT_TARGET)}: ${a.strict >= AGREEMENT_TARGET ? "met" : "NOT met"}); single votes ${p(a.perVote)}; both decided ${p(a.decided)} of ${a.decidedN}. Judge cost $${cost.toFixed(2)}.`,
  );
  for (const r of results.filter((x) => x.judge !== x.human)) {
    console.log(`\n${r.id} ${r.case}: you ${r.human} ("${r.humanReason}"), judge ${r.judge} (AB ${r.votes[0]}, BA ${r.votes[1]})\n  AB: ${r.judgeReasons[0].slice(0, 400)}\n  BA: ${r.judgeReasons[1].slice(0, 400)}`);
  }
  if (process.argv.includes("--no-write")) return;
  const out = join(process.cwd(), "evals", "out", `${new Date().toISOString().slice(0, 10)}-briefs-calibration-${JUDGE_MODEL.split("/").pop()}-${JUDGE_VERSION}.md`);
  writeFileSync(out, calibrationReport(results, cost, unlabeled));
  console.log(`\nWrote ${out}`);
}

async function pairwiseMain() {
  const [oldPath, newPath] = process.argv.slice(3).filter((a) => !a.startsWith("--"));
  if (!oldPath || !newPath) {
    console.error("Usage: pnpm eval briefs-pairwise <old.jsonl> <new.jsonl> [--no-write]");
    process.exit(1);
  }
  const { results, cost } = await pairwise(loadRun(oldPath), loadRun(newPath), { concurrency: Number(arg("concurrency") ?? 6), log: (l) => console.log(l) });
  const t = tally(results);
  console.log(`\nNew vs old: ${t.win} win / ${t.tie} tie / ${t.loss} loss of ${t.total}. Judge cost $${cost.toFixed(2)}.`);
  if (process.argv.includes("--no-write")) return;
  const name = (p: string) => p.split("/").pop()!.replace(/\.jsonl$/, "").replace(/^\d{4}-\d{2}-\d{2}-briefs-/, "");
  const out = join(process.cwd(), "evals", "out", `${new Date().toISOString().slice(0, 10)}-briefs-pairwise-${name(newPath)}-vs-${name(oldPath)}.md`);
  writeFileSync(out, pairwiseReport(oldPath, newPath, results, cost));
  console.log(`Wrote ${out}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
