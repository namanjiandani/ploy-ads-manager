// Eval runner (#84, #192): `pnpm eval <name> [options]`.
//   --model <id> | --model chat=<id>   model for the chat role (default EVAL_MODEL, then MODELS.chat)
//   --runs <n>                         attempts per case (default 3)
//   --only <prefix|group|session>      a subset, e.g. run.first, edit, ad
//   --concurrency <n>                  parallel calls (default 6)
//   --no-write                         print only; don't write evals/out/
//   --verbose                          print each trajectory
// Writes evals/out/<date>-<name>-<sha>.jsonl (one line per attempt) and
// .md (the report), and appends one row to evals/out/summary.md.
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { metrics, runAgents, type Attempt } from "./agents/suite";
import { gitSha } from "./lib/git";

const SUITES = ["agents"] as const;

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
  const summary = join(dir, "summary.md");
  if (!existsSync(summary)) {
    writeFileSync(
      summary,
      "# Eval summary\n\nOne row per `pnpm eval` run (newest last). Pass rates are per attempt; `route` is the right-tool rate on spec §2.2 cases; `refusals` the full pass rate on refusal cases; `no missing UI` the share of replies that don't point at UI that doesn't exist; `turn p50 / p90` the latency of one session turn; `cache hit` cached input tokens over all input tokens.\n\n| Date | Commit | Model | Prompt hashes | Cases × runs | Pass | Run session | Ad session | §2.2 route | Refusals | No missing UI | Cost | Time | Turn p50 / p90 | Cache hit |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n",
    );
  }
  appendFileSync(summary, `| ${row.join(" | ")} |\n`);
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

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
