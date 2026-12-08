// evals/out/summary.md holds one table per suite. Rows go at the end of
// their own suite's table, so suites can append in any order (#226).
import { existsSync, readFileSync, writeFileSync } from "node:fs";

/**
 * Appends `row` to the table under `section` (a "## ..." heading), or to
 * the file's first table when `section` is null. A missing file or section
 * is created from `create` (the text before the table's rows).
 */
export function appendSummaryRow(path: string, section: string | null, create: string, row: string) {
  const text = existsSync(path) ? readFileSync(path, "utf8") : "";
  const lines = text ? text.replace(/\n+$/, "").split("\n") : [];
  let start = section ? lines.indexOf(section) : 0;
  if (!text || start < 0) {
    const out = [...lines, ...(lines.length ? [""] : []), create.replace(/\n+$/, ""), row];
    writeFileSync(path, out.join("\n") + "\n");
    return;
  }
  // The first table after the heading, then its last row.
  while (start < lines.length && !lines[start].startsWith("|")) start++;
  let end = start;
  while (end < lines.length && lines[end].startsWith("|")) end++;
  lines.splice(end, 0, row);
  writeFileSync(path, lines.join("\n") + "\n");
}
