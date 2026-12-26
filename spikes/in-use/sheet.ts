// The blind page: three ads per product, shuffled, in one self-contained
// file. How each was made stays hidden until Reveal. Also writes out/key.json,
// which tally.mjs scores the marks with.
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { CASES, VARIANTS } from "./cases";

const LABEL: Record<string, string> = { old: "Today's template", action: "A: real action", snapshot: "B: real action, snapshot look" };
let seed = 90127;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;

async function main() {
  const key: Record<string, string> = {};
  const sections = await Promise.all(
    CASES.map(async (c) => ({ c, ads: await Promise.all(Object.keys(VARIANTS).map(async (v) => ({ v, src: `data:image/jpeg;base64,${(await sharp(`spikes/in-use/out/ads/${c.id}-${v}.jpg`).resize({ width: 720 }).jpeg({ quality: 80, mozjpeg: true }).toBuffer()).toString("base64")}` }))) })),
  );
  for (const { c, ads } of sections) {
    for (let i = ads.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ads[i], ads[j]] = [ads[j], ads[i]];
    }
    ads.forEach((a, i) => (key[`${c.id}-${i + 1}`] = a.v));
  }
  writeFileSync("spikes/in-use/out/key.json", JSON.stringify(key, null, 1));
  writeFileSync(
    "spikes/in-use/sheet.html",
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>In use ads: which would you run?</title>
<style>:root{--bg:#f6f4ef;--fg:#1d1c19;--muted:#6c675d;--card:#fff;--line:#ddd6ca;--yes:#1f7a45;--no:#b4372c}@media(prefers-color-scheme:dark){:root{--bg:#161513;--fg:#eeeae2;--muted:#a39d91;--card:#22201d;--line:#3a3631}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.45 system-ui,sans-serif}main{max-width:1120px;margin:0 auto;padding:28px 16px 120px}h1{font-size:26px;margin:0 0 6px}h2{font-size:18px;margin:36px 0 10px}p{color:var(--muted);max-width:700px;margin:0}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}@media(max-width:600px){.grid{grid-template-columns:1fr}}.ad{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px}.ad img{width:100%;aspect-ratio:9/16;display:block;border-radius:6px;cursor:zoom-in}
.row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}button{font:inherit;font-size:14px;border:1px solid var(--line);background:none;color:var(--fg);border-radius:99px;padding:6px 11px;cursor:pointer}.on[data-v=yes]{background:var(--yes);color:#fff}.on[data-v=no],.on[data-v=fake]{background:var(--no);color:#fff}.on[data-v=best]{background:var(--fg);color:var(--bg)}
.label{display:none;font-size:14px;margin-top:8px}.revealed .label{display:block}.bar{position:fixed;inset:auto 0 0;background:var(--bg);border-top:1px solid var(--line);padding:10px 16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center}
dialog{border:0;padding:0;background:none}dialog img{max-height:94vh;max-width:94vw;display:block}dialog::backdrop{background:#000c}</style>
<main><h1>Which ads would you run?</h1><p>Mark each ad Run or Don't run, and pick one Best per product. Press Looks fake on any that feel fake or staged. Click a picture to enlarge it. Then press Copy my marks and paste them in the chat. Reveal shows how each was made, so leave it to the end.</p>
${sections.map(({ c, ads }) => `<h2>${c.title}</h2><div class="grid">${ads.map((a, i) => `<div class="ad" data-id="${c.id}-${i + 1}" data-p="${c.id}"><img src="${a.src}" alt="${c.title}, ad ${i + 1}"><div class="row"><button data-v="yes">Run</button><button data-v="no">Don't run</button><button data-v="best">Best</button><button data-v="fake">Looks fake</button></div><div class="label"></div></div>`).join("")}</div>`).join("\n")}
</main><div class="bar"><span id="n"></span><button id="copy">Copy my marks</button><button id="reveal">Reveal</button></div><dialog><img alt=""></dialog>
<script>const KEY=${JSON.stringify(key)},LABEL=${JSON.stringify(LABEL)};let m={};try{m=JSON.parse(localStorage.getItem("in-use")||"{}")}catch{}
const $=s=>[...document.querySelectorAll(s)],by=id=>document.getElementById(id);
function paint(){$(".ad").forEach(a=>{const x=m[a.dataset.id]||{};a.querySelectorAll("button").forEach(b=>{const v=b.dataset.v,on=v==="best"||v==="fake"?!!x[v]:x.run===v;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)})});
by("n").textContent=Object.values(m).filter(x=>x.run).length+" of "+Object.keys(KEY).length+" marked";try{localStorage.setItem("in-use",JSON.stringify(m))}catch{}}
$(".ad button").forEach(b=>b.onclick=()=>{const a=b.closest(".ad"),id=a.dataset.id,v=b.dataset.v,x=m[id]??={};
if(v==="fake")x.fake=!x.fake;else if(v==="best"){const was=x.best;$('.ad[data-p="'+a.dataset.p+'"]').forEach(o=>{if(m[o.dataset.id])m[o.dataset.id].best=false});x.best=!was}else x.run=x.run===v?undefined:v;paint()});
$(".ad img").forEach(i=>i.onclick=()=>{const d=document.querySelector("dialog");d.firstChild.src=i.src;d.showModal()});document.querySelector("dialog").onclick=e=>e.currentTarget.close();
by("reveal").onclick=()=>{document.body.classList.toggle("revealed");$(".ad").forEach(a=>a.querySelector(".label").textContent=LABEL[KEY[a.dataset.id]])};
by("copy").onclick=async e=>{const t=Object.keys(KEY).map(id=>{const x=m[id]||{};return id+": "+(x.run||"-")+(x.best?" BEST":"")+(x.fake?" FAKE":"")}).join("\\n");try{await navigator.clipboard.writeText(t);e.target.textContent="Copied"}catch{prompt("Copy these",t)}};paint()</script></html>`,
  );
}
void main();
