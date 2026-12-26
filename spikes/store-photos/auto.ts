// The app's own Store photo code on the ten-brand products: it picks the photo
// (one vision call each), lays it out and sets the text. Nothing is hand-picked.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { CURATED_FONTS } from "@/lib/ads/curated-fonts";
import { renderAd } from "@/lib/ads/render";
import { layStorePhoto } from "@/lib/ads/store-photo";
import { AD_SIZE, layoutText } from "@/lib/ads/text-layer";
import { measureTone } from "@/lib/jobs/picture-check";
import { fetchReference } from "@/lib/jobs/image";
import { priceText } from "@/lib/price";
import { chooseStorePhoto } from "@/lib/product-ads/choose-photo";

type Campaign = { brand: string; product: string; heads: string[]; price: string; was: string | null; images: { src: string }[] };
const all: Campaign[] = JSON.parse(readFileSync(process.env.TEN!, "utf8"));
const OUT = process.env.OUT!;
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2).map(Number);
const saved = `${OUT}/picks.json`;
const picks: Record<number, string> = process.env.REUSE ? JSON.parse(readFileSync(saved, "utf8")) : {};

async function one(n: number) {
  const c = all[n];
  const t0 = Date.now();
  picks[n] ??= (await chooseStorePhoto({ images: c.images.map((i) => ({ url: i.src })), main: c.images[0].src, title: c.product }))!;
  const t1 = Date.now();
  const photo = (await fetchReference(picks[n]))!;
  const t2 = Date.now();
  const font = CURATED_FONTS[0];
  const text = { headline: c.heads[0], cta: "Shop now", price: priceText(c.price, null, c.brand.startsWith("anker") ? "EUR" : "USD"), offer: null };
  const l = layoutText({ ...text, widths: font.widths });
  const headlineEnd = l.headline.top * AD_SIZE.height + l.headline.lines.length * l.headline.size * l.headline.lineHeight * AD_SIZE.width;
  const r = await layStorePhoto(photo, { headlineEnd, priceTop: 1555 });
  const { tone, contrast } = await measureTone(r.png);
  const t3 = Date.now();
  await sharp(await renderAd(r.png, { ...text, tone, primary: null }, font)).resize(540).jpeg({ quality: 85 }).toFile(`${OUT}/${String(n).padStart(2, "0")}.jpg`);
  console.log(n, c.brand, "photo", c.images.findIndex((i) => i.src === picks[n]), "of", c.images.length, r.how, "contrast", contrast.toFixed(1), `pick ${t1 - t0} ms, lay ${t3 - t2} ms`);
}

async function main() {
  const todo = all.map((_, n) => n).filter((n) => !only.length || only.includes(n))[Symbol.iterator]();
  await Promise.all(Array.from({ length: 5 }, async () => { for (const n of todo) await one(n).catch((e) => console.log("FAILED", n, String(e).slice(0, 300))); }));
  writeFileSync(saved, JSON.stringify(picks, null, 1));
}
void main();
