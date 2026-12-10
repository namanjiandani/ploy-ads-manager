// `pnpm eval images | images-sheet | images-ocr` (#231), dispatched from evals/run.ts.
//
//   pnpm eval images [--model <image model>] [--only <case prefix|generate|edit|website|instagram>]
//                    [--edit-source <run.jsonl>] [--tag <name>] [--concurrency 6] [--no-write]
//   pnpm eval images-sheet "<label>=<run.jsonl>"... [--out <name>] [--title <title>]
//   pnpm eval images-ocr "<label>=<run.jsonl>"... [--set negatives] [--tag <name>] [--concurrency 6]
//
// `--set negatives` (#249) adds the OCR negative set (evals/images/negatives)
// and treats the given runs as known-good images: recall per defect type,
// false alarms and auto-corrects against ground truth.
//
// `images` writes evals/out/<date>-images-<sha>-<model>[-tag].jsonl, .md and
// .html (the contact sheet) and appends a row to evals/out/summary.md.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MODELS } from "@/lib/config";
import type { ImageModelId } from "@/lib/jobs/image";
import { gitSha } from "../lib/git";
import { appendSummaryRow } from "../lib/summary";
import { loadManifest } from "./negatives/build";
import { itemsFromNegatives, itemsFromRuns, negativesReport, ocrBakeoffReport, runOcrBakeoff } from "./ocr-bakeoff";
import { contactSheet, imageReport, SUMMARY_COLUMNS, SUMMARY_INTRO, SUMMARY_SECTION, summaryRow } from "./report";
import { loadImageRun, promptId, runImages, SPEND_CAP_USD, spent, type CaseResult } from "./suite";

const OUT = join(process.cwd(), "evals", "out");
const WATCH = ["src/lib/jobs", "src/lib/placement.ts"];

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

/** "label=path.jsonl" (or a bare path, labelled by its file name) → a loaded run. */
function runArgs(): { label: string; path: string; results: CaseResult[] }[] {
  return process.argv
    .slice(3)
    .filter((a) => a.endsWith(".jsonl"))
    .map((s) => {
      const i = s.lastIndexOf("=");
      const path = i > 0 ? s.slice(i + 1) : s;
      return { label: i > 0 ? s.slice(0, i) : path.split("/").pop()!.replace(/\.jsonl$/, ""), path, results: loadImageRun(path) };
    });
}

export async function imagesMain() {
  const model = (arg("model") ?? process.env.EVAL_MODEL ?? MODELS.imageGenerate) as ImageModelId;
  const only = arg("only");
  const tag = arg("tag");
  const editSource = arg("edit-source");
  const sha = gitSha(WATCH);
  const date = new Date().toISOString().slice(0, 10);
  const suffix = [model.split("/").pop(), only?.replace(/[^a-z0-9.-]/gi, "_"), tag].filter(Boolean).join("-");
  const runId = `${date}-images-${sha}-${suffix}`;
  console.log(`Image spend so far $${spent().toFixed(2)} of the $${SPEND_CAP_USD} cap.`);
  const started = Date.now();
  const results = await runImages({ model, only, editSource, runId, concurrency: Number(arg("concurrency") ?? 6), log: (l) => console.log(l) });
  const seconds = Math.round((Date.now() - started) / 1000);
  const scope = `${only ? `${only}: ` : ""}${results.length} cases${editSource ? ` (edits of ${editSource.split("/").pop()})` : ""}`;
  const row = summaryRow(results, { date, sha, model, prompt: promptId(), scope });
  console.log(
    `\nPass ${row[5]}, first pass ${row[6]}; headline ${row[7]}, CTA ${row[8]}, price ${row[9]}, band ${row[10]}. Image p50/p90 ${row[14]}, ${row[15]} per image, spend ${row[16]}, ${seconds}s. Total image spend $${spent().toFixed(2)}.`,
  );
  if (process.argv.includes("--no-write")) return;
  mkdirSync(OUT, { recursive: true });
  const base = join(OUT, runId);
  writeFileSync(`${base}.jsonl`, results.map((r) => JSON.stringify(r)).join("\n") + "\n");
  writeFileSync(`${base}.md`, imageReport(results, row, seconds, `Contact sheet: \`evals/out/${runId}.html\` (open it in a browser).`));
  const label = `${model.split("/").pop()} · ${row[3].split(" · ").slice(0, 2).join(" · ")}`;
  writeFileSync(`${base}.html`, await contactSheet(`Image eval: ${label}`, `${scope} · commit ${sha} · ${date} · 1 run per case.`, [{ label, results }]));
  appendSummaryRow({ section: SUMMARY_SECTION, intro: SUMMARY_INTRO, columns: SUMMARY_COLUMNS, row });
  console.log(`Wrote ${base}.jsonl, .md, .html and a row in evals/out/summary.md`);
}

export async function imagesSheetMain() {
  const runs = runArgs();
  if (!runs.length) {
    console.error('Usage: pnpm eval images-sheet "<label>=<run.jsonl>"... [--out <name>] [--title <title>]');
    process.exit(1);
  }
  const out = join(OUT, `${arg("out") ?? `${new Date().toISOString().slice(0, 10)}-images-compare`}.html`);
  const subtitle = `1 run per case. Columns: ${runs.map((r) => `${r.label} (${r.path.split("/").pop()})`).join(" · ")}`;
  writeFileSync(out, await contactSheet(arg("title") ?? "Image eval comparison", subtitle, runs));
  console.log(`Wrote ${out}`);
}

export async function imagesOcrMain() {
  const runs = runArgs();
  const set = arg("set");
  if (set && set !== "negatives") {
    console.error(`Unknown --set ${set}: the only set is "negatives".`);
    process.exit(1);
  }
  if (!runs.length && !set) {
    console.error('Usage: pnpm eval images-ocr "<label>=<run.jsonl>"... [--set negatives] [--tag <name>]');
    process.exit(1);
  }
  const date = new Date().toISOString().slice(0, 10);
  const runId = `${date}-images-ocr-${gitSha(WATCH)}${set ? `-${set}` : ""}${arg("tag") ? `-${arg("tag")}` : ""}`;
  // --set negatives (#249): the checked negative set, plus the given runs as
  // known-good images (false alarms), scored against ground truth.
  let items = itemsFromRuns(runs, !!set);
  if (set) {
    const all = loadManifest();
    const checked = all.filter((e) => e.verified);
    if (checked.length < all.length) console.log(`Skipping ${all.length - checked.length} unchecked entries: ${all.filter((e) => !e.verified).map((e) => e.id).join(", ")}`);
    items = [...itemsFromNegatives(checked), ...items];
  }
  const started = Date.now();
  const ocrBefore = spent("ocr");
  const { rows } = await runOcrBakeoff(items, { concurrency: Number(arg("concurrency") ?? 6), log: (l) => console.log(l), runId });
  const seconds = Math.round((Date.now() - started) / 1000);
  const from = runs.map((r) => `${r.label} (\`${r.path.split("/").pop()}\`)`).join(", ");
  const { md } = set
    ? negativesReport(
        items,
        rows,
        seconds,
        `# OCR negative set: ${date}\n\nNegatives: \`evals/images/negatives/manifest.json\` (contact sheet \`evals/out/negatives-sheet.html\`). Good images from: ${from || "none"}.`,
      )
    : ocrBakeoffReport(items, rows, seconds, `# OCR bake-off: ${date}\n\nImages from: ${from}.`);
  console.log("\n" + md.split("\n## ")[0]);
  console.log(`OCR spend this run $${(spent("ocr") - ocrBefore).toFixed(2)}.`);
  if (process.argv.includes("--no-write")) return;
  const base = join(OUT, runId);
  writeFileSync(`${base}.jsonl`, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  writeFileSync(`${base}.md`, md);
  console.log(`Wrote ${base}.jsonl and .md`);
}
