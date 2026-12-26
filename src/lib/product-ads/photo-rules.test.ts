// Unit tests for "Your photo" (spec §1.5d). The boxes are what the vision
// model read off real photos in docs/research/real-photos.md.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fitPhoto, worthReading, type Box, type PhotoRead } from "./photo-rules.ts";

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });
const read = (product: Box, more: Partial<PhotoRead> = {}): PhotoRead => ({ kind: "styled", shows: "", showsProduct: true, product, face: null, ...more });
const busy = { top: false, bottom: false };
const plain = { top: true, bottom: true };
const phone = { width: 1500, height: 2000 };

describe("fitPhoto", () => {
  it("crops to 9:16 round the product when the headline and button are clear of it", () => {
    const fit = fitPhoto(phone, read(box(0.24, 0.32, 0.75, 0.69)), busy);
    assert.deepEqual(fit, { how: "crop", left: 180, width: 1125 });
  });
  it("won't crop when the product is under the headline, under the button, or cut", () => {
    assert.equal(fitPhoto(phone, read(box(0.215, 0.09, 0.785, 0.92)), busy), null, "under the headline");
    assert.equal(fitPhoto(phone, read(box(0.3, 0.4, 0.7, 0.95)), busy), null, "under the button");
    assert.equal(fitPhoto(phone, read(box(0, 0.4, 1, 0.8)), busy), null, "cut");
  });
  it("keeps a face whole and clear of the headline", () => {
    const worn = box(0.3, 0.5, 0.7, 1);
    assert.equal(fitPhoto(phone, read(worn, { face: box(0.4, 0.05, 0.6, 0.3) }), busy), null);
    assert.equal(fitPhoto(phone, read(worn, { face: box(0, 0.32, 0.2, 0.5) }), busy), null);
    assert.equal(fitPhoto(phone, read(worn, { face: box(0.4, 0.32, 0.6, 0.5) }), busy)?.how, "crop");
  });
  it("extends a plain backdrop and centres the product between headline and button", () => {
    const fit = fitPhoto({ width: 2000, height: 1500 }, read(box(0.208, 0.325, 0.941, 0.875)), plain);
    assert.ok(fit?.how === "extend");
    const [top, bottom] = [fit.y + 0.325 * fit.height, fit.y + 0.875 * fit.height];
    assert.ok(top >= 0.28 * 1920 && bottom <= 0.88 * 1920, `${top} ${bottom}`);
  });
  it("stands someone cut off by the photo's foot on the ad's foot", () => {
    const fit = fitPhoto({ width: 1600, height: 1600 }, read(box(0.33, 0.3, 0.71, 0.99), { face: box(0.29, 0.08, 0.58, 0.37) }), { top: true, bottom: false });
    assert.deepEqual(fit, { how: "extend", y: 840, height: 1080 });
  });
  it("doesn't extend a busy top, or a product too tall for the space", () => {
    const square = { width: 1600, height: 1600 };
    assert.equal(fitPhoto(square, read(box(0.2, 0.2, 0.8, 0.8)), busy), null);
    assert.equal(fitPhoto({ width: 1600, height: 2000 }, read(box(0.355, 0.08, 0.617, 0.935)), plain), null);
  });
  it("leaves cut-outs, graphics and photos of something else to the templates", () => {
    const good = box(0.24, 0.32, 0.75, 0.69);
    assert.equal(fitPhoto(phone, read(good, { kind: "cutout" }), plain), null);
    assert.equal(fitPhoto(phone, read(good, { kind: "graphic" }), plain), null);
    assert.equal(fitPhoto(phone, read(good, { showsProduct: false }), plain), null);
  });
  it("never uses a photo that would look soft", () => {
    assert.equal(worthReading({ width: 600, height: 900 }), false);
    assert.equal(fitPhoto({ width: 1600, height: 900 }, read(box(0.4, 0.4, 0.6, 0.7)), busy), null);
  });
});
