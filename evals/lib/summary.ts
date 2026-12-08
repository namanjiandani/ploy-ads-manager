// One row per eval run in evals/out/summary.md, in the suite's own table
// (#85). Each suite has a `## <suite>` section with its own columns, since
// suites measure different things. A Braintrust run writes its row itself
// (decisions.md, 2026-12-08), so a kept experiment always has a line in git.
//
// `agents` still appends with evals/run.ts at the end of the file, so its
// table stays last and new sections go above it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const SUMMARY = join(process.cwd(), "evals", "out", "summary.md");

/** Nearest-rank percentile of an ascending list (0 when empty). */
export function percentile(sorted: number[], p: number) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
}

export const pct = (x: number | null) => (x === null ? "n/a" : `${Math.round(100 * x)}%`);

/**
 * Append `row` to the table under `## <section>`, creating the section (with
 * `intro` and `columns`) above any existing section when it's missing.
 */
export function appendSummaryRow(opts: { section: string; intro: string; columns: string[]; row: string[]; file?: string }) {
  const file = opts.file ?? SUMMARY;
  if (opts.row.length !== opts.columns.length) throw new Error(`summary row has ${opts.row.length} cells, table has ${opts.columns.length}`);
  mkdirSync(dirname(file), { recursive: true });
  const text = existsSync(file) ? readFileSync(file, "utf8") : "# Eval summary\n";
  const lines = text.replace(/\n+$/, "").split("\n");
  const rowLine = `| ${opts.row.map((c) => c.replace(/\|/g, "\\|")).join(" | ")} |`;
  const heading = `## ${opts.section}`;
  let start = lines.indexOf(heading);
  if (start < 0) {
    const block = ["", heading, "", opts.intro, "", `| ${opts.columns.join(" | ")} |`, `|${opts.columns.map(() => "---").join("|")}|`, ""];
    const next = lines.findIndex((l) => l.startsWith("## "));
    const at = next < 0 ? lines.length : next;
    lines.splice(at, 0, ...(next < 0 ? block : block.slice(1).concat([""])));
    start = lines.indexOf(heading);
  }
  // The section's table ends at its last `|` line before the next heading.
  let end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
  if (end < 0) end = lines.length;
  let last = -1;
  for (let i = start; i < end; i++) if (lines[i].startsWith("|")) last = i;
  if (last < 0) throw new Error(`no table under ${heading} in ${file}`);
  lines.splice(last + 1, 0, rowLine);
  writeFileSync(file, lines.join("\n") + "\n");
}
