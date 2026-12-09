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
import { CASES } from "./cases";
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

type Item = { id: string; run: string; case: string; png: string; placement: CaseResult["placement"]; hasPrice: boolean };
export type OcrBakeRow = { item: string; reader: string; model: string; read: OcrRead };

export async function runOcrBakeoff(
  runs: { label: string; results: CaseResult[] }[],
  opts: { concurrency: number; log: (l: string) => void; runId: string },
): Promise<{ items: Item[]; rows: OcrBakeRow[] }> {
  const items: Item[] = runs.flatMap((r) =>
    r.results.flatMap((c) =>
      c.attempts
        .filter((a) => a.png)
        .map((a) => ({
          id: `${r.label}/${c.case}#${a.n}`,
          run: r.label,
          case: c.case,
          png: a.png!,
          placement: c.placement,
          hasPrice: !!CASES.find((x) => x.id === c.case)!.priceText,
        })),
    ),
  );
  const jobs = items.flatMap((item) => OCR_READERS.map((reader) => ({ item, reader })));
  const rows: OcrBakeRow[] = [];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const { item, reader } = jobs[next++];
      const c = CASES.find((x) => x.id === item.case)!;
      const { read } = await ocrImage(readFileSync(join(process.cwd(), item.png)), { headline: c.brief.headline, cta: c.brief.cta }, c.priceText, item.placement, {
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
