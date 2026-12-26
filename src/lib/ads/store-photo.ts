// A store's own product photo as a 9:16 ad picture (spec §4.4): the photo is
// never redrawn. On a plain backdrop, the product is placed between the
// headline and the price, and the backdrop is carried on to fill the frame. A
// photo of a scene is cropped to fill it. Pixels only, so it has unit tests.
import sharp, { type Region } from "sharp";
import { AD_SIZE } from "./text-layer.ts";

const { width: W, height: H } = AD_SIZE;
/** Clear air under the headline. */
const AIR = 45;
/** A product smaller or larger than this in its photo keeps some of that; enlarging more shows. */
const SCALE = { min: 0.6, max: 1.5 };
/** The widest a product gets, as a share of the ad. */
const WIDEST = 0.84;
/** How uneven (standard deviation of brightness, 0 to 255) an edge may be and still count as plain backdrop. */
const PLAIN = { top: 8, side: 11 };

/** Shares of the photo's own width and height. */
export type Box = { left: number; right: number; top: number; bottom: number };

/** Whether the backdrop can be carried on: the top edge and the upper half of both sides are plain. */
export async function hasPlainBackdrop(photo: Buffer): Promise<boolean> {
  const { width = 0, height = 0 } = await sharp(photo).metadata();
  if (width < 60 || height < 60) return false;
  const strip = Math.max(2, Math.round(width * 0.03));
  // Thinner, so a product just under the top edge doesn't count: only one that reaches it can't be carried on.
  const sliver = Math.max(2, Math.round(height * 0.01));
  const half = Math.round(height / 2);
  const [top, left, right] = await Promise.all([
    unevenness(photo, { left: 0, top: 0, width, height: sliver }),
    unevenness(photo, { left: 0, top: 0, width: strip, height: half }),
    unevenness(photo, { left: width - strip, top: 0, width: strip, height: half }),
  ]);
  return top <= PLAIN.top && left <= PLAIN.side && right <= PLAIN.side;
}

async function unevenness(photo: Buffer, area: Region): Promise<number> {
  const cut = await sharp(photo).extract(area).toBuffer();
  const px = await sharp(cut).resize(20, 20, { fit: "fill" }).greyscale().raw().toBuffer();
  const mean = px.reduce((a, v) => a + v, 0) / px.length;
  return Math.sqrt(px.reduce((a, v) => a + (v - mean) ** 2, 0) / px.length);
}

/** The product on a plain backdrop: whatever differs from it, read row by row between the photo's two sides, so a wall and a floor both count as backdrop. */
export async function productBox(photo: Buffer): Promise<Box> {
  const N = 200;
  const { data, info } = await sharp(photo).removeAlpha().toColourspace("srgb").resize(N, N, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number, k: number) => data[(y * N + x) * info.channels + k];
  const rows = Array<number>(N).fill(0);
  const cols = Array<number>(N).fill(0);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const off = Math.max(...[0, 1, 2].map((k) => Math.abs(at(x, y, k) - (at(1, y, k) * (N - x) + at(N - 2, y, k) * x) / N)));
      if (off > 30) {
        rows[y]++;
        cols[x]++;
      }
    }
  const span = (counts: number[]) => {
    const first = counts.findIndex((c) => c > 2);
    return first < 0 ? [0, 1] : [first / N, (counts.findLastIndex((c) => c > 2) + 1) / N];
  };
  const [top, bottom] = span(rows);
  const [left, right] = span(cols);
  return { left, right, top, bottom };
}

export type StorePhotoPicture = { png: Buffer; how: "extended" | "cropped"; /** The product's top edge, as a share of the ad's height. Null on a crop, where code can't tell. */ productTop: number | null };

/** `headlineEnd` and `priceTop` are in pixels of the finished ad. */
export async function layStorePhoto(photo: Buffer, room: { headlineEnd: number; priceTop: number }): Promise<StorePhotoPicture> {
  if (await hasPlainBackdrop(photo)) return extend(photo, room);
  const png = await sharp(photo).removeAlpha().resize(W, H, { fit: "cover", position: sharp.strategy.attention }).png().toBuffer();
  return { png, how: "cropped", productTop: null };
}

async function extend(photo: Buffer, room: { headlineEnd: number; priceTop: number }): Promise<StorePhotoPicture> {
  const { width = 1, height = 1 } = await sharp(photo).metadata();
  const box = await productBox(photo);
  const top = room.headlineEnd + AIR;
  const bottom = room.priceTop - 25;
  // Someone cut off by the photo's foot (a model from the waist up) stands on the ad's foot; anything else floats in the gap.
  const standing = box.bottom > 0.985;
  const base = W / width;
  const wide = (WIDEST * W) / ((box.right - box.left) * width);
  const tall = ((standing ? H : bottom) - top) / ((box.bottom - box.top) * height);
  const scale = standing ? Math.min(base, tall) : Math.max(SCALE.min * base, Math.min(SCALE.max * base, wide, tall));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const x = Math.round(W / 2 - ((box.left + box.right) / 2) * w);
  const y = standing ? H - h : Math.round((top + bottom) / 2 - ((box.top + box.bottom) / 2) * h);

  // The part of the photo that lands on the ad, and what is left to fill around it.
  const cut = { left: Math.max(0, -x), top: Math.max(0, -y), width: Math.min(w, W - x) - Math.max(0, -x), height: Math.min(h, H - y) - Math.max(0, -y) };
  const pad = { left: Math.max(0, x), top: Math.max(0, y), right: Math.max(0, W - x - w), bottom: Math.max(0, H - y - h) };
  const sized = await sharp(photo).removeAlpha().resize(w, h, { fit: "fill" }).png().toBuffer();
  const part = await sharp(sized).extract(cut).png().toBuffer();
  const spread = await sharp(part).extend({ ...pad, extendWith: "copy" }).png().toBuffer();
  let back = await sharp(spread).blur(18).png().toBuffer();
  if (pad.top > 0) {
    // Above the photo, only the backdrop goes on: a median drops a thin thing that leaves the top edge, like a chain.
    const row = await sharp(back).extract({ left: 0, top: pad.top, width: W, height: 4 }).toBuffer();
    const calm = await sharp(await sharp(row).resize(54, 9, { fit: "fill" }).median(9).png().toBuffer()).resize(W, pad.top, { fit: "fill", kernel: "cubic" }).blur(12).png().toBuffer();
    back = await sharp(back).composite([{ input: calm, left: 0, top: 0 }]).png().toBuffer();
  }
  const png = await sharp(back)
    .composite([{ input: await feather(part, cut.width, cut.height, pad), left: pad.left, top: pad.top }])
    .removeAlpha()
    .png()
    .toBuffer();
  return { png, how: "extended", productTop: (y + box.top * h) / H };
}

/** Fades the sides that meet the carried-on backdrop, so no line shows. */
async function feather(part: Buffer, width: number, height: number, pad: { left: number; top: number; right: number; bottom: number }): Promise<Buffer> {
  const F = 26;
  const OUT = 99;
  const l = pad.left ? F : -OUT;
  const t = pad.top ? F : -OUT;
  const r = pad.right ? width - F : width + OUT;
  const b = pad.bottom ? height - F : height + OUT;
  // The mask is blurred with room around it, so a side that isn't faded stays solid.
  const svg = `<svg width="${width + 2 * OUT}" height="${height + 2 * OUT}"><rect x="${l + OUT}" y="${t + OUT}" width="${r - l}" height="${b - t}" fill="#fff"/></svg>`;
  const wide = await sharp(await sharp(Buffer.from(svg)).png().toBuffer()).blur(9).png().toBuffer();
  const mask = await sharp(wide).extract({ left: OUT, top: OUT, width, height }).png().toBuffer();
  return sharp(part).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
}
