// OCR bake-off (#231): every image of the given runs read by each OCR
// model with the app's prompt and compare code (`checkText`, no fallback),
// against Sonnet 5.5 (MODELS.ocr) as the reference. Agreement is per image:
// the same exact/not-exact verdicts on the headline, CTA and price, and the
// same in/out-of-band verdict.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { percentile } from "../lib/summary";
import { CASES } from "./cases";
import { charge, ocrImage, type CaseResult, type OcrRead } from "./suite";

export const OCR_MODELS = ["anthropic/claude-sonnet-5.5", "anthropic/claude-haiku-5.5", "openai/gpt-6-luna"] as const;
export const REFERENCE = OCR_MODELS[0];

type Item = { id: string; run: string; case: string; png: string; placement: CaseResult["placement"] };
export type OcrBakeRow = { item: string; model: string; read: OcrRead };

export async function runOcrBakeoff(
  runs: { label: string; results: CaseResult[] }[],
  opts: { concurrency: number; log: (l: string) => void; runId: string },
): Promise<{ items: Item[]; rows: OcrBakeRow[] }> {
  const items: Item[] = runs.flatMap((r) =>
    r.results.flatMap((c) =>
      c.attempts
        .filter((a) => a.png)
        .map((a) => ({ id: `${r.label}/${c.case}#${a.n}`, run: r.label, case: c.case, png: a.png!, placement: c.placement })),
    ),
  );
  const jobs = items.flatMap((item) => OCR_MODELS.map((model) => ({ item, model })));
  const rows: OcrBakeRow[] = [];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const { item, model } = jobs[next++];
      const c = CASES.find((x) => x.id === item.case)!;
      const { read } = await ocrImage(readFileSync(join(process.cwd(), item.png)), { headline: c.brief.headline, cta: c.brief.cta }, c.priceText, item.placement, {
        model,
        fallback: false,
      });
      read.model = model;
      if (read.cost) charge({ run: opts.runId, kind: "ocr", model, what: item.id, usd: read.cost });
      rows.push({ item: item.id, model, read });
      opts.log(`${item.id} ${model.split("/").pop()}: ${read.error ? `error ${read.error.slice(0, 80)}` : `h${+read.headline.exact} c${+read.cta.exact}${read.price ? ` p${+read.price.exact}` : ""} band${+read.band}`} ${(read.ms / 1000).toFixed(1)} s`);
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  return { items, rows };
}

const verdict = (r: OcrRead) => `${+r.headline.exact}${+r.cta.exact}${r.price ? +r.price.exact : "-"}`;

export function ocrBakeoffReport(items: Item[], rows: OcrBakeRow[], seconds: number, header: string): { md: string; byModel: Record<string, OcrModelStats> } {
  const get = (item: string, model: string) => rows.find((r) => r.item === item && r.model === model)?.read;
  const byModel: Record<string, OcrModelStats> = {};
  for (const model of OCR_MODELS) {
    const reads = items.map((i) => ({ i, r: get(i.id, model), ref: get(i.id, REFERENCE) }));
    const both = reads.filter((x) => x.r && !x.r.error && x.ref && !x.ref.error);
    const ms = reads.filter((x) => x.r && !x.r.error).map((x) => x.r!.ms).sort((a, b) => a - b);
    const costs = reads.filter((x) => x.r?.cost != null).map((x) => x.r!.cost!);
    byModel[model] = {
      n: items.length,
      errors: reads.filter((x) => !x.r || x.r.error).length,
      compared: both.length,
      text: both.filter((x) => verdict(x.r!) === verdict(x.ref!)).length,
      band: both.filter((x) => x.r!.band === x.ref!.band).length,
      bothAgree: both.filter((x) => verdict(x.r!) === verdict(x.ref!) && x.r!.band === x.ref!.band).length,
      passRate: reads.filter((x) => x.r && !x.r.error && x.r.headline.exact && x.r.cta.exact && (x.r.price?.exact ?? true) && x.r.band && !x.r.extra?.length).length,
      p50: percentile(ms, 0.5),
      p90: percentile(ms, 0.9),
      costPerCheck: costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : null,
    };
  }
  const pc = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}% (${n}/${d})` : "n/a");
  const lines = [
    header,
    "",
    `${items.length} images, ${OCR_MODELS.length} models, no fallback, ${seconds}s wall. Agreement is per image against ${REFERENCE} read in this same run: the exact/not-exact verdicts on headline, CTA and price (text), and the in/out-of-band verdict (band).`,
    "",
    "| Model | Text agreement | Band agreement | Both | Passes all checks | Errors | p50 / p90 | Cost per check |",
    "|---|---|---|---|---|---|---|---|",
    ...OCR_MODELS.map((m) => {
      const s = byModel[m];
      return `| \`${m}\`${m === REFERENCE ? " (reference)" : ""} | ${pc(s.text, s.compared)} | ${pc(s.band, s.compared)} | ${pc(s.bothAgree, s.compared)} | ${pc(s.passRate, s.n)} | ${s.errors} | ${(s.p50 / 1000).toFixed(1)} / ${(s.p90 / 1000).toFixed(1)} s | ${s.costPerCheck === null ? "n/a" : `$${s.costPerCheck.toFixed(4)}`} |`;
    }),
    "",
    "## Disagreements",
    "",
    "| Image | Model | Model read | Sonnet read |",
    "|---|---|---|---|",
  ];
  const show = (r: OcrRead) =>
    `${verdict(r)} band ${+r.band}${r.outOfBand.length ? ` (${r.outOfBand.join(",")})` : ""}: H "${r.headline.text ?? ""}" · C "${r.cta.text ?? ""}"${r.price ? ` · P "${r.price.text ?? ""}"` : ""}`;
  for (const i of items) {
    const ref = get(i.id, REFERENCE);
    for (const m of OCR_MODELS.slice(1)) {
      const r = get(i.id, m);
      if (!r || !ref) continue;
      if (r.error || ref.error || verdict(r) !== verdict(ref) || r.band !== ref.band) {
        lines.push(`| \`${i.id}\` | ${m.split("/").pop()} | ${(r.error ? `error: ${r.error.slice(0, 80)}` : show(r)).replace(/\|/g, "\\|")} | ${(ref.error ? `error` : show(ref)).replace(/\|/g, "\\|")} |`);
      }
    }
  }
  lines.push("");
  return { md: lines.join("\n"), byModel };
}

export type OcrModelStats = {
  n: number;
  errors: number;
  compared: number;
  text: number;
  band: number;
  bothAgree: number;
  passRate: number;
  p50: number;
  p90: number;
  costPerCheck: number | null;
};
