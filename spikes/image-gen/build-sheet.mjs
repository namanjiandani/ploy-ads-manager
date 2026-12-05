// Builds contact-sheet.html from out/results.jsonl, out/vision.json and out/edit-measures.json.
// Usage: node build-sheet.mjs
import fs from 'node:fs';
import path from 'node:path';
import { HERE, OUT, readResults, ZONES } from './lib.mjs';
import { BRIEFS } from './briefs.mjs';

const rows = readResults().filter((r) => !r.error);
const okIds = new Set(rows.map((r) => r.id));
const errors = readResults().filter((r) => r.error && !okIds.has(r.id));
const vision = fs.existsSync(path.join(OUT, 'vision.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'vision.json'), 'utf8')) : {};
const edits = fs.existsSync(path.join(OUT, 'edit-measures.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'edit-measures.json'), 'utf8')) : [];
const judge = fs.existsSync(path.join(OUT, 'zone-judge.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'zone-judge.json'), 'utf8')) : {};
const fidelity = fs.existsSync(path.join(OUT, 'fidelity.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'fidelity.json'), 'utf8')) : {};
const editById = Object.fromEntries(edits.map((e) => [e.id, e]));

// One card per scorable final image. B/C/M/V cards show the composited ad; A cards show the raw output.
const cards = [];
for (const r of rows) {
  const v = vision[r.file];
  const base = {
    product: r.handle, model: r.short, arm: r.arm, run: r.run, latencyMs: r.latencyMs, cost: r.cost, raw: 'out/' + r.file,
    native: r.native, cropped: r.cropped, warnings: r.warnings?.length ? r.warnings : null, refs: r.refsMode, refCount: r.refCount,
    rawHasText: v ? v.anyText : null, fidelity: fidelity[r.file] || null, rawTexts: v ? (v.ocr.texts || []).map((t) => t.text) : null,
  };
  if (r.arm === 'A' || r.arm === 'A-edit') {
    cards.push({
      ...base, id: r.id, img: 'out/' + r.file, zone: null,
      check: v ? { headline: v.headline, cta: v.cta, extra: v.extra, inSafeZone: v.inSafeZone } : null,
      edit: editById[r.id] || null, input: r.inputFile ? 'out/' + r.inputFile : null,
    });
  } else if (r.arm === 'B-edit') {
    cards.push({ ...base, id: r.id, img: 'out/' + r.file, zone: 'upper', rerenderMs: r.latencyMs, treatment: r.treatment, input: 'out/' + r.inputFile });
  } else {
    for (const [z, c] of Object.entries(r.composites || {})) {
      cards.push({
        ...base, id: `${r.id}#${z}`, img: 'out/' + c.file, zone: z, compositeMs: c.ms, treatment: c.treatment,
        zoneStats: r.zoneStats?.[z], judge: judge[`${r.file}#${z}`] || null, edit: editById[r.id] || null, input: r.inputFile ? 'out/' + r.inputFile : null,
      });
    }
  }
}

const data = { cards, briefs: BRIEFS, zones: ZONES, errors: errors.map((e) => ({ id: e.id, error: e.error })), built: new Date().toISOString() };

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>S2 Contact Sheet</title>
<style>
:root{--bg:#f6f6f4;--card:#fff;--ink:#191919;--muted:#6b6b6b;--line:#e3e3de;--mint:#8FE8B3;--bad:#c2410c;--good:#15803d}
@media (prefers-color-scheme:dark){:root{--bg:#141414;--card:#1e1e1e;--ink:#eee;--muted:#9a9a9a;--line:#333;--bad:#fb923c;--good:#4ade80}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.4 system-ui,-apple-system,sans-serif}
header{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding:12px 16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}
h1{font-size:16px;margin:0 12px 0 0}select,button,input,textarea{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:6px;padding:4px 8px}
button.on{background:var(--mint);color:#191919;border-color:transparent}
main{padding:16px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
.imgwrap{position:relative;aspect-ratio:9/16;background:#000;cursor:zoom-in}.imgwrap img{width:100%;height:100%;object-fit:cover;display:block}
.safe{position:absolute;inset:14% 6% 35% 6%;border:1.5px dashed rgba(255,230,0,.9);pointer-events:none;display:none}body.showsafe .safe{display:block}
.meta{padding:8px 10px;font-size:12px;color:var(--muted)}.meta b{color:var(--ink)}.lab{display:inline-block}
body.blind .lab{display:none}.pill{display:inline-block;padding:1px 6px;border-radius:99px;font-size:11px;margin:2px 2px 0 0;border:1px solid var(--line)}
.ok{color:var(--good)}.no{color:var(--bad)}
.score{padding:6px 10px 10px;display:grid;grid-template-columns:auto 1fr;gap:4px 8px;align-items:center;font-size:12px}
.score .stars{display:flex;gap:3px}.score .stars button{padding:0 6px;min-width:24px}.score textarea{grid-column:1/3;min-height:30px;font-size:12px}
section{margin-bottom:32px}h2{font-size:15px;margin:8px 0 12px}
.row{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-bottom:18px}
.row figure{margin:0}.row figcaption{font-size:12px;color:var(--muted);padding:4px 0}
.row img{width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:6px;cursor:zoom-in}
#zoom{position:fixed;inset:0;background:rgba(0,0,0,.85);display:none;align-items:center;justify-content:center;z-index:10}#zoom img{max-height:96vh;max-width:96vw}
.note{color:var(--muted);font-size:13px;max-width:900px}
</style></head><body>
<header>
<h1>S2 image-gen contact sheet</h1>
<button id="blind">Blind: off</button>
<button id="safe">Safe zone overlay</button>
<select id="fProduct"><option value="">All products</option></select>
<select id="fModel" class="lab"><option value="">All models</option></select>
<select id="fArm" class="lab"><option value="">All arms</option></select>
<button id="export">Export scores (JSON)</button>
<span id="count" class="note"></span>
</header>
<main>
<p class="note">Score each ad 1-5 on <b>product fidelity</b> (is it the real case: print, colour, strap), <b>text legibility</b>, <b>layout</b> (hierarchy, safe zone, balance) and <b>brand fit</b> (Loopy: playful, mint/charcoal, Exo 2/Roboto). Scores save in this browser (localStorage); use Export to send them. Blind mode hides model, arm, timing, cost and auto-checks, and shuffles the order. The yellow dashed box is Meta's 9:16 safe zone (14% top, 35% bottom, 6% sides).</p>
<section><h2>All results</h2><div class="grid" id="grid"></div></section>
<section class="lab" id="sxs"><h2>Integration: A (model text) vs B (composited) vs C (overlay without reserved space), same product and model, run 1</h2></section>
<section class="lab" id="edits"><h2>Edits: headline change (A model edit vs B re-render) and "make the background warmer" (edit vs re-prompt)</h2></section>
</main>
<div id="zoom"><img alt=""></div>
<script>
const DATA = ${JSON.stringify(data)};
const KEY = 's2-scores-v1';
const AXES = [['fidelity','Product fidelity'],['legibility','Text legibility'],['layout','Layout'],['brand','Brand fit']];
let scores = {}; try { scores = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(scores)); } catch {} };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const armName = { A: 'A model text', B: 'B hybrid', C: 'C naive overlay', M: 'B hybrid, 3 refs', 'A-edit': 'A headline edit', 'B-edit': 'B headline re-render', 'V-edit': 'warmer: edit', 'V-reprompt': 'warmer: re-prompt' };
let blind = false, order = DATA.cards.map((_, i) => i);
for (const [sel, key] of [['#fProduct','product'],['#fModel','model'],['#fArm','arm']]) {
  for (const v of [...new Set(DATA.cards.map((c) => c[key]))].sort()) $(sel).insertAdjacentHTML('beforeend', '<option value="'+esc(v)+'">'+esc(key==='arm'?armName[v]||v:v)+'</option>');
  $(sel).onchange = render;
}
function checks(c) {
  const p = [];
  const yn = (b, t) => '<span class="pill '+(b?'ok':'no')+'">'+t+(b?' ✓':' ✗')+'</span>';
  if (c.check) { p.push(yn(c.check.headline?.strict, 'headline exact')); p.push(yn(c.check.cta?.strict, 'CTA exact'));
    if (!c.check.headline?.strict && c.check.headline?.closest) p.push('<span class="pill">read: “'+esc(c.check.headline.closest)+'”</span>');
    if (c.check.extra?.length) p.push('<span class="pill no">extra text: '+esc(c.check.extra.join(' / '))+'</span>');
    if (c.check.inSafeZone != null) p.push(yn(c.check.inSafeZone, 'in safe zone')); }
  if (c.zoneStats) p.push(yn(c.zoneStats.clean, 'zone clean')+'<span class="pill">edges '+c.zoneStats.edgeDensity+'</span>');
  if (c.judge) p.push('<span class="pill '+(c.judge.zone==='clean'?'ok':c.judge.zone==='intruded'?'':'no')+'" title="'+esc(c.judge.reason)+'">judge: '+esc(c.judge.zone)+'</span>');
  if (c.fidelity) p.push('<span class="pill '+(c.fidelity.verdict==='faithful'?'ok':c.fidelity.verdict==='wrong'?'no':'')+'" title="'+esc(c.fidelity.issue||'')+'">product: '+esc(c.fidelity.verdict)+'</span>');
  if (c.treatment) p.push('<span class="pill">'+(c.treatment.scrim?'scrim':'no scrim')+', '+(c.treatment.textColor==='#FFFFFF'?'white':'charcoal')+' text</span>');
  if (c.rawHasText && c.arm !== 'A' && c.arm !== 'A-edit') p.push('<span class="pill no">raw image had text: '+esc((c.rawTexts||[]).join(' / '))+'</span>');
  if (c.warnings) p.push('<span class="pill no">warnings: '+esc(JSON.stringify(c.warnings))+'</span>');
  if (c.cropped) p.push('<span class="pill no">cropped from '+esc(c.native)+'</span>');
  if (c.rerenderMs != null) p.push('<span class="pill ok">re-render '+c.rerenderMs+' ms, $0</span>');
  if (c.edit) p.push('<span class="pill">change vs input: '+c.edit.whole+' (outside headline '+c.edit.outsideHeadline+'), warmth Δ '+c.edit.warmth+'</span>');
  return p.join('');
}
function card(c) {
  const s = scores[c.id] || {};
  const lab = '<span class="lab"><b>'+esc(c.model)+'</b> · '+esc(armName[c.arm]||c.arm)+(c.zone?' · '+c.zone:'')+' · run '+esc(c.run)+'<br>'+
    (c.latencyMs!=null?(c.latencyMs/1000).toFixed(1)+' s':'')+(c.cost!=null?' · $'+Number(c.cost).toFixed(3):'')+(c.refCount?' · '+c.refCount+' ref'+(c.refCount>1?'s':''):'')+'<br>'+checks(c)+
    ' <a href="'+esc(c.raw)+'" target="_blank">raw</a>'+(c.input?' · <a href="'+esc(c.input)+'" target="_blank">input</a>':'')+'</span>';
  return '<div class="card" data-id="'+esc(c.id)+'"><div class="imgwrap" data-src="'+esc(c.img)+'"><img loading="lazy" src="'+esc(c.img)+'" alt=""><div class="safe"></div></div>'+
    '<div class="meta"><b>'+esc(c.product)+'</b> <span class="lab">· '+esc(c.id)+'</span><br>'+lab+'</div><div class="score">'+
    AXES.map(([k,l]) => '<span>'+l+'</span><span class="stars">'+[1,2,3,4,5].map((n) => '<button data-k="'+k+'" data-n="'+n+'" class="'+(s[k]===n?'on':'')+'">'+n+'</button>').join('')+'</span>').join('')+
    '<textarea placeholder="note" data-k="note">'+esc(s.note||'')+'</textarea></div></div>';
}
function render() {
  const fp = $('#fProduct').value, fm = $('#fModel').value, fa = $('#fArm').value;
  const list = order.map((i) => DATA.cards[i]).filter((c) => (!fp||c.product===fp) && (blind || ((!fm||c.model===fm) && (!fa||c.arm===fa))));
  $('#grid').innerHTML = list.map(card).join('');
  const n = Object.values(scores).filter((s) => AXES.every(([k]) => s[k])).length;
  $('#count').textContent = list.length+' shown · '+n+' / '+DATA.cards.length+' fully scored';
}
$('#grid').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-k]'); if (b) { const id = b.closest('.card').dataset.id; scores[id] = { ...(scores[id]||{}), [b.dataset.k]: +b.dataset.n }; save(); render(); return; }
  const w = e.target.closest('.imgwrap'); if (w) { $('#zoom img').src = w.dataset.src; $('#zoom').style.display = 'flex'; }
});
$('#grid').addEventListener('input', (e) => { if (e.target.matches('textarea')) { const id = e.target.closest('.card').dataset.id; scores[id] = { ...(scores[id]||{}), note: e.target.value }; save(); } });
document.addEventListener('click', (e) => { const i = e.target.closest('.row img'); if (i) { $('#zoom img').src = i.src; $('#zoom').style.display = 'flex'; } });
$('#zoom').onclick = () => { $('#zoom').style.display = 'none'; };
$('#blind').onclick = () => { blind = !blind; document.body.classList.toggle('blind', blind); $('#blind').textContent = 'Blind: '+(blind?'on':'off'); $('#blind').classList.toggle('on', blind);
  order = DATA.cards.map((_, i) => i); if (blind) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random()*(i+1)); [order[i], order[j]] = [order[j], order[i]]; } render(); };
$('#safe').onclick = () => { document.body.classList.toggle('showsafe'); $('#safe').classList.toggle('on'); };
$('#export').onclick = () => {
  const out = DATA.cards.filter((c) => scores[c.id]).map((c) => ({ id: c.id, product: c.product, model: c.model, arm: c.arm, zone: c.zone, ...scores[c.id] }));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })); a.download = 's2-scores.json'; a.click();
};
// Side-by-side and edits sections (labelled; hidden in blind mode).
const by = (id) => DATA.cards.find((c) => c.id === id);
const fig = (c, cap) => c ? '<figure><img loading="lazy" src="'+esc(c.img)+'"><figcaption>'+cap+'</figcaption></figure>' : '';
const models = [...new Set(DATA.cards.map((c) => c.model))], products = [...new Set(DATA.cards.map((c) => c.product))];
let sxs = '', ed = '';
for (const p of products) for (const m of models) {
  const k = m+'/'+p+'/';
  const cells = [fig(by(k+'A-r1'), 'A model text'), fig(by(k+'B-upper-r1#upper'), 'B upper'), fig(by(k+'B-mid-r1#mid'), 'B middle'), fig(by(k+'C-r1#upper'), 'C overlay, upper'), fig(by(k+'C-r1#mid'), 'C overlay, middle')].join('');
  if (cells) sxs += '<h3 class="note">'+esc(p)+' · '+esc(m)+'</h3><div class="row">'+cells+'</div>';
  const a = by(k+'A-r1'), ae = by(k+'A-r1-textedit'), b = by(k+'B-upper-r1#upper'), be = by(k+'B-upper-r1-textedit'), ve = by(k+'V-edit#upper'), vr = by(k+'V-reprompt#upper');
  const t = (c) => c ? ((c.latencyMs/1000).toFixed(1)+' s'+(c.cost!=null?', $'+Number(c.cost).toFixed(3):'')) : '';
  const row = [fig(a,'A before'), fig(ae,'A after headline edit · '+t(ae)+(ae?.edit?' · change outside headline '+ae.edit.outsideHeadline:'')+(ae?.check?(ae.check.headline?.strict?' · new headline exact':' · new headline NOT exact'):'')), fig(b,'B before'), fig(be,'B after re-render · '+(be?be.rerenderMs+' ms, $0':'')), fig(ve,'warmer: edit of B · '+t(ve)+(ve?.edit?' · warmth Δ '+ve.edit.warmth:'')), fig(vr,'warmer: re-prompt · '+t(vr)+(vr?.edit?' · warmth Δ '+vr.edit.warmth:''))].join('');
  if (ae || be || ve || vr) ed += '<h3 class="note">'+esc(p)+' · '+esc(m)+'</h3><div class="row">'+row+'</div>';
}
$('#sxs').insertAdjacentHTML('beforeend', sxs); $('#edits').insertAdjacentHTML('beforeend', ed);
render();
</script></body></html>`;

fs.writeFileSync(path.join(HERE, 'contact-sheet.html'), html);
console.log(`contact-sheet.html: ${cards.length} cards, ${errors.length} errored jobs`);
