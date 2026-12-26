// Downloads the ad editor's curated fonts (spec §4.4) from Google Fonts into
// public/ad-fonts/ and writes their letter widths to
// src/lib/ads/curated-fonts.ts. To change the set: edit FONTS, then run
// `node scripts/ad-fonts.mjs`. Keep the id of a font that ads already use.
import { mkdir, writeFile } from "node:fs/promises";
import { readFontWidths } from "../src/lib/ads/font-metrics.ts";

/** In the order the menu shows them. All free to use and ship (SIL OFL or Apache 2.0). */
const FONTS = [
  ["Clean", "Inter", 800],
  ["Clean", "Montserrat", 800],
  ["Clean", "Poppins", 800],
  ["Clean", "Nunito", 800],
  ["Tall", "Anton", 400],
  ["Tall", "Bebas Neue", 400],
  ["Tall", "Oswald", 700],
  ["Serif", "Playfair Display", 800],
  ["Serif", "DM Serif Display", 400],
  ["Serif", "Lora", 700],
  ["Serif", "Roboto Slab", 800],
  ["Character", "Space Grotesk", 700],
  ["Character", "Syne", 800],
  ["Character", "Lilita One", 400],
];

await mkdir("public/ad-fonts", { recursive: true });
const rows = [];
for (const [group, family, weight] of FONTS) {
  // Google answers a client that isn't a browser with a plain TTF, cut to one weight.
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}`)).text();
  const src = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)\s*format\('truetype'\)/.exec(css)?.[1];
  if (!src) throw new Error(`no TTF for ${family} ${weight}`);
  const res = await fetch(src);
  if (!res.ok) throw new Error(`${family}: ${res.status}`);
  const file = await res.arrayBuffer();
  const id = family.toLowerCase().replaceAll(" ", "-");
  await writeFile(`public/ad-fonts/${id}.ttf`, Buffer.from(file));
  rows.push({ id, group, family, weight, url: `/ad-fonts/${id}.ttf`, widths: readFontWidths(file) });
  console.log(id, weight, `${Math.round(file.byteLength / 1024)} KB`);
}
await writeFile(
  "src/lib/ads/curated-fonts.ts",
  `// Made by scripts/ad-fonts.mjs: don't edit by hand.
import type { AdFont } from "./text-layer.ts";

export type CuratedFont = AdFont & { id: string; group: string };

export const CURATED_FONTS: CuratedFont[] = [
${rows.map((r) => `  ${JSON.stringify(r)},`).join("\n")}
];

/** Undefined for null (the brand's font) and for an id that isn't in the set. */
export const curatedFont = (id: string | null | undefined) => CURATED_FONTS.find((f) => f.id === id);
`,
);
