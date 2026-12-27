// One ad per campaign from the store's own photo: no image model, no other
// model calls. The photo is picked by hand (`p`); finding the product,
// placing it and extending the backdrop is code. Run: see README.md.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import sharp from "sharp";
import { readFontWidths } from "@/lib/ads/font-metrics";
import { buttonColors, layoutText, shadeCss, TONES } from "@/lib/ads/text-layer";
import { measureTone } from "@/lib/jobs/picture-check";
import { priceText } from "@/lib/price";

const run = promisify(execFile);
const TMP = `${process.env.RAW_DIR}/store`;
const OUT = "spikes/store-photos/out/ads";
const FILE = "spikes/store-photos/out/results.json";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
mkdirSync(TMP, { recursive: true });
const [W, H] = [1080, 1920];
/** The product goes between the headline's own last line and the price tag. */
const AIR = 45;
const GAP_BOTTOM = 1530;
type Campaign = { brand: string; camp: string; product: string; heads: string[]; price: string; was: string | null; images: { src: string }[] };
const all: Campaign[] = JSON.parse(readFileSync(`${process.env.RAW_DIR}/../ten.json`, "utf8"));
const only = process.argv.slice(2).map(Number);

const BRAND: Record<string, { primary: string; font: string; currency: string }> = {
  "wildone-com": { primary: "#C1CDD4", font: "Roboto Serif", currency: "USD" },
  "ankerkraut-de": { primary: "#F5A674", font: "Jost", currency: "EUR" },
  "keychron-com": { primary: "#FF7B4B", font: "DM Sans", currency: "USD" },
  "lick-com": { primary: "#344046", font: "Archivo", currency: "GBP" },
  "mokobara-com": { primary: "#202020", font: "Archivo", currency: "INR" },
  "thesill-com": { primary: "#007B5F", font: "Archivo", currency: "USD" },
  "floydhome-com": { primary: "#65C3E9", font: "Archivo", currency: "USD" },
  "dsanddurga-com": { primary: "#000000", font: "Archivo", currency: "USD" },
  "liquiddeath-com": { primary: "#2563EB", font: "Archivo", currency: "USD" },
  "gorjana-com": { primary: "#CFB08D", font: "Archivo", currency: "USD" },
};
/** p: which store photo. h: which of the campaign's four headlines. crop: fill 9:16 instead of extending. low: the photo's foot stays on the ad's foot. */
const PICK: { p: number; h: number; cta: string; crop?: number; low?: boolean }[] = [
  { p: 1, h: 1, cta: "Shop the harness" }, { p: 1, h: 1, cta: "See the carrier" }, { p: 4, h: 0, cta: "Shop the set" },
  { p: 0, h: 3, cta: "Jetzt probieren" }, { p: 0, h: 3, cta: "Jetzt entdecken" }, { p: 0, h: 2, cta: "Jetzt würzen" },
  { p: 7, h: 1, cta: "See the Q1 Ultra" }, { p: 6, h: 0, cta: "See the K8" }, { p: 8, h: 3, cta: "See it fold" },
  { p: 2, h: 0, cta: "Shop Green 23" }, { p: 6, h: 1, cta: "Shop Beige 01", crop: 0.45 }, { p: 2, h: 2, cta: "See Safari 01", crop: 0.6 },
  { p: 0, h: 0, cta: "See the backpack" }, { p: 0, h: 0, cta: "See the tote" }, { p: 0, h: 3, cta: "See the cabin bag" },
  { p: 2, h: 0, cta: "Bring one home" }, { p: 3, h: 1, cta: "Grow your own" }, { p: 0, h: 0, cta: "Send the gift" },
  { p: 0, h: 2, cta: "Pick your color" }, { p: 0, h: 2, cta: "See the bed" }, { p: 0, h: 2, cta: "See the chair" },
  { p: 0, h: 0, cta: "Try Debaser" }, { p: 0, h: 3, cta: "Try a sample" }, { p: 0, h: 3, cta: "Try it" },
  { p: 0, h: 1, cta: "Get the bottle" }, { p: 0, h: 3, cta: "Get the cooler" }, { p: 0, h: 3, cta: "Get the sweatshirt" },
  { p: 0, h: 2, cta: "Find your letter" }, { p: 0, h: 3, cta: "See the chain" }, { p: 0, h: 3, cta: "See the bracelet" },
];

/** The product's box, 0 to 1: everything that differs from the backdrop, read row by row between the photo's two sides. */
async function productBox(img: Buffer) {
  const n = 200;
  const { data } = await sharp(img).resize(n, n, { fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number, k: number) => data[(y * n + x) * 3 + k];
  let [l, r, t, b] = [n, -1, n, -1];
  const rows = Array(n).fill(0), cols = Array(n).fill(0);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.max(...[0, 1, 2].map((k) => Math.abs(at(x, y, k) - (at(1, y, k) * (n - x) + at(n - 2, y, k) * x) / n)));
      if (d > 30) { rows[y]++; cols[x]++; }
    }
  for (let i = 0; i < n; i++) {
    if (rows[i] > 2) { t = Math.min(t, i); b = i; }
    if (cols[i] > 2) { l = Math.min(l, i); r = i; }
  }
  return { l: l / n, r: (r + 1) / n, t: t / n, b: (b + 1) / n };
}

/** How even the photo's top and side edges are: low means the backdrop can be carried on. */
async function edgeNoise(img: Buffer) {
  const m = await sharp(img).metadata();
  const s = Math.round(m.width! * 0.03);
  const dev = async (left: number, top: number, width: number, height: number) => {
    const { data } = await sharp(await sharp(img).extract({ left, top, width, height }).toBuffer()).resize(20, 20, { fit: "fill" }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const mean = data.reduce((a, v) => a + v, 0) / data.length;
    return Math.sqrt(data.reduce((a, v) => a + (v - mean) ** 2, 0) / data.length);
  };
  return Math.round(await dev(0, 0, m.width!, s));
}

async function extend(src: Buffer, gapTop: number, low?: boolean) {
  const GAP = { top: gapTop, bottom: GAP_BOTTOM };
  const m = await sharp(src).metadata();
  const box = await productBox(src);
  const base = W / m.width!;
  const [bw, bh] = [(box.r - box.l) * W, (box.b - box.t) * m.height! * base];
  const s = low ? base : base * Math.max(0.6, Math.min(1.5, (0.84 * W) / bw, (GAP.bottom - GAP.top) / bh));
  const [w, h] = [Math.round(m.width! * s), Math.round(m.height! * s)];
  const x = low ? 0 : Math.round(W / 2 - ((box.l + box.r) / 2) * w);
  const y = low ? H - h : Math.round((GAP.top + GAP.bottom) / 2 - ((box.t + box.b) / 2) * h);
  const img = await sharp(src).resize(w, h, { fit: "fill" }).png().toBuffer();
  // The part of the photo that lands on the ad, then its edges carried on to fill the rest.
  const cut = { left: Math.max(0, -x), top: Math.max(0, -y), width: Math.min(w, W - x) - Math.max(0, -x), height: Math.min(h, H - y) - Math.max(0, -y) };
  const part = await sharp(img).extract(cut).png().toBuffer();
  const pad = { left: Math.max(0, x), top: Math.max(0, y), right: Math.max(0, W - x - w), bottom: Math.max(0, H - y - h) };
  const back = await sharp(await sharp(part).extend({ ...pad, extendWith: "copy" }).png().toBuffer()).blur(18).png().toBuffer();
  // Its own edge fades into that, so no line shows.
  const f = 26;
  const mask = await sharp({ create: { width: cut.width, height: cut.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: Buffer.from(`<svg width="${cut.width}" height="${cut.height}"><rect x="${pad.left ? f : -99}" y="${pad.top ? f : -99}" width="${cut.width + (pad.left ? -f : 99) + (pad.right ? -f : 99)}" height="${cut.height + (pad.top ? -f : 99) + (pad.bottom ? -f : 99)}" fill="#fff"/></svg>`), left: 0, top: 0 }])
    .png().toBuffer();
  const soft = await sharp(part).ensureAlpha().composite([{ input: await sharp(mask).blur(9).png().toBuffer(), blend: "dest-in" }]).png().toBuffer();
  return { picture: await sharp(back).composite([{ input: soft, left: pad.left, top: pad.top }]).png().toBuffer(), box, top: (y + box.t * h) / H, scale: s };
}

const fonts = new Map<string, Promise<{ widths: ReturnType<typeof readFontWidths>; css: string }>>();
function font(family: string) {
  if (!fonts.has(family))
    fonts.set(family, (async () => {
      const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@800`)).text();
      const file = await (await fetch(/url\((https:[^)]+)\)/.exec(css)![1])).arrayBuffer();
      return { widths: readFontWidths(file), css: `@font-face{font-family:Ad;src:url(data:font/ttf;base64,${Buffer.from(file).toString("base64")})}` };
    })());
  return fonts.get(family)!;
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

async function build(n: number) {
  const c = all[n], pick = PICK[n], b = BRAND[c.brand];
  const url = c.images[pick.p].src;
  const file = `${TMP}/${new URL(url).pathname.split("/").at(-1)}.png`;
  if (!existsSync(file)) writeFileSync(file, await sharp(Buffer.from(await (await fetch(`${url}${url.includes("?") ? "&" : "?"}width=1600`)).arrayBuffer())).flatten({ background: "#fff" }).png().toBuffer());
  const src = readFileSync(file);
  const t0 = Date.now();
  const f = await font(b.font);
  const price = priceText(c.price, c.was && Number(c.was) > Number(c.price) ? c.was : null, b.currency);
  const l = layoutText({ headline: c.heads[pick.h], cta: pick.cta, price, offer: null, widths: f.widths });
  const headlineEnd = l.headline.top * H + l.headline.lines.length * l.headline.size * l.headline.lineHeight * W;
  const m = await sharp(src).metadata();
  let picture: Buffer, scale: number, top: number | null = null;
  if (pick.crop !== undefined) {
    const w = Math.round((m.height! * 9) / 16);
    picture = await sharp(src).extract({ left: Math.round((m.width! - w) * pick.crop), top: 0, width: w, height: m.height! }).resize(W, H, { fit: "fill" }).png().toBuffer();
    scale = H / m.height!;
  } else ({ picture, scale, top } = await extend(src, headlineEnd + AIR, pick.low));
  const { tone, contrast } = await measureTone(picture);
  const btn = buttonColors(b.primary);
  await sharp(picture).jpeg({ quality: 95 }).toFile(`${TMP}/${n}.jpg`);
  const row = (bottom: number, inner: string) => `<div style="position:absolute;bottom:${bottom * H}px;width:${W}px;display:flex;justify-content:center;white-space:nowrap">${inner}</div>`;
  writeFileSync(`${TMP}/${n}.html`, `<meta charset="utf-8"><style>${f.css}*{margin:0}body{width:${W}px;height:${H}px;position:relative;overflow:hidden;font-family:Ad;font-kerning:none}</style><img src="${n}.jpg" style="position:absolute;inset:0"><div style="position:absolute;inset:0;background:${shadeCss(tone)}"></div>
<div style="position:absolute;top:${l.headline.top * H}px;width:${W}px;text-align:center;white-space:nowrap;color:${TONES[tone].text};font-size:${l.headline.size * W}px;line-height:${l.headline.lineHeight}">${l.headline.lines.map(esc).join("<br>")}</div>
${l.price ? row(l.price.bottom, `<div style="padding:${0.008 * W}px ${0.024 * W}px;border-radius:999px;background:rgba(255,255,255,.92);color:#17171a;font-size:${l.price.size * W}px;line-height:1.2">${esc(l.price.text)}</div>`) : ""}
${row(l.button!.bottom, `<div style="display:flex;align-items:center;height:${l.button!.height * W}px;padding:0 ${l.button!.padX * W}px;border-radius:999px;background:${btn.background};color:${btn.text};font-size:${l.button!.size * W}px">${esc(l.button!.text)}</div>`)}`);
  const ms = Date.now() - t0;
  await run(CHROME, ["--headless=new", `--user-data-dir=${TMP}/profile-${n}`, "--hide-scrollbars", `--window-size=${W},${H}`, `--screenshot=${TMP}/${n}-ad.png`, `file://${TMP}/${n}.html`], { timeout: 30_000 });
  await sharp(`${TMP}/${n}-ad.png`).jpeg({ quality: 86, mozjpeg: true }).toFile(`${OUT}/${String(n).padStart(2, "0")}.jpg`);
  return { n, brand: c.brand, campaign: c.camp, product: c.product, photo: url, how: pick.crop !== undefined ? "cropped" : "extended", headline: c.heads[pick.h], price, scale: Number(scale.toFixed(2)), topPct: top && Math.round(top * 100), contrast: Number(contrast.toFixed(1)), topEdgeNoise: await edgeNoise(src), ms };
}

async function main() {
  const todo = PICK.map((_, n) => n).filter((n) => !only.length || only.includes(n));
  const out: Awaited<ReturnType<typeof build>>[] = [];
  const next = todo[Symbol.iterator]();
  await Promise.all(Array.from({ length: 5 }, async () => { for (const n of next) await build(n).then((r) => { out.push(r); }, (e) => console.log("FAILED", n, String(e).slice(0, 300))); }));
  out.sort((a, b) => a.n - b.n);
  for (const r of out) console.log(r.n, r.brand, r.how, "scale", r.scale, "top", r.topPct, "contrast", r.contrast, "edge", r.topEdgeNoise, r.ms, "ms", r.price);
  const kept = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, "utf8")) as typeof out).filter((r) => !out.some((o) => o.n === r.n)) : [];
  writeFileSync(FILE, JSON.stringify([...kept, ...out].sort((a, b) => a.n - b.n), null, 1));
}
void main();
