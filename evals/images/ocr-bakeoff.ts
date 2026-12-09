// OCR bake-off (#231, re-test #245): every image of the given runs read by
// each OCR reader with the app's prompt and compare code (`checkText`, no
// fallback), against Sonnet 5.5 (MODELS.ocr) as the reference. Sonnet also
// reads every image a second time ("sonnet-reread"), so the report shows how
// often the reference disagrees with itself: the noise floor.
//
// Agreement is per image, per check, against the reference's read in this
// same run: headline+CTA exact verdicts (text), the price exact verdict
// (cases with a price), extra text found or not (#83), in/out of band, and
// the overall pass/fail verdict (`allPass`, what decides a retry in the app).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { percentile } from "../lib/summary";
import type { Expected } from "@/lib/jobs/ocr-compare";
import { CASES } from "./cases";
import type { DefectType, NegativeEntry } from "./negatives/build";
import { allPass, charge, ocrImage, type CaseResult, type OcrRead } from "./suite";

const SONNET = "anthropic/claude-sonnet-5.5";
/** Readers: a label and the model it runs. The first is the reference. */
export const OCR_READERS = [
  { key: "sonnet", model: SONNET },
  { key: "sonnet-reread", model: SONNET },
  { key: "haiku", model: "anthropic/claude-haiku-5.5" },
  { key: "luna", model: "openai/gpt-6-luna" },
] as const;
export const REFERENCE = OCR_READERS[0].key;

/** One image to read: its brief, and for the negative set (#249) the ground truth. */
export type Item = {
  id: string;
  run: string;
  png: string;
  placement: CaseResult["placement"];
  expected: Expected;
  hasPrice: boolean;
  /** Set for labelled images: the negative set, and the good runs when `--set negatives` scores false alarms. */
  truth?: { shouldPass: boolean; defect: DefectType; detail: string; shows: NegativeEntry["shows"]; origin: string };
};
export type OcrBakeRow = { item: string; reader: string; model: string; read: OcrRead };

/** Every image of the given image-eval runs, with its case's brief. */
export function itemsFromRuns(runs: { label: string; results: CaseResult[] }[], good = false): Item[] {
  return runs.flatMap((r) =>
    r.results.flatMap((c) =>
      c.attempts
        .filter((a) => a.png)
        .map((a) => {
          const k = CASES.find((x) => x.id === c.case)!;
          return {
            id: `${r.label}/${c.case}#${a.n}`,
            run: r.label,
            png: a.png!,
            placement: c.placement,
            expected: { headline: k.brief.headline, cta: k.brief.cta, price: k.priceText },
            hasPrice: !!k.priceText,
            truth: good ? { shouldPass: true, defect: "none" as const, detail: "", shows: {}, origin: "good" } : undefined,
          };
        }),
    ),
  );
}

/** The negative set's checked entries (#249). */
export function itemsFromNegatives(entries: NegativeEntry[]): Item[] {
  return entries.map((e) => ({
    id: e.id,
    run: "negatives",
    png: e.png,
    placement: e.placement,
    expected: e.expected,
    hasPrice: !!e.expected.price,
    truth: { shouldPass: e.shouldPass, defect: e.defect, detail: e.detail, shows: e.shows, origin: e.origin },
  }));
}

export async function runOcrBakeoff(
  items: Item[],
  opts: { concurrency: number; log: (l: string) => void; runId: string },
): Promise<{ items: Item[]; rows: OcrBakeRow[] }> {
  const jobs = items.flatMap((item) => OCR_READERS.map((reader) => ({ item, reader })));
  const rows: OcrBakeRow[] = [];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const { item, reader } = jobs[next++];
      const { read } = await ocrImage(readFileSync(join(process.cwd(), item.png)), { headline: item.expected.headline, cta: item.expected.cta }, item.expected.price, item.placement, {
        model: reader.model,
        fallback: false,
      });
      read.model = reader.model;
      if (read.cost) charge({ run: opts.runId, kind: "ocr", model: reader.model, what: `${item.id} ${reader.key}`, usd: read.cost });
      rows.push({ item: item.id, reader: reader.key, model: reader.model, read });
      opts.log(`${item.id} ${reader.key}: ${read.error ? `error ${read.error.slice(0, 80)}` : `${verdict(read)} ${(read.ms / 1000).toFixed(1)} s`}`);
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  return { items, rows };
}

const textV = (r: OcrRead) => `${+r.headline.exact}${+r.cta.exact}`;
const priceV = (r: OcrRead) => (r.price ? `${+r.price.exact}` : "-");
const extraV = (r: OcrRead) => !!r.extra?.length;
const verdict = (r: OcrRead) => `h${+r.headline.exact} c${+r.cta.exact} p${priceV(r)} x${+extraV(r)} b${+r.band} ${allPass(r) ? "PASS" : "FAIL"}`;

export type OcrReaderStats = {
  n: number;
  errors: number;
  compared: number;
  text: number;
  priceN: number;
  price: number;
  extra: number;
  band: number;
  allChecks: number;
  verdict: number;
  passRate: number;
  p50: number;
  p90: number;
  costPerCheck: number | null;
};

export function ocrBakeoffReport(items: Item[], rows: OcrBakeRow[], seconds: number, header: string): { md: string; byReader: Record<string, OcrReaderStats> } {
  const get = (item: string, reader: string) => rows.find((r) => r.item === item && r.reader === reader)?.read;
  const byReader: Record<string, OcrReaderStats> = {};
  for (const { key } of OCR_READERS) {
    const reads = items.map((i) => ({ i, r: get(i.id, key), ref: get(i.id, REFERENCE) }));
    const both = reads.filter((x) => x.r && !x.r.error && x.ref && !x.ref.error);
    const priced = both.filter((x) => x.i.hasPrice);
    const ms = reads.filter((x) => x.r && !x.r.error).map((x) => x.r!.ms).sort((a, b) => a - b);
    const costs = reads.filter((x) => x.r?.cost != null).map((x) => x.r!.cost!);
    byReader[key] = {
      n: items.length,
      errors: reads.filter((x) => !x.r || x.r.error).length,
      compared: both.length,
      text: both.filter((x) => textV(x.r!) === textV(x.ref!)).length,
      priceN: priced.length,
      price: priced.filter((x) => priceV(x.r!) === priceV(x.ref!)).length,
      extra: both.filter((x) => extraV(x.r!) === extraV(x.ref!)).length,
      band: both.filter((x) => x.r!.band === x.ref!.band).length,
      allChecks: both.filter((x) => verdict(x.r!) === verdict(x.ref!)).length,
      verdict: both.filter((x) => allPass(x.r) === allPass(x.ref)).length,
      passRate: reads.filter((x) => allPass(x.r)).length,
      p50: percentile(ms, 0.5),
      p90: percentile(ms, 0.9),
      costPerCheck: costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : null,
    };
  }
  const pc = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}% (${n}/${d})` : "n/a");
  const name = (key: string) => {
    const r = OCR_READERS.find((x) => x.key === key)!;
    return `${key} (\`${r.model.split("/").pop()}\`)${key === REFERENCE ? " · reference" : ""}`;
  };
  const lines = [
    header,
    "",
    `${items.length} images (${items.filter((i) => i.hasPrice).length} with a price), ${OCR_READERS.length} readers, no fallback, ${seconds}s wall. Agreement is per image against the reference read in this same run. **Text**: headline and CTA exact verdicts. **Price**: the price exact verdict (images with a price). **Extra**: extra text found or not (#83). **Band**: in/out of the placement's band. **All checks**: every one of those the same. **Verdict**: the same overall pass/fail (\`passed\`, what triggers the app's retry). \`sonnet-reread\` is Sonnet reading each image a second time: the noise floor.`,
    "",
    "| Reader | Text | Price | Extra | Band | All checks | Verdict (pass/fail) | Passes all | Errors | p50 / p90 | $/check |",
    "|---|---|---|---|---|---|---|---|---|---|---|",
    ...OCR_READERS.map(({ key }) => {
      const s = byReader[key];
      return `| ${name(key)} | ${pc(s.text, s.compared)} | ${pc(s.price, s.priceN)} | ${pc(s.extra, s.compared)} | ${pc(s.band, s.compared)} | ${pc(s.allChecks, s.compared)} | ${pc(s.verdict, s.compared)} | ${pc(s.passRate, s.n)} | ${s.errors} | ${(s.p50 / 1000).toFixed(1)} / ${(s.p90 / 1000).toFixed(1)} s | ${s.costPerCheck === null ? "n/a" : `$${s.costPerCheck.toFixed(4)}`} |`;
    }),
    "",
    "## Disagreements with the reference",
    "",
    "Each read: h/c/p = headline/CTA/price exact (1/0, - when no price), x = extra text found, b = inside the band, then the overall verdict.",
    "",
    "| Image | Reader | Reader's read | Reference read |",
    "|---|---|---|---|",
  ];
  const show = (r: OcrRead) =>
    `${verdict(r)}${r.outOfBand.length ? ` out:${r.outOfBand.join(",")}` : ""}: H "${r.headline.text ?? ""}" · C "${r.cta.text ?? ""}"${r.price ? ` · P "${r.price.text ?? ""}"` : ""}${r.extra?.length ? ` · extra ${JSON.stringify(r.extra)}` : ""}`;
  for (const i of items) {
    const ref = get(i.id, REFERENCE);
    for (const { key } of OCR_READERS.slice(1)) {
      const r = get(i.id, key);
      if (!r || !ref) continue;
      if (r.error || ref.error || verdict(r) !== verdict(ref)) {
        lines.push(`| \`${i.id}\` (\`${i.png}\`) | ${key} | ${(r.error ? `error: ${r.error.slice(0, 80)}` : show(r)).replace(/\|/g, "\\|")} | ${(ref.error ? "error" : show(ref)).replace(/\|/g, "\\|")} |`);
      }
    }
  }
  lines.push("");
  return { md: lines.join("\n"), byReader };
}

// --- The negative set (#249): scored against ground truth, not a reference ---

const DEFECTS = ["headline", "cta", "price", "extra", "margin"] as const;
const DEFECT_NAME: Record<(typeof DEFECTS)[number], string> = {
  headline: "Headline typo",
  cta: "CTA",
  price: "Price",
  extra: "Extra text",
  margin: "Margin",
};

/** The reader flagged the defect the image really has (the check that should fail did). */
export function caughtFor(defect: DefectType, r: OcrRead): boolean {
  if (r.error) return false;
  if (defect === "headline") return !r.headline.exact;
  if (defect === "cta") return !r.cta.exact;
  if (defect === "price") return !!r.price && !r.price.exact;
  if (defect === "extra") return !!r.extra?.length;
  if (defect === "margin") return !r.band;
  return false;
}

/**
 * Auto-correct: the image shows a wrong headline, CTA or price, but the
 * reader's transcription matched the brief exactly. The OCR prompt never
 * sees the brief, so an exact match means the model "read" the text it
 * expected a sentence to say, not what was drawn.
 */
export function autoCorrected(defect: DefectType, r: OcrRead): boolean {
  if (r.error) return false;
  if (defect === "headline") return r.headline.exact;
  if (defect === "cta") return r.cta.exact;
  if (defect === "price") return !!r.price?.exact;
  return false;
}

export type NegReaderStats = {
  negatives: number;
  caught: number;
  failedAny: number;
  byType: Record<string, { n: number; caught: number }>;
  autoCorrect: { item: string; defect: DefectType; read: string; shows: string }[];
  good: number;
  falseAlarms: number;
  errors: number;
  p50: number;
  p90: number;
  costPerCheck: number | null;
};

export function negativesReport(items: Item[], rows: OcrBakeRow[], seconds: number, header: string): { md: string; byReader: Record<string, NegReaderStats> } {
  const get = (item: string, reader: string) => rows.find((r) => r.item === item && r.reader === reader)?.read;
  const negs = items.filter((i) => i.truth && !i.truth.shouldPass);
  const goods = items.filter((i) => i.truth?.shouldPass);
  const byReader: Record<string, NegReaderStats> = {};
  for (const { key } of OCR_READERS) {
    const reads = items.map((i) => get(i.id, key));
    const ms = reads.filter((r) => r && !r.error).map((r) => r!.ms).sort((a, b) => a - b);
    const costs = reads.filter((r) => r?.cost != null).map((r) => r!.cost!);
    const s: NegReaderStats = {
      negatives: negs.length,
      caught: 0,
      failedAny: 0,
      byType: Object.fromEntries(DEFECTS.map((d) => [d, { n: 0, caught: 0 }])),
      autoCorrect: [],
      good: goods.length,
      falseAlarms: 0,
      errors: reads.filter((r) => !r || r.error).length,
      p50: percentile(ms, 0.5),
      p90: percentile(ms, 0.9),
      costPerCheck: costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : null,
    };
    for (const i of negs) {
      const r = get(i.id, key);
      const d = i.truth!.defect;
      s.byType[d].n++;
      if (!r) continue;
      if (caughtFor(d, r)) {
        s.caught++;
        s.byType[d].caught++;
      }
      if (!allPass(r)) s.failedAny++;
      if (autoCorrected(d, r)) {
        const field = d as "headline" | "cta" | "price";
        s.autoCorrect.push({ item: i.id, defect: d, read: r[field]?.text ?? "", shows: i.truth!.shows[field] ?? "" });
      }
    }
    for (const i of goods) {
      const r = get(i.id, key);
      if (r && !r.error && !allPass(r)) s.falseAlarms++;
    }
    byReader[key] = s;
  }

  const pc = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}% (${n}/${d})` : "n/a");
  const name = (key: string) => `${key} (\`${OCR_READERS.find((x) => x.key === key)!.model.split("/").pop()}\`)`;
  const lines = [
    header,
    "",
    `${negs.length} negative images (${negs.filter((i) => i.truth!.origin === "render").length} Sunburst renders, ${negs.filter((i) => i.truth!.origin === "synthetic").length} synthetic) and ${goods.length} good images, ${OCR_READERS.length} readers, the app's OCR prompt and compare code, no fallback, ${seconds}s wall.`,
    "",
    "**Recall**: the check that matches the defect failed (headline/CTA/price not exact, extra text found, or out of band). **Any fail**: the image failed `passed` for any reason (what triggers the app's retry). **False alarms**: good images that failed `passed`. **Auto-correct**: the image shows a wrong headline/CTA/price but the reader transcribed the brief's text exactly.",
    "",
    `| Reader | Recall | Any fail | ${DEFECTS.map((d) => DEFECT_NAME[d]).join(" | ")} | Auto-correct | False alarms (good) | Errors | p50 / p90 | $/check |`,
    `|---|---|---|${DEFECTS.map(() => "---").join("|")}|---|---|---|---|---|`,
    ...OCR_READERS.map(({ key }) => {
      const s = byReader[key];
      return `| ${name(key)} | ${pc(s.caught, s.negatives)} | ${pc(s.failedAny, s.negatives)} | ${DEFECTS.map((d) => `${s.byType[d].caught}/${s.byType[d].n}`).join(" | ")} | ${s.autoCorrect.length} | ${pc(s.falseAlarms, s.good)} | ${s.errors} | ${(s.p50 / 1000).toFixed(1)} / ${(s.p90 / 1000).toFixed(1)} s | ${s.costPerCheck === null ? "n/a" : `$${s.costPerCheck.toFixed(4)}`} |`;
    }),
    "",
    "## Auto-correct cases",
    "",
  ];
  const ac = OCR_READERS.flatMap(({ key }) => byReader[key].autoCorrect.map((a) => ({ key, ...a })));
  if (!ac.length) lines.push("None.");
  else {
    lines.push("| Image | Reader | Field | Image shows | Reader read |", "|---|---|---|---|---|");
    for (const a of ac) lines.push(`| \`${a.item}\` | ${a.key} | ${a.defect} | "${a.shows}" | "${a.read}" |`);
  }
  const short = (r: OcrRead | undefined, d: DefectType) => {
    if (!r) return "–";
    if (r.error) return `error: ${r.error.slice(0, 60)}`;
    const mark = caughtFor(d, r) ? "✓" : autoCorrected(d, r) ? "✗ AC" : "✗";
    const what =
      d === "headline" ? `"${r.headline.text ?? ""}"` : d === "cta" ? `"${r.cta.text ?? ""}"` : d === "price" ? `"${r.price?.text ?? ""}"` : d === "extra" ? JSON.stringify(r.extra ?? []) : `band ${r.band ? "in" : `out:${r.outOfBand.join(",")}`}`;
    return `${mark} ${what}${allPass(r) ? " · PASS" : ""}`.replace(/\|/g, "\\|");
  };
  lines.push(
    "",
    "## Per image",
    "",
    "✓ caught, ✗ missed, AC auto-correct. The cell shows what the reader read for the defect's field; PASS means the image passed every check.",
    "",
    `| Image | Defect | ${OCR_READERS.map((r) => r.key).join(" | ")} |`,
    `|---|---|${OCR_READERS.map(() => "---").join("|")}|`,
    ...negs.map((i) => `| \`${i.id}\` | ${i.truth!.defect}: ${i.truth!.detail.replace(/\|/g, "\\|")} | ${OCR_READERS.map((r) => short(get(i.id, r.key), i.truth!.defect)).join(" | ")} |`),
    "",
    "## False alarms on good images",
    "",
  );
  const fa = goods.flatMap((i) =>
    OCR_READERS.map((r) => ({ i, key: r.key, read: get(i.id, r.key) })).filter((x) => x.read && !x.read.error && !allPass(x.read)),
  );
  if (!fa.length) lines.push("None.");
  else {
    lines.push("| Image | Reader | Problems |", "|---|---|---|");
    for (const x of fa) lines.push(`| \`${x.i.id}\` (\`${x.i.png}\`) | ${x.key} | ${x.read!.problems.join("; ").replace(/\|/g, "\\|")} |`);
  }
  lines.push("");
  return { md: lines.join("\n"), byReader };
}
