// The `briefs` report and its summary row (#226).
import { CASES } from "./cases";
import { CHECKS, JUDGE_MODEL, JUDGE_VERSION } from "./score";
import { briefMetrics, mixText, pct, type BriefAttempt } from "./suite";

const BARS: Record<string, string> = {
  final_valid: "100%",
  copy_lint: "100%",
  first_pass_clean: "≥ 85%",
  direction_adherence: "≥ 0.90",
  revise_locality: "≥ 0.90",
  product_grounding: "≥ 0.95",
  creative_quality: "≥ 0.85",
};

const score = (j: { mean: number | null; n: number }) => (j.mean === null ? "n/a" : j.mean.toFixed(2));
const r = (x: { n: number; d: number }) => `${pct(x.n, x.d)} (${x.n}/${x.d})`;

/** One table per judge model: scores from different judges don't compare. */
export const summarySection = () => `Briefs (\`pnpm eval briefs\`), judge \`${JUDGE_MODEL}\` ${JUDGE_VERSION}`;
/** `pnpm eval briefs --no-judge` runs: the deterministic checks, latency and cost only (judge columns n/a). */
export const DETERMINISTIC_SECTION = "Briefs, deterministic only (`pnpm eval briefs --no-judge`)";
export const DETERMINISTIC_INTRO =
  "One row per `pnpm eval briefs --no-judge` run (#226): the code checks (pass, first pass, final valid, copy lint, distinct angles and scenes, angle lock), the angle mix, latency and cost, with no judge. The model under test answers with no fallback, so timeouts and schema failures count against it.";
export const SUMMARY_INTRO =
  "One row per `pnpm eval briefs` run (#226), newest last. Pass: every deterministic check on the final briefs; `first pass` the first answer clean before the one repair; `copy lint` no price/discount/code, hype word, verbatim sample line or avoid term in the copy. Judges (the model in the heading) are means: direction, locality, grounding, creative. A `rejudge` row is a saved run scored again by this judge (`pnpm eval briefs-rejudge`), keeping its own commit and model. `hold-out` columns are the cases never used to tune the prompt. Latency is one write or rewrite, repair included; cost is the brief calls only (judges apart).";
export const SUMMARY_COLUMNS = [
  "Date",
  "Commit",
  "Model",
  "Prompt",
  "Cases × runs",
  "Pass",
  "First pass",
  "Final valid",
  "Copy lint",
  "Angles distinct",
  "Scenes distinct",
  "Angle lock",
  "Direction",
  "Locality",
  "Grounding",
  "Creative",
  "Hold-out pass / creative",
  "Angle mix (writes)",
  "p50 / p90",
  "Cache hit",
  "Cost",
  "Judge cost",
];

export function summaryRow(attempts: BriefAttempt[], meta: { date: string; sha: string; model: string; prompt: string; scope: string }): string[] {
  const m = briefMetrics(attempts);
  return [
    meta.date,
    `\`${meta.sha}\``,
    `\`${meta.model}\``,
    meta.prompt,
    meta.scope,
    r(m.all.pass),
    pct(m.all.firstPassClean.n, m.all.firstPassClean.d),
    pct(m.checks.final_valid.n, m.checks.final_valid.d),
    pct(m.all.copyLint.n, m.all.copyLint.d),
    pct(m.checks.angles_distinct.n, m.checks.angles_distinct.d),
    pct(m.checks.scenes_distinct.n, m.checks.scenes_distinct.d),
    pct(m.checks.angle_locked_on_revise.n, m.checks.angle_locked_on_revise.d),
    score(m.all.judges.direction_adherence),
    score(m.all.judges.revise_locality),
    score(m.all.judges.product_grounding),
    score(m.all.judges.creative_quality),
    `${pct(m.holdout.pass.n, m.holdout.pass.d)} / ${score(m.holdout.judges.creative_quality)}`,
    mixText(m.mix, m.mixTotal),
    `${(m.p50ms / 1000).toFixed(1)} / ${(m.p90ms / 1000).toFixed(1)} s`,
    `${Math.round(100 * m.cacheHitRate)}%`,
    m.cost === null ? "n/a" : `$${m.cost.toFixed(3)}`,
    `$${m.judgeCost.toFixed(2)}`,
  ];
}

export function briefReport(attempts: BriefAttempt[], row: string[], seconds: number): string {
  const m = briefMetrics(attempts);
  const caseOf = new Map(CASES.map((c) => [c.id, c]));
  const lines = [
    `# Eval \`briefs\`: ${row[0]}, commit ${row[1]}`,
    "",
    `Model ${row[2]}; prompt ${row[3]}; ${row[4]}. ${seconds}s, brief calls ${row[20]} (${m.tokens.toLocaleString("en-US")} tokens), judges ${row[21]}. One write or rewrite p50 ${(m.p50ms / 1000).toFixed(1)} s, p90 ${(m.p90ms / 1000).toFixed(1)} s; cache hit ${row[19]} of input tokens; ${m.repairs} attempts needed the repair call${m.errors ? `; **${m.errors} errored attempts**` : ""}.`,
    "",
    "Judges: `anthropic/claude-sonnet-5.5` (the Gateway ignores temperature for it, so judge scores carry some sampling noise). When Sonnet is the model under test its judge scores may be self-favoured.",
    "",
    "| Metric | All | Tuned | Hold-out | Bar |",
    "|---|---|---|---|---|",
    `| Pass (every deterministic check) | ${r(m.all.pass)} | ${r(m.tuned.pass)} | ${r(m.holdout.pass)} | |`,
    `| first_pass_clean | ${r(m.all.firstPassClean)} | ${r(m.tuned.firstPassClean)} | ${r(m.holdout.firstPassClean)} | ${BARS.first_pass_clean} |`,
    `| Copy lint (price, hype, sample line, avoid) | ${r(m.all.copyLint)} | ${r(m.tuned.copyLint)} | ${r(m.holdout.copyLint)} | ${BARS.copy_lint} |`,
    ...(["direction_adherence", "revise_locality", "product_grounding", "creative_quality"] as const).map(
      (j) => `| ${j} (n) | ${score(m.all.judges[j])} (${m.all.judges[j].n}) | ${score(m.tuned.judges[j])} | ${score(m.holdout.judges[j])} | ${BARS[j]} |`,
    ),
    "",
    "| Check | Pass |",
    "|---|---|",
    ...CHECKS.map((k) => `| ${k} | ${r(m.checks[k])}${BARS[k] ? ` (bar ${BARS[k]})` : ""} |`),
    "",
    `Angle mix over ${m.mixTotal} written briefs: ${mixText(m.mix, m.mixTotal) || "none"}. Used in / sets where allowed: ${m.useWhereAllowed || "none"}.`,
    "",
    "## Cases",
    "",
    "| Case | Group | Hold-out | Pass | First pass | Judges (mean) | Failures |",
    "|---|---|---|---|---|---|---|",
  ];
  for (const [id, xs] of m.byCase) {
    const c = caseOf.get(id);
    const judges = ["direction_adherence", "revise_locality", "product_grounding", "creative_quality"]
      .map((n) => {
        const s = xs.flatMap((a) => a.judges.filter((j) => j.name === n && !Number.isNaN(j.score)).map((j) => j.score));
        return s.length ? `${n.split("_")[0]} ${(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2)}` : null;
      })
      .filter(Boolean)
      .join(", ");
    const fails = xs
      .flatMap((a) => {
        const bad = a.error ? [`error ${a.error.slice(0, 100)}`] : a.checks.filter((k) => !k.ok && k.name !== "first_pass_clean").map((k) => `${k.name}: ${k.why}`);
        const low = a.judges.filter((j) => j.error || j.score < 1).map((j) => (j.error ? `${j.name} error` : `${j.name} ${j.score.toFixed(2)}: ${j.reason.slice(0, 160)}`));
        return [...bad, ...low].length ? [`#${a.attempt}: ${[...bad, ...low].join("; ")}`] : [];
      })
      .join("<br>");
    lines.push(
      `| \`${id}\` | ${c?.group ?? ""} | ${c?.holdout ? "yes" : ""} | ${xs.filter((a) => a.pass).length}/${xs.length} | ${xs.filter((a) => a.checks.some((k) => k.name === "first_pass_clean" && k.ok)).length}/${xs.length} | ${judges} | ${fails.replace(/\|/g, "\\|").replace(/\n/g, " ")} |`,
    );
  }
  lines.push("", "## First attempt of each case", "");
  for (const [id, xs] of m.byCase) {
    const a = xs[0];
    lines.push(`### \`${id}\``, "");
    if (!a.output) {
      lines.push(`Errored: ${a.error}`, "");
      continue;
    }
    for (const d of a.output.drafts) lines.push(`- **${d.angle}** · "${d.headline}" · [${d.cta}]${d.show_price ? " · price" : ""}  \n  ${d.scene}`);
    lines.push("");
  }
  return lines.join("\n");
}
