// Can the app choose photos by itself? Runs the app's own photo reader and
// rules over real catalogs, plus the ten photos of the blind test.
//   RAW_DIR=<folder> ... pick.ts [products per store]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { drawFit, openPhoto, plainEdges, readPhoto } from "@/lib/product-ads/photo-fit";
import { fitPhoto, worthReading, type PhotoRead } from "@/lib/product-ads/photo-rules";
import { PHOTOS } from "./photos";

const RAW = `${process.env.RAW_DIR!}/pick`;
mkdirSync(RAW, { recursive: true });
const PER_STORE = Number(process.argv[2] ?? 8);
const STORES = ["loopycases.com", "eatfishwife.com", "www.allbirds.com", "dieuxskin.com", "fellowproducts.com"];
type Item = { id: string; store: string; title: string; url: string; width?: number; height?: number };
type Row = Item & { result: string; read?: PhotoRead; plain?: object; contrast?: number };
const cacheFile = `${RAW}/reads.json`;
const cache: Record<string, PhotoRead> = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, "utf8")) : {};
let cost = 0;

async function one(i: Item): Promise<Row> {
  if (i.width && !worthReading({ width: i.width, height: i.height! })) return { ...i, result: "too small" };
  const u = new URL(i.url);
  u.searchParams.set("width", "2000");
  const { photo, size } = await openPhoto(Buffer.from(await (await fetch(u, { signal: AbortSignal.timeout(20_000) })).arrayBuffer()));
  if (!cache[i.url]) {
    const r = await readPhoto(photo, i.title);
    cost += r.costUsd ?? 0;
    cache[i.url] = r.read;
  }
  const read = cache[i.url];
  const plain = await plainEdges(photo);
  const fit = fitPhoto(size, read, plain);
  const row = { ...i, ...size, read, plain };
  await sharp(photo).resize(300, 533, { fit: "contain", background: "#eee" }).jpeg().toFile(`${RAW}/${i.id}-src.jpg`);
  if (!fit) return { ...row, result: read.kind === "styled" && read.showsProduct ? "no room" : read.showsProduct ? read.kind : "not the product" };
  const drawn = await drawFit(photo, fit);
  if (!drawn) return { ...row, result: "hard to read" };
  await sharp(drawn.png).jpeg({ quality: 88 }).toFile(`${RAW}/${i.id}-fit.jpg`);
  return { ...row, result: fit.how, contrast: drawn.contrast };
}

async function main() {
  const items: Item[] = PHOTOS.map((p) => ({ id: `test-${p.id}`, store: p.store, title: p.title, url: p.url }));
  for (const store of STORES) {
    const { products } = (await (await fetch(`https://${store}/products.json?limit=60`)).json()) as { products: { id: number; title: string; images: { src: string; width: number; height: number }[] }[] };
    // Spread over the catalog, not its first shelf.
    const usable = products.filter((p) => p.images.length > 1 && !/gift card/i.test(p.title));
    const step = Math.max(1, Math.floor(usable.length / PER_STORE));
    usable.filter((_, n) => n % step === 0).slice(0, PER_STORE).forEach((p, n) =>
      p.images.slice(0, 8).forEach((m, k) => items.push({ id: `${store.replace(/www\.|\.com/g, "")}-${n}-${k}`, store, title: p.title, url: m.src, width: m.width, height: m.height })),
    );
  }
  const rows: Row[] = [];
  const next = items[Symbol.iterator]();
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (const i of next) rows.push(await one(i).catch((e) => ({ ...i, result: `error: ${String(e).slice(0, 120)}` })));
  }));
  writeFileSync(cacheFile, JSON.stringify(cache));
  rows.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
  writeFileSync("spikes/real-photos/out/pick.json", JSON.stringify(rows, null, 1));
  const tally: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    const t = (tally[r.id.startsWith("test") ? "test photos" : r.store] ??= {});
    t[r.result] = (t[r.result] ?? 0) + 1;
  }
  console.table(tally);
  for (const r of rows.filter((r) => r.id.startsWith("test"))) console.log(r.id, r.result, JSON.stringify(r.read), JSON.stringify(r.plain));
  const byProduct = new Map<string, boolean>();
  for (const r of rows.filter((r) => !r.id.startsWith("test"))) byProduct.set(r.store + r.title, byProduct.get(r.store + r.title) || ["crop", "extend"].includes(r.result));
  console.log("products with a photo:", [...byProduct.values()].filter(Boolean).length, "of", byProduct.size, "cost", cost.toFixed(2));
}
void main();
