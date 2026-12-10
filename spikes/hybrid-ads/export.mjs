// Export (#264): JPEG copies of the cached scenes, the relight comparison
// montage, and the blind sheet (sheet.html, next to this file).
// node export.mjs
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { OUT, CACHE, HERE } from './lib.mjs';
import { BRIEFS, TEMPLATES } from './briefs.mjs';

// 1. Scenes as the model returned them (text-free, product-free).
fs.mkdirSync(path.join(OUT, 'scenes'), { recursive: true });
for (const f of fs.readdirSync(path.join(CACHE, 'scenes')))
  await sharp(path.join(CACHE, 'scenes', f)).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, 'scenes', f.replace('.png', '.jpg')));

// 2. Relight montage: composite (code shadow) | relit by the model | relit + real product put back.
const rows = [];
for (const bk of Object.keys(BRIEFS))
  for (const t of Object.keys(TEMPLATES)) {
    const tiles = await Promise.all(['comp', 'relit', 'final'].map((v) => sharp(path.join(CACHE, 'photos', `${bk}-${t}.${v}.png`)).resize({ width: 360, height: 640, fit: 'contain', background: '#444' }).toBuffer()));
    rows.push(tiles);
  }
await sharp({ create: { width: 3 * 364, height: rows.length * 644, channels: 3, background: '#222' } })
  .composite(rows.flatMap((r, i) => r.map((input, j) => ({ input, left: j * 364, top: i * 644 }))))
  .jpeg({ quality: 78, mozjpeg: true })
  .toFile(path.join(OUT, 'relight-compare.jpg'));

// 3. Blind sheet: per brief, 2 baseline + 4 hybrid ads in a fixed shuffled order.
function rng(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const rand = rng(264);
const sections = Object.keys(BRIEFS).map((bk) => {
  const items = [
    ...[1, 2].map((r) => ({ src: `out/baseline/${bk}-r${r}.jpg`, kind: 'baseline', label: `Today's pipeline, run ${r}` })),
    ...Object.keys(TEMPLATES).map((t) => ({ src: `out/ads/${bk}-${t}.jpg`, kind: 'hybrid', label: `Hybrid: ${TEMPLATES[t].label}` })),
  ];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return { bk, brief: BRIEFS[bk], items };
});
const key = Object.fromEntries(sections.flatMap((s) => s.items.map((it, i) => [`${s.bk}-${i + 1}`, it])));

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Blind ad sheet</title>
<style>
:root { --bg:#f6f4ef; --fg:#1d1c19; --muted:#6c675d; --card:#fff; --line:#e3ddd2; --yes:#1f8a4c; --no:#b4372c; }
@media (prefers-color-scheme: dark) { :root { --bg:#161513; --fg:#eeeae2; --muted:#a39d91; --card:#22201d; --line:#3a3631; --yes:#4cc27e; --no:#e06a5f; } }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--fg); font:16px/1.45 system-ui, -apple-system, sans-serif; }
main { max-width: 1400px; margin: 0 auto; padding: 32px 16px 80px; }
h1 { font-size: 26px; margin: 0 0 6px; }
h2 { font-size: 19px; margin: 40px 0 4px; }
p.lead, .meta { color: var(--muted); max-width: 820px; }
.grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; margin-top: 14px; }
.ad { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 8px; display:flex; flex-direction:column; gap:8px; }
.ad img { width:100%; aspect-ratio: 9/16; object-fit: cover; border-radius: 6px; cursor: zoom-in; display:block; }
.row { display:flex; gap:6px; align-items:center; }
.num { font-weight: 700; width: 28px; }
button { font: inherit; font-size: 14px; border:1px solid var(--line); background: transparent; color: var(--fg); border-radius: 999px; padding: 4px 10px; cursor:pointer; }
button.on.yes { background: var(--yes); border-color: var(--yes); color:#fff; }
button.on.no { background: var(--no); border-color: var(--no); color:#fff; }
button.on.best { background: var(--fg); color: var(--bg); }
.reveal { display:none; font-size: 13px; color: var(--muted); }
body.revealed .reveal { display:block; }
body.revealed .ad.baseline { outline: 3px solid #c9a227; }
.bar { position: sticky; bottom: 0; background: var(--bg); border-top: 1px solid var(--line); padding: 12px 16px; display:flex; gap:10px; flex-wrap: wrap; align-items:center; justify-content:center; }
#tally { color: var(--muted); }
dialog { border:none; padding:0; background:transparent; max-width: 96vw; }
dialog img { max-height: 92vh; max-width: 96vw; display:block; border-radius: 8px; }
dialog::backdrop { background: rgba(0,0,0,.8); }
</style></head>
<body><main>
<h1>Which ads would you run?</h1>
<p class="lead">Three Loopy briefs, six ads each, in a shuffled order. Some come from today's pipeline and some from the hybrid spike (#264); the labels are hidden. For each ad mark <b>Run</b> or <b>Don't run</b>, and pick one <b>Best</b> per brief. Click an ad to see it full size. Press <b>Reveal</b> only when you're done. Your marks are kept in this browser.</p>
${sections
  .map(
    (s) => `<h2>${s.bk === 'gingerbread' ? 'Gingerbread Lane' : s.bk === 'java' ? 'Java Dots' : 'Sand Dollar Checkered'}: “${s.brief.headline.replace(/ /g, ' ')}”</h2>
<div class="meta">${s.brief.placement === 'instagram' ? 'Instagram Stories / Reels placement' : 'Website placement'} · CTA “${s.brief.cta}”${s.brief.price ? ` · ${s.brief.price}` : ''}</div>
<div class="grid">${s.items
      .map(
        (it, i) => `<div class="ad ${it.kind}" data-id="${s.bk}-${i + 1}" data-brief="${s.bk}"><img src="${it.src}" alt="Ad ${i + 1}" loading="lazy">
<div class="row"><span class="num">${i + 1}</span><button class="yes" data-v="yes">Run</button><button class="no" data-v="no">Don't run</button><button class="best" data-v="best">Best</button></div>
<div class="reveal">${it.label}</div></div>`,
      )
      .join('')}</div>`,
  )
  .join('\n')}
</main>
<div class="bar"><span id="tally"></span><button id="copy">Copy my marks</button><button id="reveal">Reveal</button><button id="reset">Clear</button></div>
<dialog id="zoom"><img alt=""></dialog>
<script>
const KEY = ${JSON.stringify(Object.fromEntries(Object.entries(key).map(([k, v]) => [k, v.kind])))};
const LABEL = ${JSON.stringify(Object.fromEntries(Object.entries(key).map(([k, v]) => [k, v.label])))};
const store = { get() { try { return JSON.parse(localStorage.getItem('hybrid-sheet') || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem('hybrid-sheet', JSON.stringify(v)); } catch {} } };
let marks = store.get();
function paint() {
  document.querySelectorAll('.ad').forEach((ad) => {
    const m = marks[ad.dataset.id] || {};
    ad.querySelector('.yes').classList.toggle('on', m.run === 'yes');
    ad.querySelector('.no').classList.toggle('on', m.run === 'no');
    ad.querySelector('.best').classList.toggle('on', !!m.best);
  });
  const n = Object.values(marks).filter((m) => m.run).length;
  let t = n + ' of 18 marked';
  if (document.body.classList.contains('revealed')) {
    const c = { baseline: [0, 0, 0], hybrid: [0, 0, 0] };
    for (const [id, m] of Object.entries(marks)) { const k = KEY[id]; if (m.run) c[k][1]++; if (m.run === 'yes') c[k][0]++; if (m.best) c[k][2]++; }
    t += ' · today: ' + c.baseline[0] + '/' + c.baseline[1] + ' run, ' + c.baseline[2] + ' best · hybrid: ' + c.hybrid[0] + '/' + c.hybrid[1] + ' run, ' + c.hybrid[2] + ' best';
  }
  document.getElementById('tally').textContent = t;
}
document.querySelectorAll('.ad button').forEach((b) => b.addEventListener('click', () => {
  const ad = b.closest('.ad'), id = ad.dataset.id, v = b.dataset.v;
  const m = (marks[id] ||= {});
  if (v === 'best') {
    const was = m.best;
    document.querySelectorAll('.ad[data-brief="' + ad.dataset.brief + '"]').forEach((o) => { if (marks[o.dataset.id]) marks[o.dataset.id].best = false; });
    m.best = !was;
  } else m.run = m.run === v ? undefined : v;
  store.set(marks); paint();
}));
document.querySelectorAll('.ad img').forEach((img) => img.addEventListener('click', () => { const d = document.getElementById('zoom'); d.querySelector('img').src = img.src; d.showModal(); }));
document.getElementById('zoom').addEventListener('click', (e) => e.currentTarget.close());
document.getElementById('reveal').addEventListener('click', () => { document.body.classList.toggle('revealed'); paint(); });
document.getElementById('reset').addEventListener('click', () => { marks = {}; store.set(marks); paint(); });
document.getElementById('copy').addEventListener('click', async () => {
  const lines = Object.keys(KEY).map((id) => { const m = marks[id] || {}; return id + ': ' + (m.run || '-') + (m.best ? ' BEST' : ''); });
  try { await navigator.clipboard.writeText(lines.join('\\n')); document.getElementById('copy').textContent = 'Copied'; } catch { alert(lines.join('\\n')); }
});
paint();
</script></body></html>
`;
fs.writeFileSync(path.join(HERE, 'sheet.html'), html);
fs.writeFileSync(path.join(OUT, 'sheet-key.json'), JSON.stringify(key, null, 2));
console.log('wrote sheet.html, out/sheet-key.json, out/relight-compare.jpg, out/scenes/*.jpg');
