// Puts the app's own headline, shade and button on each picture. No model calls.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import sharp from "sharp";
import { readFontWidths } from "@/lib/ads/font-metrics";
import { buttonColors, layoutText, shadeCss, TONES, type TextTone } from "@/lib/ads/text-layer";
import { kitFor } from "../../evals/images/cases";
import { CASES, VARIANTS, type Case } from "./cases";

const run = promisify(execFile);
const RAW = process.env.RAW_DIR!;
const TMP = `${RAW}/html`;
const OUT = "spikes/in-use/out/ads";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
mkdirSync(TMP, { recursive: true });
mkdirSync(OUT, { recursive: true });
const [W, H] = [1080, 1920];
const only = process.argv.slice(2);
const rows = JSON.parse(readFileSync("spikes/in-use/out/results.json", "utf8"));

/** What `ensureAdFont` picks for each kit: the heading font if Google has it, else Archivo. */
const FONTS: Record<string, string> = { loopy: "Exo 2", fishwife: "Albert Sans", dieux: "Archivo", fellow: "Archivo" };
async function font(family: string) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@800`)).text();
  const file = await (await fetch(/url\((https:[^)]+)\)/.exec(css)![1])).arrayBuffer();
  return { widths: readFontWidths(file), css: `@font-face{font-family:Ad;src:url(data:font/ttf;base64,${Buffer.from(file).toString("base64")})}` };
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

async function build(c: Case, v: string, f: Awaited<ReturnType<typeof font>>) {
  const name = `${c.id}-${v}`;
  const tone: TextTone = rows[name].tone;
  const l = layoutText({ headline: c.headline, cta: c.cta, price: null, offer: null, widths: f.widths });
  const btn = buttonColors(kitFor(c.brand).colors.primary);
  await sharp(`${RAW}/${name}.png`).resize(W, H, { fit: "cover" }).jpeg({ quality: 95 }).toFile(`${TMP}/${name}.jpg`);
  writeFileSync(
    `${TMP}/${name}.html`,
    `<meta charset="utf-8"><style>${f.css}*{margin:0}body{width:${W}px;height:${H}px;position:relative;overflow:hidden;font-family:Ad;font-kerning:none}</style><img src="${name}.jpg" style="position:absolute;inset:0"><div style="position:absolute;inset:0;background:${shadeCss(tone)}"></div>
<div style="position:absolute;top:${l.headline.top * H}px;width:${W}px;text-align:center;white-space:nowrap;color:${TONES[tone].text};font-size:${l.headline.size * W}px;line-height:${l.headline.lineHeight}">${l.headline.lines.map(esc).join("<br>")}</div>
<div style="position:absolute;bottom:${l.button!.bottom * H}px;width:${W}px;display:flex;justify-content:center"><div style="display:flex;align-items:center;height:${l.button!.height * W}px;padding:0 ${l.button!.padX * W}px;border-radius:999px;background:${btn.background};color:${btn.text};font-size:${l.button!.size * W}px">${esc(l.button!.text)}</div></div>`,
  );
  await run(CHROME, ["--headless=new", `--user-data-dir=${TMP}/profile-${name}`, "--hide-scrollbars", `--window-size=${W},${H}`, `--screenshot=${TMP}/${name}.png`, `file://${TMP}/${name}.html`], { timeout: 30_000 });
  await sharp(`${TMP}/${name}.png`).jpeg({ quality: 86, mozjpeg: true }).toFile(`${OUT}/${name}.jpg`);
}

async function main() {
  const fonts = Object.fromEntries(await Promise.all([...new Set(Object.values(FONTS))].map(async (n) => [n, await font(n)] as const)));
  const jobs = CASES.flatMap((c) => Object.keys(VARIANTS).map((v) => [c, v] as const)).filter(([c, v]) => (!only.length || only.includes(c.id)) && existsSync(`${RAW}/${c.id}-${v}.png`) && rows[`${c.id}-${v}`]?.tone);
  // Four browsers at a time.
  const next = jobs[Symbol.iterator]();
  await Promise.all(Array.from({ length: 4 }, async () => { for (const [c, v] of next) await build(c, v, fonts[FONTS[c.brand]]).then(() => console.log(`${c.id}-${v}`), (e) => console.log("FAILED", c.id, v, String(e).slice(0, 300))); }));
}
void main();
