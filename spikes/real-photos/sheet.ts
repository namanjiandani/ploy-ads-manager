// The blind page: every ad in out/ads, shuffled within its product, in one
// self-contained file. Labels are hidden until Reveal.
import { readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { PHOTOS } from "./photos";

const DIR = "spikes/real-photos/out/ads";
const FILE = process.env.SHEET ?? "spikes/real-photos/sheet.html";
const REAL: Record<string, string> = { whole: "Real photo, kept whole", crop: "Real photo, cropped to fill", extend: "Real photo, backdrop extended" };

let seed = 3112;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;

async function main() {
  const files = readdirSync(DIR);
  const sections = await Promise.all(
    PHOTOS.map(async (p) => {
      const ads = files.filter((f) => f.startsWith(`${p.id}-`)).map((f) => ({ f, kind: f.slice(p.id.length + 1, -4) }));
      return { title: p.title, id: p.id, ads: await Promise.all(ads.map(async (a) => ({ kind: a.kind in REAL ? a.kind : "today", label: REAL[a.kind] ?? `Generated: ${a.kind}`, src: `data:image/jpeg;base64,${(await sharp(`${DIR}/${a.f}`).resize({ width: 640 }).jpeg({ quality: 80, mozjpeg: true }).toBuffer()).toString("base64")}` }))) };
    }),
  );
  for (const s of sections)
    for (let i = s.ads.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [s.ads[i], s.ads[j]] = [s.ads[j], s.ads[i]];
    }
  const key = Object.fromEntries(sections.flatMap((s) => s.ads.map((a, i) => [`${s.id}-${i + 1}`, { kind: a.kind, label: a.label }])));
  writeFileSync(
    FILE,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Which ads would you run?</title>
<style>:root{--bg:#f6f4ef;--fg:#1d1c19;--muted:#6c675d;--card:#fff;--line:#ddd6ca;--yes:#1f7a45;--no:#b4372c}@media(prefers-color-scheme:dark){:root{--bg:#161513;--fg:#eeeae2;--muted:#a39d91;--card:#22201d;--line:#3a3631}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.45 system-ui,sans-serif}main{max-width:1240px;margin:0 auto;padding:28px 16px 110px}h1{font-size:26px;margin:0 0 6px}h2{font-size:18px;margin:36px 0 10px}p{color:var(--muted);max-width:700px;margin:0}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}@media(max-width:800px){.grid{grid-template-columns:repeat(2,1fr)}}.ad{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px}.ad img{width:100%;aspect-ratio:9/16;display:block;border-radius:6px;cursor:zoom-in}
.row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}button{font:inherit;font-size:14px;border:1px solid var(--line);background:none;color:var(--fg);border-radius:99px;padding:6px 11px;cursor:pointer}.on[data-v=yes]{background:var(--yes);color:#fff}.on[data-v=no]{background:var(--no);color:#fff}.on[data-v=best]{background:var(--fg);color:var(--bg)}
.label{display:none;font-size:13px;margin-top:8px}.revealed .label{display:block}.bar{position:fixed;inset:auto 0 0;background:var(--bg);border-top:1px solid var(--line);padding:10px 16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center}
dialog{border:0;padding:0;background:none}dialog img{max-height:94vh;max-width:94vw;display:block}dialog::backdrop{background:#000c}</style>
<main><h1>Which ads would you run?</h1><p>For each ad, choose Run or Don't run, then pick one Best per product. Click an ad to enlarge it. When you're done, press Copy my marks and paste them in the chat. Reveal shows how each was made, so leave it to the end.</p>
${sections.filter((s) => s.ads.length).map((s) => `<h2>${s.title}</h2><div class="grid">${s.ads.map((a, i) => `<div class="ad" data-id="${s.id}-${i + 1}" data-p="${s.id}"><img src="${a.src}" alt="${s.title}, ad ${i + 1}"><div class="row"><button data-v="yes">Run</button><button data-v="no">Don't run</button><button data-v="best">Best</button></div><div class="label"></div></div>`).join("")}</div>`).join("\n")}
</main><div class="bar"><span id="n"></span><button id="copy">Copy my marks</button><button id="reveal">Reveal</button></div><dialog><img alt=""></dialog>
<script>const KEY=${JSON.stringify(key)};let m={};try{m=JSON.parse(localStorage.getItem("real-photos")||"{}")}catch{}
const $=(s)=>document.querySelectorAll(s);function paint(){$(".ad").forEach(a=>{const x=m[a.dataset.id]||{};a.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v==="best"?!!x.best:x.run===b.dataset.v))});
let t=Object.values(m).filter(x=>x.run).length+" of "+Object.keys(KEY).length+" marked";if(document.body.classList.contains("revealed")){const c={};for(const id in KEY){const k=KEY[id].kind,x=m[id]||{};c[k]??=[0,0,0];if(x.run)c[k][1]++;if(x.run==="yes")c[k][0]++;if(x.best)c[k][2]++}t+=" · "+Object.entries(c).map(([k,v])=>k+": "+v[0]+"/"+v[1]+" run, "+v[2]+" best").join(" · ")}document.getElementById("n").textContent=t;try{localStorage.setItem("real-photos",JSON.stringify(m))}catch{}}
$(".ad button").forEach(b=>b.onclick=()=>{const a=b.closest(".ad"),x=m[a.dataset.id]??={},v=b.dataset.v;if(v==="best"){const was=x.best;$('.ad[data-p="'+a.dataset.p+'"]').forEach(o=>{if(m[o.dataset.id])m[o.dataset.id].best=false});x.best=!was}else x.run=x.run===v?undefined:v;paint()});
const d=document.querySelector("dialog");$(".ad img").forEach(i=>i.onclick=()=>{d.firstChild.src=i.src;d.showModal()});d.onclick=()=>d.close();
document.getElementById("reveal").onclick=()=>{document.body.classList.toggle("revealed");$(".ad").forEach(a=>a.querySelector(".label").textContent=KEY[a.dataset.id].label);paint()};
document.getElementById("copy").onclick=async e=>{const t=Object.keys(KEY).map(id=>{const x=m[id]||{};return id+": "+(x.run||"-")+(x.best?" BEST":"")}).join("\\n");try{await navigator.clipboard.writeText(t);e.target.textContent="Copied"}catch{prompt("Copy these",t)}};paint()</script></html>`,
  );
}
void main();
