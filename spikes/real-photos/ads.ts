// Builds every ad on the sheet: the real-photo treatments and today's ads,
// with the app's own fonts, line breaks, shade and button. No model calls.
//   crop    photo cut to 9:16, the app's text layout on top
//   whole   photo at full width, uncut; the words sit on a ground in its colour
//   extend  photo at full width; its plain backdrop is carried up (and down)
//   today   the generated picture, the app's text layout on top
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import sharp from "sharp";
import { readFontWidths } from "@/lib/ads/font-metrics";
import { buttonColors, contrastRatio, hexToRgb, layoutText, luminance, shadeCss, TONES, type TextTone } from "@/lib/ads/text-layer";
import { measureTone } from "@/lib/jobs/picture-check";
import { kitFor } from "../../evals/images/cases";
import { PHOTOS, type Photo } from "./photos";

const run = promisify(execFile);
const RAW = process.env.RAW_DIR!;
const TMP = `${RAW}/html`;
const OUT = "spikes/real-photos/out/ads";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
mkdirSync(TMP, { recursive: true });
mkdirSync(OUT, { recursive: true });
const [W, H] = [1080, 1920];
const only = process.argv.slice(2);
const results = JSON.parse(readFileSync(process.env.COPY ?? "spikes/real-photos/out/results.json", "utf8"));

/** What `ensureAdFont` picks for each kit: the heading font if Google has it, else Archivo. */
const FONTS: Record<string, string> = { loopy: "Exo 2", fishwife: "Albert Sans", allbirds: "Archivo", dieux: "Archivo", fellow: "Archivo" };
async function font(family: string) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@800`)).text();
  const file = await (await fetch(/url\((https:[^)]+)\)/.exec(css)![1])).arrayBuffer();
  return { widths: readFontWidths(file), css: `@font-face{font-family:Ad;src:url(data:font/ttf;base64,${Buffer.from(file).toString("base64")})}` };
}
const hex = (c: number[]) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

/**
 * The ground behind the words: the backdrop's own colour when the top of the
 * photo is plain, else the strongest colour the photo has plenty of, darkened
 * until white text reads well. An average of a busy photo is always mud.
 */
async function groundColor(img: Buffer, height: number): Promise<number[]> {
  // Plain means both sides match, at the top and a fifth of the way down. The middle is skipped: a head or a product may reach the top there.
  const h = Math.round(height * 0.05);
  const patch = async (left: number, top: number) => (await sharp(await sharp(img).extract({ left, top, width: 200, height: h }).toBuffer()).stats()).channels.slice(0, 3);
  const rows = await Promise.all([0, Math.round(height * 0.2)].map((y) => Promise.all([patch(0, y), patch(W - 200, y)])));
  const plain = rows.every(([l, r]) => l.every((c, k) => c.stdev < 14 && r[k].stdev < 14 && Math.abs(c.mean - r[k].mean) < 30));
  if (plain) return rows[0][0].map((c, k) => (c.mean + rows[0][1][k].mean) / 2);
  const { data } = await sharp(img).removeAlpha().resize(80, 80, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const bins = new Map<string, { n: number; sum: number[] }>();
  for (let i = 0; i < data.length; i += 3) {
    const px = [data[i], data[i + 1], data[i + 2]];
    const key = px.map((v) => v >> 5).join();
    const b = bins.get(key) ?? { n: 0, sum: [0, 0, 0] };
    b.n++;
    px.forEach((v, k) => (b.sum[k] += v));
    bins.set(key, b);
  }
  const best = [...bins.values()].filter((b) => b.n >= 6400 * 0.015).map((b) => ({ c: b.sum.map((v) => v / b.n), n: b.n }))
    .sort((a, b) => score(b) - score(a))[0];
  let c = best?.c ?? [60, 60, 60];
  while (contrastRatio(luminance(c[0], c[1], c[2]), 1) < 5.5) c = c.map((v) => v * 0.95);
  return c;
}
const score = ({ c, n }: { c: number[]; n: number }) => (Math.max(...c) - Math.min(...c)) * Math.sqrt(n);

/** The photo at full width with its backdrop carried on above and below. */
async function extend(photo: Buffer, p: Photo): Promise<Buffer> {
  const img = await sharp(photo).resize({ width: W }).png().toBuffer();
  const h = (await sharp(img).metadata()).height!;
  const [t, b] = p.box!;
  // The product goes in the gap between a three-line headline and the button; a photo cut off at its foot stays on the bottom edge.
  const y = b >= 1 ? H - h : Math.min(H - h, Math.round(585 + (1650 - 585 - (b - t) * h) / 2 - t * h));
  const edge = async (at: number, height: number) =>
    sharp(await sharp(img).extract({ left: 0, top: at, width: W, height: 6 }).resize(W, 1, { fit: "fill" }).blur(12).toBuffer()).resize(W, height, { fit: "fill" }).toBuffer();
  const parts = [{ input: await edge(0, y), left: 0, top: 0 }, { input: img, left: 0, top: y }];
  const below = H - y - h;
  if (below > 0) parts.push({ input: await edge(h - 6, below), left: 0, top: y + h });
  const flat = await sharp({ create: { width: W, height: H, channels: 3, background: "#fff" } }).composite(parts).png().toBuffer();
  // The first pixels inside the photo fade into the carried-on backdrop, so no line shows. The product starts lower.
  const fade = Math.max(8, Math.min(60, Math.round(t * h * 0.7)));
  const mask = Buffer.from(`<svg width="${W}" height="${y + fade}"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="${y / (y + fade)}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  const top = await sharp(await edge(0, y + fade)).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  return sharp(flat).composite([{ input: top, left: 0, top: 0 }]).png().toBuffer();
}

async function build(p: Photo, kind: string, f: Awaited<ReturnType<typeof font>>) {
  const { headline, cta, drawn } = results[p.id];
  const photo = readFileSync(`${RAW}/${p.id}.jpg`);
  const l = layoutText({ headline, cta, price: null, offer: null, widths: f.widths });
  const btn = buttonColors(kitFor(p.brand).colors.primary);
  let picture: Buffer;
  let tone: TextTone;
  let ground = "";
  let headTop = l.headline.top * H;
  let buttonBottom = l.button!.bottom * H;
  let shade = "";
  const headH = l.headline.lines.length * l.headline.size * l.headline.lineHeight * W;
  if (kind === "whole") {
    // A landscape photo is cut to a square at most: at full width it would be a thin strip.
    const m = await sharp(photo).metadata();
    const img = await (m.width! > m.height! ? sharp(photo).extract({ left: Math.round((m.width! - m.height!) * (p.x ?? 0.5)), top: 0, width: m.height!, height: m.height! }) : sharp(photo)).resize({ width: W }).png().toBuffer();
    const h = (await sharp(img).metadata()).height!;
    const c = await groundColor(img, h);
    tone = contrastRatio(luminance(c[0], c[1], c[2]), luminance(...hexToRgb(TONES.dark.text)!)) >= contrastRatio(luminance(c[0], c[1], c[2]), 1) ? "dark" : "light";
    ground = hex(c);
    // A 3:4 photo reaches the bottom edge and carries the button; a shorter one leaves it a strip of its own.
    const tall = h > 1300;
    const y = tall ? H - h : Math.min(560, H - h - 210);
    headTop = Math.max(70, (y - headH) / 2 + (tall ? 0 : 20));
    if (!tall) buttonBottom = (H - y - h - l.button!.height * W) / 2;
    picture = await sharp({ create: { width: W, height: H, channels: 3, background: ground } }).composite([{ input: img, left: 0, top: y }]).png().toBuffer();
  } else {
    if (kind === "crop") {
      const m = await sharp(photo).metadata();
      const w = Math.round((m.height! * 9) / 16);
      picture = await sharp(photo).extract({ left: Math.round((m.width! - w) * (p.x ?? 0.5)), top: 0, width: w, height: m.height! }).resize(W, H, { fit: "fill" }).png().toBuffer();
    } else if (kind === "extend") picture = await extend(photo, p);
    else picture = await sharp(`${RAW}/${p.id}-${kind}.png`).resize(W, H, { fit: "cover" }).png().toBuffer();
    tone = kind in drawn ? drawn[kind].tone : (await measureTone(picture)).tone;
    shade = `<div style="position:absolute;inset:0;background:${shadeCss(tone)}"></div>`;
  }
  const name = `${p.id}-${kind}`;
  await sharp(picture).jpeg({ quality: 95 }).toFile(`${TMP}/${name}.jpg`);
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  writeFileSync(
    `${TMP}/${name}.html`,
    `<meta charset="utf-8"><style>${f.css}*{margin:0}body{width:${W}px;height:${H}px;position:relative;overflow:hidden;font-family:Ad;font-kerning:none}</style><img src="${name}.jpg" style="position:absolute;inset:0">${shade}
<div style="position:absolute;top:${headTop}px;width:${W}px;text-align:center;white-space:nowrap;color:${TONES[tone].text};font-size:${l.headline.size * W}px;line-height:${l.headline.lineHeight}">${l.headline.lines.map(esc).join("<br>")}</div>
<div style="position:absolute;bottom:${buttonBottom}px;width:${W}px;display:flex;justify-content:center"><div style="display:flex;align-items:center;height:${l.button!.height * W}px;padding:0 ${l.button!.padX * W}px;border-radius:999px;background:${btn.background};color:${btn.text};font-size:${l.button!.size * W}px">${esc(l.button!.text)}</div></div>`,
  );
  const png = `${TMP}/${name}.png`;
  await run(CHROME, ["--headless=new", `--user-data-dir=${TMP}/profile-${name}`, "--hide-scrollbars", `--window-size=${W},${H}`, `--screenshot=${png}`, `file://${TMP}/${name}.html`], { timeout: 30_000 });
  await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toFile(`${OUT}/${name}.jpg`);
  return name;
}

async function main() {
  const fonts = Object.fromEntries(await Promise.all([...new Set(Object.values(FONTS))].map(async (n) => [n, await font(n)] as const)));
  const jobs = PHOTOS.filter((p) => (!only.length || only.includes(p.id)) && results[p.id]).flatMap((p) =>
    ["whole", ...(p.alt ? [p.alt] : []), ...Object.keys(results[p.id].drawn)].filter((k) => ["whole", "crop", "extend"].includes(k) || existsSync(`${RAW}/${p.id}-${k}.png`)).map((k) => () => build(p, k, fonts[FONTS[p.brand]])),
  );
  // Four browsers at a time.
  const next = jobs[Symbol.iterator]();
  await Promise.all(Array.from({ length: 4 }, async () => { for (const j of next) await j().then((n) => console.log(n), (e) => console.log("FAILED", String(e).slice(0, 400))); }));
}
void main();
