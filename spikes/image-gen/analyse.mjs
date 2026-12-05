// Prints the rate tables used in docs/research/image-gen.md. Usage: node analyse.mjs
import fs from 'node:fs';
import path from 'node:path';
import { OUT, readResults, MODELS } from './lib.mjs';

const rows = readResults().filter((r) => !r.error);
const load = (f, d) => (fs.existsSync(path.join(OUT, f)) ? JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')) : d);
const vision = load('vision.json', {});
const edits = load('edit-measures.json', []);
const shorts = Object.values(MODELS).map((m) => m.short);
const rate = (xs) => (xs.length ? `${xs.filter(Boolean).length}/${xs.length}` : '-');
const med = (xs) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : null;
};
const sel = (m, f) => rows.filter((r) => r.short === m && f(r));
const zs = (m, f, zone) => sel(m, f).map((r) => r.zoneStats[zone]);

console.log('\n## Zone clean (edge density < 0.03): B upper | B mid | C upper | C mid | M upper || median edge density B upper | B mid | C upper | C mid');
for (const m of shorts) {
  const bu = zs(m, (r) => r.arm === 'B' && r.zone === 'upper', 'upper');
  const bm = zs(m, (r) => r.arm === 'B' && r.zone === 'mid', 'mid');
  const cu = zs(m, (r) => r.arm === 'C', 'upper');
  const cm = zs(m, (r) => r.arm === 'C', 'mid');
  const mu = zs(m, (r) => r.arm === 'M', 'upper');
  const c = (a) => rate(a.map((s) => s.clean));
  const e = (a) => med(a.map((s) => s.edgeDensity));
  console.log(`| ${m} | ${c(bu)} | ${c(bm)} | ${c(cu)} | ${c(cm)} | ${c(mu)} || ${e(bu)} | ${e(bm)} | ${e(cu)} | ${e(cm)} |`);
}

const judge = load('zone-judge.json', {});
console.log('\n## Vision judge per zone (clean / intruded / cluttered / panel): B upper | B mid | C upper | C mid | M upper || usable = clean+intruded, B both zones');
for (const m of shorts) {
  const j = (f, zone) => sel(m, f).map((r) => judge[`${r.file}#${zone}`]?.zone).filter(Boolean);
  const fmt = (a) => ['clean', 'intruded', 'cluttered', 'panel'].map((k) => a.filter((x) => x === k).length).join('/') + ` (n=${a.length})`;
  const bu = j((r) => r.arm === 'B' && r.zone === 'upper', 'upper'), bm = j((r) => r.arm === 'B' && r.zone === 'mid', 'mid');
  const both = [...bu, ...bm];
  console.log(`| ${m} | ${fmt(bu)} | ${fmt(bm)} | ${fmt(j((r) => r.arm === 'C', 'upper'))} | ${fmt(j((r) => r.arm === 'C', 'mid'))} | ${fmt(j((r) => r.arm === 'M', 'upper'))} || clean ${both.filter((x) => x === 'clean').length}/${both.length}, usable ${both.filter((x) => x === 'clean' || x === 'intruded').length}/${both.length}, panel ${both.filter((x) => x === 'panel').length}/${both.length} |`);
}
const allB = rows.filter((r) => r.arm === 'B').map((r) => ({ e: r.zoneStats[r.zone].clean, j: judge[`${r.file}#${r.zone}`]?.zone })).filter((x) => x.j);
console.log(`\nAgreement, edge metric "clean" vs judge: metric clean & judge clean ${allB.filter((x) => x.e && x.j === 'clean').length}, metric clean & judge panel ${allB.filter((x) => x.e && x.j === 'panel').length}, metric clean & judge intruded/cluttered ${allB.filter((x) => x.e && (x.j === 'intruded' || x.j === 'cluttered')).length}, metric not clean & judge clean ${allB.filter((x) => !x.e && x.j === 'clean').length}, n=${allB.length}`);

console.log('\n## Scrim applied by the compositor: B | C');
for (const m of shorts) {
  const t = (f) => sel(m, f).flatMap((r) => Object.values(r.composites || {}).map((c) => c.treatment.scrim));
  console.log(`| ${m} | ${rate(t((r) => r.arm === 'B'))} | ${rate(t((r) => r.arm === 'C'))} |`);
}

console.log('\n## Arm A text (incl. smoke): headline strict | CTA strict | both strict | headline loose | in safe zone | extra text');
for (const m of shorts) {
  const v = sel(m, (r) => r.arm === 'A').map((r) => vision[r.file]).filter(Boolean);
  console.log(`| ${m} | ${rate(v.map((x) => x.headline.strict))} | ${rate(v.map((x) => x.cta.strict))} | ${rate(v.map((x) => x.headline.strict && x.cta.strict))} | ${rate(v.map((x) => x.headline.loose))} | ${rate(v.map((x) => x.inSafeZone))} | ${rate(v.map((x) => x.extra.length > 0))} |`);
}

console.log('\n## Unwanted text in text-free images (B, C, M raw)');
for (const m of shorts) {
  const v = sel(m, (r) => ['B', 'C', 'M'].includes(r.arm)).map((r) => vision[r.file]).filter(Boolean);
  console.log(`| ${m} | ${rate(v.map((x) => x.anyText))} |`);
}

console.log('\n## Latency (s) and logged cost per generated image');
for (const m of shorts) {
  const g = sel(m, (r) => ['A', 'B', 'C', 'M'].includes(r.arm));
  const e = sel(m, (r) => ['A-edit', 'V-edit'].includes(r.arm));
  const lat = g.map((r) => r.latencyMs);
  console.log(`| ${m} | p50 ${(med(lat) / 1000).toFixed(1)} | range ${(Math.min(...lat) / 1000).toFixed(1)}-${(Math.max(...lat) / 1000).toFixed(1)} | $${(g.reduce((s, r) => s + r.cost, 0) / g.length).toFixed(4)} | edit p50 ${e.length ? (med(e.map((r) => r.latencyMs)) / 1000).toFixed(1) : '-'} | native ${[...new Set(g.map((r) => r.native))].join(',')} | with warnings ${g.filter((r) => r.warnings?.length).length}/${g.length} |`);
}

const fid = load('fidelity.json', {});
console.log('\n## Product fidelity (vision judge vs packshot), faithful / minor / wrong: A | B+C | M (3 refs) | edits || wrong by product leopard | matcha | sienna');
for (const m of shorts) {
  const f = (pred) => sel(m, pred).map((r) => fid[r.file]?.verdict).filter(Boolean);
  const fmt = (a) => ['faithful', 'minor', 'wrong'].map((k) => a.filter((x) => x === k).length).join('/') + ` (n=${a.length})`;
  const wrong = (h) => rate(f((r) => r.handle === h && ['A', 'B', 'C', 'M'].includes(r.arm)).map((x) => x === 'wrong'));
  console.log(`| ${m} | ${fmt(f((r) => r.arm === 'A'))} | ${fmt(f((r) => r.arm === 'B' || r.arm === 'C'))} | ${fmt(f((r) => r.arm === 'M'))} | ${fmt(f((r) => ['A-edit', 'V-edit', 'V-reprompt'].includes(r.arm)))} || ${wrong('leopard')} | ${wrong('matcha-green')} | ${wrong('sienna-sketches')} |`);
}
// Same product, same zone, same prompt: 1 packshot (B upper) vs 3 refs (M upper), runs 1-2 only.
const pair = (arm) => rows.filter((r) => r.arm === arm && (arm === 'M' || r.zone === 'upper') && r.run <= 2).map((r) => fid[r.file]?.verdict).filter(Boolean);
const share = (a) => `faithful ${a.filter((x) => x === 'faithful').length}/${a.length}, wrong ${a.filter((x) => x === 'wrong').length}/${a.length}`;
console.log(`\n1 ref (B upper r1-2): ${share(pair('B'))} | 3 refs (M upper r1-2): ${share(pair('M'))}`);

console.log('\n## Edits');
for (const m of shorts) {
  const av = sel(m, (r) => r.arm === 'A-edit').map((r) => vision[r.file]).filter(Boolean);
  const meas = (suffix) => edits.filter((e) => e.id.startsWith(m + '/') && e.id.endsWith(suffix));
  const be = sel(m, (r) => r.arm === 'B-edit');
  const clean = (arm) => rate(sel(m, (r) => r.arm === arm).map((r) => r.zoneStats.upper.clean));
  console.log(`| ${m} | A new headline exact ${rate(av.map((x) => x.headline.strict))} | A CTA kept ${rate(av.map((x) => x.cta.strict))} | A change outside headline ${meas('A-r1-textedit').map((e) => e.outsideHeadline).join(', ')} | B re-render ms ${be.map((r) => r.latencyMs).join(', ')} | V-edit warmth ${meas('V-edit').map((e) => e.warmth).join(', ')} change ${meas('V-edit').map((e) => e.whole).join(', ')} zone clean ${clean('V-edit')} | V-reprompt warmth ${meas('V-reprompt').map((e) => e.warmth).join(', ')} change ${meas('V-reprompt').map((e) => e.whole).join(', ')} zone clean ${clean('V-reprompt')} |`);
}
