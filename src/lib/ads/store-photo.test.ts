import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { hasPlainBackdrop, layStorePhoto, productBox } from "./store-photo.ts";
import { AD_SIZE, FALLBACK_WIDTHS, textBottom } from "./text-layer.ts";

/** A red block on a grey backdrop, at shares of a 1000 x 1000 photo. */
const shot = (...[l, t, w, h]: readonly [number, number, number, number]) =>
  sharp({ create: { width: 1000, height: 1000, channels: 3, background: "#dddddd" } })
    .composite([{ input: { create: { width: w * 1000, height: h * 1000, channels: 3, background: "#cc2222" } }, left: l * 1000, top: t * 1000 }])
    .png()
    .toBuffer();
/** Black and white squares, like a patterned wall. */
const busy = () => sharp(Buffer.from([0, 255, 0, 255, 255, 0, 255, 0, 0, 255, 0, 255, 255, 0, 255, 0]), { raw: { width: 4, height: 4, channels: 1 } }).resize(900, 900, { kernel: "nearest" }).toColourspace("srgb").png().toBuffer();
const room = { headlineEnd: 560, priceTop: 1555 };

/** The red block's top and bottom row on the finished picture. */
async function redRows(png: Buffer) {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const rows: number[] = [];
  for (let y = 0; y < info.height; y++) {
    const i = (y * info.width + info.width / 2) * info.channels;
    if (data[i] > 170 && data[i + 1] < 90) rows.push(y);
  }
  return { top: rows[0], bottom: rows.at(-1)! };
}

test("finds the product on a plain backdrop", async () => {
  const b = await productBox(await shot(0.3, 0.2, 0.4, 0.6));
  for (const [got, want] of [[b.left, 0.3], [b.right, 0.7], [b.top, 0.2], [b.bottom, 0.8]]) assert.ok(Math.abs(got - want) < 0.02, `${got} ${want}`);
});

test("tells a plain backdrop from a busy one", async () => {
  assert.equal(await hasPlainBackdrop(await shot(0.3, 0.2, 0.4, 0.6)), true);
  assert.equal(await hasPlainBackdrop(await busy()), false);
});

test("the whole product lands between the headline and the price, whatever its place in the photo", async () => {
  for (const at of [[0.3, 0.2, 0.4, 0.6], [0.05, 0.4, 0.9, 0.2], [0.1, 0.05, 0.2, 0.3], [0.4, 0.02, 0.2, 0.96]] as const) {
    const r = await layStorePhoto(await shot(...(at as readonly [number, number, number, number])), room);
    const m = await sharp(r.png).metadata();
    assert.deepEqual([m.width, m.height, r.how], [AD_SIZE.width, AD_SIZE.height, "extended"]);
    const red = await redRows(r.png);
    assert.ok(red.top >= room.headlineEnd && red.bottom <= room.priceTop, `${at}: ${red.top} to ${red.bottom}`);
  }
});

test("a busy photo is cropped to fill the ad", async () => {
  const r = await layStorePhoto(await busy(), room);
  const m = await sharp(r.png).metadata();
  assert.deepEqual([m.width, m.height, r.how], [AD_SIZE.width, AD_SIZE.height, "cropped"]);
});

test("the text's end moves down with more lines and with an offer", () => {
  const end = (headline: string, offer: { text: string; detail: string | null } | null = null) => textBottom({ headline, offer, widths: FALLBACK_WIDTHS });
  assert.ok(end("Short") < end("A much longer headline over lines"));
  assert.ok(end("Short") < end("Short", { text: "20% off", detail: null }));
  assert.ok(end("Short", { text: "20% off", detail: null }) < end("Short", { text: "20% off", detail: "Code MERRY20" }));
});
