// Image eval reports (#231): metrics per run, the markdown report, the
// summary row, and the self-contained HTML contact sheet (WebP thumbnails
// embedded as data URIs, so it opens from one local file).
import { existsSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { SAFE_BANDS, type AdPlacement } from "@/lib/placement";
import { percentile } from "../lib/summary";
import { CASES, type ImageCase } from "./cases";
import { referencePath, type CaseResult, type ImageAttempt, type OcrRead } from "./suite";

type Ratio = { n: number; d: number };
const ratio = (xs: boolean[]): Ratio => ({ n: xs.filter(Boolean).length, d: xs.length });
export const fmt = (r: Ratio) => (r.d ? `${Math.round((100 * r.n) / r.d)}% (${r.n}/${r.d})` : "n/a");

export function bestOf(r: CaseResult): ImageAttempt | undefined {
  return r.best !== null ? r.attempts[r.best] : undefined;
}

export function metrics(results: CaseResult[]) {
  const finals = results.map((r) => bestOf(r)?.ocr);
  const images = results.flatMap((r) => r.attempts.filter((a) => a.ok));
  const ms = images.map((a) => a.ms).sort((a, b) => a - b);
  const caseMs = results.map((r) => r.ms).sort((a, b) => a - b);
  const imageCost = images.reduce((s, a) => s + (a.cost ?? 0), 0);
  const ocrCost = results.flatMap((r) => r.attempts).reduce((s, a) => s + (a.ocr?.cost ?? 0), 0);
  const by = (f: (r: CaseResult) => boolean) => ratio(results.filter(f).map((r) => r.finalPass));
  const priced = finals.filter((o): o is OcrRead => !!o?.price);
  return {
    cases: results.length,
    pass: ratio(results.map((r) => r.finalPass)),
    firstPass: ratio(results.map((r) => r.firstPass)),
    retried: ratio(results.map((r) => r.attempts.length > 1)),
    headline: ratio(finals.map((o) => !!o?.headline.exact)),
    cta: ratio(finals.map((o) => !!o?.cta.exact)),
    price: ratio(priced.map((o) => !!o.price?.exact)),
    band: ratio(finals.map((o) => !!o?.band)),
    noExtra: ratio(finals.map((o) => !!o && !o.extra?.length)),
    website: by((r) => r.placement === "website" && r.kind === "generate"),
    instagram: by((r) => r.placement === "instagram"),
    edit: by((r) => r.kind === "edit"),
    failed: results.filter((r) => !bestOf(r)).length,
    images: images.length,
    p50: percentile(ms, 0.5),
    p90: percentile(ms, 0.9),
    caseP50: percentile(caseMs, 0.5),
    caseP90: percentile(caseMs, 0.9),
    imageCost,
    ocrCost,
    costPerImage: images.length ? imageCost / images.length : 0,
  };
}

export const SUMMARY_SECTION = "images";
export const SUMMARY_INTRO =
  "One row per `pnpm eval images` run (newest last), 1 run per case. `Pass` is every check on the image the job keeps: exact headline, CTA and price (when shown), inside the placement's band and, from #83, no extra text; `1st pass` the same on the first image, before the one retry. Latency is per image call; cost per image is what the Gateway billed (list price when it didn't say).";
export const SUMMARY_COLUMNS = ["Date", "Commit", "Model", "Prompts", "Cases", "Pass", "1st pass", "Headline", "CTA", "Price", "Band", "Website gen", "Instagram gen", "Edits", "Image p50 / p90", "Cost / image", "Spend (images + OCR)"];

export function summaryRow(results: CaseResult[], meta: { date: string; sha: string; model: string; prompt: string; scope: string }): string[] {
  const m = metrics(results);
  return [
    meta.date,
    `\`${meta.sha}\``,
    `\`${meta.model}\``,
    meta.prompt,
    meta.scope,
    fmt(m.pass),
    fmt(m.firstPass),
    fmt(m.headline),
    fmt(m.cta),
    fmt(m.price),
    fmt(m.band),
    fmt(m.website),
    fmt(m.instagram),
    fmt(m.edit),
    `${(m.p50 / 1000).toFixed(1)} / ${(m.p90 / 1000).toFixed(1)} s`,
    `$${m.costPerImage.toFixed(3)}`,
    `$${m.imageCost.toFixed(2)} + $${m.ocrCost.toFixed(2)}`,
  ];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const mdCell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

export function imageReport(results: CaseResult[], row: string[], seconds: number, extra = ""): string {
  const m = metrics(results);
  const lines = [
    `# Eval \`images\`: ${row[0]}, commit ${row[1]}`,
    "",
    `Model ${row[2]}; prompts ${row[3]}; ${row[4]}; 1 run per case. ${seconds}s wall, ${m.images} images, ${m.failed} cases with no image. Image calls p50 ${(m.p50 / 1000).toFixed(1)} s, p90 ${(m.p90 / 1000).toFixed(1)} s; whole case (draw, check, retry) p50 ${(m.caseP50 / 1000).toFixed(0)} s, p90 ${(m.caseP90 / 1000).toFixed(0)} s. Images $${m.imageCost.toFixed(3)} ($${m.costPerImage.toFixed(3)} per image), OCR $${m.ocrCost.toFixed(3)}.`,
    "",
    "| Metric | Result |",
    "|---|---|",
    `| Pass (kept image: headline, CTA, price, band, no extra text) | ${fmt(m.pass)} |`,
    `| First-pass | ${fmt(m.firstPass)} |`,
    `| Needed the retry | ${fmt(m.retried)} |`,
    `| Headline exact | ${fmt(m.headline)} |`,
    `| CTA exact | ${fmt(m.cta)} |`,
    `| Price exact (cases with a price) | ${fmt(m.price)} |`,
    `| Inside the placement's band | ${fmt(m.band)} |`,
    `| No extra text (#83) | ${fmt(m.noExtra)} |`,
    `| Website generates | ${fmt(m.website)} |`,
    `| Instagram generates | ${fmt(m.instagram)} |`,
    `| Edits | ${fmt(m.edit)} |`,
    "",
    "## Cases",
    "",
    "| Case | Placement | Images | 1st | Final | Headline | CTA | Price | Band | Image s | Cost | Notes |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
  ];
  for (const r of results) {
    const a = bestOf(r);
    const o = a?.ocr;
    const mark = (b: boolean | undefined) => (b === undefined ? "–" : b ? "✓" : "✗");
    const notes = [
      r.error,
      ...r.attempts.filter((x) => x.error).map((x) => `#${x.n}: ${x.error}`),
      o && !o.headline.exact ? `headline read "${o.headline.text ?? "(none)"}"` : null,
      o && !o.cta.exact ? `CTA read "${o.cta.text ?? "(none)"}"` : null,
      o?.price && !o.price.exact ? `price read "${o.price.text ?? "(none)"}"` : null,
      o && !o.band ? `out of band: ${o.outOfBand.join(", ")}` : null,
      o?.extra?.length ? `extra text: ${o.extra.map((x) => `"${x}"`).join(", ")}` : null,
      ...r.attempts.filter((x, i) => i !== r.best && x.ocr?.problems.length).map((x) => `#${x.n} problems: ${x.ocr!.problems.join("; ")}`),
      r.changeOutsideText !== undefined ? `${(100 * r.changeOutsideText).toFixed(1)}% pixels changed outside the text` : null,
    ].filter(Boolean);
    lines.push(
      `| \`${r.case}\` | ${r.placement} | ${r.attempts.length} | ${mark(r.firstPass)} | ${mark(r.finalPass)} | ${mark(o?.headline.exact)} | ${mark(o?.cta.exact)} | ${o?.price ? mark(o.price.exact) : "–"} | ${mark(o?.band)} | ${r.attempts.map((x) => (x.ms / 1000).toFixed(0)).join(" + ")} | ${r.attempts.reduce((s, x) => s + (x.cost ?? 0), 0).toFixed(3)} | ${mdCell(notes.join("; "))} |`,
    );
  }
  if (extra) lines.push("", extra);
  lines.push("");
  return lines.join("\n");
}

// --- Contact sheet -------------------------------------------------------------

const thumbs = new Map<string, Promise<string | null>>();
/** A WebP data URI of a local image, 432 px wide (about 30-60 KB). */
function thumb(rel: string, width = 432): Promise<string | null> {
  const key = `${rel}@${width}`;
  if (!thumbs.has(key)) {
    const path = rel.startsWith("/") ? rel : join(process.cwd(), rel);
    thumbs.set(
      key,
      existsSync(path)
        ? sharp(path)
            .resize({ width })
            .webp({ quality: 70 })
            .toBuffer()
            .then((b) => `data:image/webp;base64,${b.toString("base64")}`)
        : Promise.resolve(null),
    );
  }
  return thumbs.get(key)!;
}

export type SheetColumn = { label: string; results: CaseResult[] };

const badge = (ok: boolean | undefined, label: string) =>
  `<span class="b ${ok === undefined ? "na" : ok ? "ok" : "no"}">${esc(label)} ${ok === undefined ? "–" : ok ? "✓" : "✗"}</span>`;

function overlay(placement: AdPlacement, texts: OcrRead["texts"] | undefined): string {
  const b = SAFE_BANDS[placement];
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const shade = [
    `<div class="sh" style="left:0;right:0;top:0;height:${pct(b.top)}"></div>`,
    `<div class="sh" style="left:0;right:0;bottom:0;height:${pct(b.bottom)}"></div>`,
    `<div class="sh" style="left:0;top:${pct(b.top)};bottom:${pct(b.bottom)};width:${pct(b.side)}"></div>`,
    `<div class="sh" style="right:0;top:${pct(b.top)};bottom:${pct(b.bottom)};width:${pct(b.side)}"></div>`,
    b.rail ? `<div class="sh" style="left:${pct(b.rail.x)};right:${pct(b.side)};top:${pct(b.rail.y)};bottom:${pct(b.bottom)}"></div>` : "",
  ].join("");
  const boxes = (texts ?? [])
    .map(
      (t) =>
        `<div class="bx" title="${esc(t.role)}: ${esc(t.text)}" style="left:${t.xLeftPct}%;top:${t.yTopPct}%;width:${Math.max(0, t.xRightPct - t.xLeftPct)}%;height:${Math.max(0, t.yBottomPct - t.yTopPct)}%"></div>`,
    )
    .join("");
  return `<div class="ov band">${shade}</div><div class="ov boxes">${boxes}</div>`;
}

async function cell(r: CaseResult | undefined, expected: { headline: string; cta: string; price: string | null }): Promise<string> {
  if (!r) return `<td class="empty">not run</td>`;
  const a = bestOf(r);
  const o = a?.ocr;
  const img = a?.png ? await thumb(a.png) : null;
  const other = r.attempts.length > 1 ? r.attempts.find((x, i) => i !== r.best && x.png) : undefined;
  const otherImg = other?.png ? await thumb(other.png, 160) : null;
  const src = r.source ? await thumb(r.source.png, 160) : null;
  const read = (label: string, exp: string | null, got: { text: string | null; exact: boolean } | null | undefined) =>
    exp === null
      ? ""
      : `<tr><th>${label}</th><td>${esc(exp)}</td><td class="${got?.exact ? "ok" : "no"}">${got ? esc(got.text ?? "(none)") : "–"}</td></tr>`;
  const imageCost = r.attempts.reduce((s, x) => s + (x.cost ?? 0), 0);
  return `<td>
  <div class="head">${badge(r.finalPass, "pass")} ${badge(r.firstPass, "1st")} ${r.attempts.length > 1 ? `<span class="b na">retried</span>` : ""}</div>
  ${img ? `<div class="frame">${`<img src="${img}" alt="">`}${overlay(r.placement, o?.texts)}</div>` : `<div class="frame missing">${esc(r.error ?? r.attempts.find((x) => x.error)?.error ?? "no image")}</div>`}
  <div class="checks">${o ? [badge(o.headline.exact, "headline"), badge(o.cta.exact, "CTA"), o.price ? badge(o.price.exact, "price") : "", badge(o.band, "band"), o.extra?.length ? badge(false, "extra text") : ""].join(" ") : ""}</div>
  ${o ? `<table class="txt"><tr><th></th><th>expected</th><th>OCR</th></tr>${read("H", expected.headline, o.headline)}${read("CTA", expected.cta, o.cta)}${read("Price", expected.price, o.price)}</table>` : ""}
  ${o && !o.band ? `<p class="why">out of band: ${esc(o.outOfBand.join(", "))}</p>` : ""}
  <p class="meta">${r.attempts.map((x) => `${(x.ms / 1000).toFixed(0)} s`).join(" + ")} · $${imageCost.toFixed(3)}${o?.cost ? ` + OCR $${o.cost.toFixed(3)}` : ""}${r.changeOutsideText !== undefined ? ` · ${(100 * r.changeOutsideText).toFixed(1)}% changed outside text` : ""}</p>
  ${src || otherImg ? `<div class="mini">${src ? `<figure><img src="${src}" alt=""><figcaption>source (${esc(r.source!.model.split("/").pop()!)})</figcaption></figure>` : ""}${otherImg ? `<figure><img src="${otherImg}" alt=""><figcaption>other attempt (#${other!.n}${other!.pass ? ", pass" : ""})</figcaption></figure>` : ""}</div>` : ""}
</td>`;
}

export async function contactSheet(title: string, subtitle: string, columns: SheetColumn[], cases: ImageCase[] = CASES): Promise<string> {
  const rows: string[] = [];
  for (const c of cases) {
    const exp = { headline: c.brief.headline, cta: c.brief.cta, price: c.priceText };
    const ref = c.kind === "generate" ? await thumb(referencePath(c.id), 200) : null;
    const left = `<th class="case"><div class="id">${esc(c.id)}</div><span class="pl ${c.placement}">${c.placement}</span> <span class="b na">${c.kind}</span>
      ${ref ? `<img class="ref" src="${ref}" alt="packshot">` : ""}
      <p class="note">${esc(c.note)}</p>
      ${c.kind === "edit" ? `<p class="note"><b>Instruction:</b> ${esc(c.instruction)}</p><p class="note">Source: ${esc(c.source)}</p>` : `<p class="note">${c.rules.length ? `<b>Rules:</b> ${esc(c.rules.join("; "))}` : ""}</p>`}
    </th>`;
    const cells = await Promise.all(columns.map((col) => cell(col.results.find((r) => r.case === c.id), exp)));
    rows.push(`<tr>${left}${cells.join("")}</tr>`);
  }
  const head = columns
    .map((col) => {
      const m = metrics(col.results);
      return `<th class="col">${esc(col.label)}<div class="sum">pass ${fmt(m.pass)} · 1st ${fmt(m.firstPass)}<br>p50 ${(m.p50 / 1000).toFixed(0)} s · $${m.costPerImage.toFixed(3)}/image</div></th>`;
    })
    .join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
:root{--bg:#fafaf9;--fg:#1c1917;--mut:#78716c;--line:#e7e5e4;--ok:#15803d;--okbg:#dcfce7;--no:#b91c1c;--nobg:#fee2e2;--card:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#0c0a09;--fg:#f5f5f4;--mut:#a8a29e;--line:#292524;--ok:#4ade80;--okbg:#14532d;--no:#f87171;--nobg:#450a0a;--card:#1c1917}}
body{margin:0;padding:16px;background:var(--bg);color:var(--fg);font:13px/1.4 system-ui,sans-serif}
h1{font-size:18px;margin:0 0 4px} .sub{color:var(--mut);margin:0 0 12px;max-width:1100px}
.bar{position:sticky;top:0;background:var(--bg);padding:8px 0;z-index:5;display:flex;gap:16px;border-bottom:1px solid var(--line);margin-bottom:8px}
table.sheet{border-collapse:collapse} .sheet>tbody>tr>td,.sheet>tbody>tr>th,.sheet>thead>tr>th{border-bottom:1px solid var(--line);padding:10px;vertical-align:top;text-align:left}
th.col{font-size:14px} .sum{font-weight:400;color:var(--mut);font-size:12px}
th.case{width:210px;font-weight:400} .id{font-weight:600;font-family:ui-monospace,monospace;font-size:12px;margin-bottom:4px}
.ref{display:block;width:120px;margin:8px 0;border:1px solid var(--line);background:#fff} .note{color:var(--mut);margin:4px 0}
.pl{display:inline-block;padding:1px 6px;border-radius:99px;font-size:11px;font-weight:600;color:#fff} .pl.website{background:#2563eb} .pl.instagram{background:#c026d3}
.b{display:inline-block;padding:1px 6px;border-radius:4px;font-size:11px;margin:1px 0} .b.ok{background:var(--okbg);color:var(--ok)} .b.no{background:var(--nobg);color:var(--no)} .b.na{background:var(--line);color:var(--mut)}
td{width:300px} .frame{position:relative;width:288px;aspect-ratio:9/16;margin:6px 0;background:var(--line);overflow:hidden;border-radius:4px} .frame img{width:100%;height:100%;object-fit:cover;display:block}
.frame.missing{display:flex;align-items:center;justify-content:center;padding:12px;color:var(--no);box-sizing:border-box}
.ov{position:absolute;inset:0;display:none;pointer-events:none} .sh{position:absolute;background:rgba(220,38,38,.35)} .bx{position:absolute;outline:2px solid #facc15}
body.show-band .ov.band{display:block} body.show-boxes .ov.boxes{display:block}
.txt{border-collapse:collapse;width:288px;margin-top:4px} .txt th,.txt td{border:1px solid var(--line);padding:2px 4px;font-size:11px;text-align:left;vertical-align:top} .txt td.ok{color:var(--ok)} .txt td.no{color:var(--no);font-weight:600}
.why{color:var(--no);margin:4px 0;font-size:11px} .meta{color:var(--mut);margin:4px 0;font-size:11px}
.mini{display:flex;gap:6px} .mini figure{margin:0} .mini img{width:80px;border:1px solid var(--line)} .mini figcaption{font-size:10px;color:var(--mut);width:80px}
.empty{color:var(--mut)}
</style></head>
<body class="show-band">
<h1>${esc(title)}</h1><p class="sub">${esc(subtitle)}</p>
<div class="bar"><label><input type="checkbox" checked onchange="document.body.classList.toggle('show-band',this.checked)"> Safe-band overlay (placement-aware: red = where text must not go)</label>
<label><input type="checkbox" onchange="document.body.classList.toggle('show-boxes',this.checked)"> OCR text boxes</label></div>
<div style="overflow-x:auto"><table class="sheet"><thead><tr><th>Case</th>${head}</tr></thead><tbody>
${rows.join("\n")}
</tbody></table></div>
</body></html>`;
}
