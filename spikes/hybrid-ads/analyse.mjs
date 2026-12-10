// Numbers for docs/research/hybrid-ads.md (#264): cost and latency per ad,
// relight pixel change, cutouts. Writes out/analysis.md.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, readLog } from './lib.mjs';

const log = readLog();
const measures = JSON.parse(fs.readFileSync(path.join(OUT, 'measures.json'), 'utf8'));
const cut = JSON.parse(fs.readFileSync(path.join(OUT, 'cutouts/cutouts.json'), 'utf8'));
const stat = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { n: s.length, mean: s.reduce((a, b) => a + b, 0) / s.length, p50: q(0.5), max: s.at(-1) };
};
const f = (x, d = 3) => (x == null ? '-' : Number(x).toFixed(d));
const lines = ['# Hybrid ads spike: numbers', '', `Calls logged: ${log.length}. Total spend: $${f(log.reduce((a, r) => a + (r.cost || 0), 0), 2)}.`, ''];

// Last call per step+tag (re-runs replace earlier ones).
const last = new Map();
for (const r of log) last.set(`${r.step}|${r.tag}`, r);
const rows = [...last.values()];
const by = (step) => rows.filter((r) => r.step === step);
lines.push('## Per call', '', '| Step | n | mean $ | mean s | p50 s | max s |', '|---|---|---|---|---|---|');
for (const step of ['baseline', 'scene', 'relight', 'cutout']) {
  const rs = by(step);
  if (!rs.length) continue;
  const c = stat(rs.map((r) => r.cost || 0)), t = stat(rs.map((r) => r.ms / 1000));
  lines.push(`| ${step} | ${rs.length} | ${f(c.mean, 4)} | ${f(t.mean, 1)} | ${f(t.p50, 1)} | ${f(t.max, 1)} |`);
}

// Per hybrid ad: scene + relight (sequential) + cutout (once per product, local) + layout.
const ads = Object.entries(measures).map(([k, m]) => {
  const scene = last.get(`scene|${k}`), relight = last.get(`relight|${k}`);
  return { k, cost: (scene?.cost || 0) + (relight?.cost || 0), ms: (scene?.ms || 0) + (relight?.ms || 0) + (m.layout?.ms || 0), layoutMs: m.layout?.ms, d: m.relightDiff };
});
const hc = stat(ads.map((a) => a.cost)), ht = stat(ads.map((a) => a.ms / 1000));
const bc = stat(by('baseline').map((r) => r.cost)), bt = stat(by('baseline').map((r) => r.ms / 1000));
lines.push('', '## Per ad', '', '| Pipeline | image calls | mean $ | mean s (sequential) | p50 s |', '|---|---|---|---|---|');
lines.push(`| Today (Sunburst, text drawn by the model), before OCR | 1 | ${f(bc.mean, 4)} | ${f(bt.mean, 1)} | ${f(bt.p50, 1)} |`);
lines.push(`| Hybrid: scene + relight + layout | 2 | ${f(hc.mean, 4)} | ${f(ht.mean, 1)} | ${f(ht.p50, 1)} |`);
const sc = stat(by('scene').map((r) => r.cost)), st = stat(by('scene').map((r) => r.ms / 1000));
lines.push(`| Hybrid without the relight call | 1 | ${f(sc.mean, 4)} | ${f(st.mean, 1)} | ${f(st.p50, 1)} |`);
lines.push('', `Layout (Satori + resvg + sharp composite) per ad: mean ${f(stat(ads.map((a) => a.layoutMs)).mean, 0)} ms.`);

lines.push('', '## Relight edit: change inside the product mask', '', 'Mean absolute RGB difference (0-255) between the composite and the relit image, share of product pixels moved by more than 40 levels, the same mean outside the product (the scene), and the mean per-channel gain the final keeps.', '', '| Ad | product mean abs | product px > 40 | scene mean abs | gain R/G/B |', '|---|---|---|---|---|');
for (const a of ads) lines.push(`| ${a.k} | ${a.d.productMeanAbs} | ${a.d.productPctOver40}% | ${a.d.sceneMeanAbs} | ${a.d.colourGain.join(' / ')} |`);
const pm = stat(ads.map((a) => a.d.productMeanAbs)), pp = stat(ads.map((a) => a.d.productPctOver40)), sm = stat(ads.map((a) => a.d.sceneMeanAbs));
lines.push(`| **mean** | ${f(pm.mean, 1)} | ${f(pp.mean, 1)}% | ${f(sm.mean, 1)} | |`);

lines.push('', '## Cutouts', '', '| Product | method | ms | $ | opaque px | partial px | note |', '|---|---|---|---|---|---|---|');
for (const [p, ms] of Object.entries(cut))
  for (const [m, r] of Object.entries(ms))
    lines.push(`| ${p} | ${m} | ${r.ms ?? '-'} | ${r.cost ?? 0} | ${r.opaque ?? '-'} | ${r.partial ?? '-'} | ${r.error ? r.error : r.vsFlood ? `vs flood: mean abs ${r.vsFlood.meanAbsDiff}, ${r.vsFlood.pctOver40}% > 40` : ''} |`);

fs.writeFileSync(path.join(OUT, 'analysis.md'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
