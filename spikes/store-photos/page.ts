// Puts the store-photo ads beside the four generated ones: reads the
// ten-brand results page (SOURCE) and adds one ad to each of its campaigns.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const results = JSON.parse(readFileSync("spikes/store-photos/out/results.json", "utf8")) as { n: number; how: string; headline: string }[];
/** What I saw wrong, by campaign. */
const FLAGS: Record<number, string> = {
  6: "The loose switch and spare keys are in the store's photo.",
  7: "The loose switch and spare keys are in the store's photo.",
  11: "The headline is hard to read over the wallpaper.",
  27: "The chain leaves the photo, so its ends blur upward.",
  28: "The chain leaves the photo, so its ends blur upward.",
};

async function main() {
  let html = readFileSync(process.env.SOURCE!, "utf8");
  const ads = await Promise.all(results.map(async (r) => (await sharp(`spikes/store-photos/out/ads/${String(r.n).padStart(2, "0")}.jpg`).resize({ width: 480 }).webp({ quality: 38 }).toBuffer()).toString("base64")));
  let n = 0;
  html = html.replace(/<div class="ads">/g, () => {
    const r = results[n];
    const flag = FLAGS[n] ? `<br>${FLAGS[n]}` : "";
    return `<div class="ads"><figure class="own"><button type="button"><img src="data:image/webp;base64,${ads[n++]}" alt="${r.headline.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"></button><figcaption><b>Store photo, ${r.how}</b>${flag}</figcaption></figure>`;
  });
  if (n !== results.length) throw new Error(`${n} campaigns on the page, ${results.length} ads`);
  html = html
    .replaceAll("repeat(4,minmax(0,1fr))", "repeat(5,minmax(0,1fr))")
    .replace("</style>", ".own img{outline:2px solid var(--fg);outline-offset:2px}.own figcaption{color:var(--fg);margin-top:8px}</style>")
    .replace(/<title>.*?<\/title>/, "<title>Store photo beside generated ads</title>")
    .replace(/<h1>.*?<\/h1><div class="intro">[\s\S]*?<\/div>/, `<h1>Store photo beside generated ads</h1><div class="intro"><p>The outlined ad in each campaign is the store's own photo with the app's headline, price and button on top. No image model was used. The other four are the generated ads from the ten-brand test.</p><ul><li>Claude chose each photo by hand. Code found the product, placed it and carried the plain backdrop on to fill 9:16.</li><li>Each headline is one of the campaign's own four. The button words are stand-ins, and prices are the live ones from 2026-12-26.</li></ul></div>`);
  writeFileSync("spikes/store-photos/page.html", html);
}
void main();
