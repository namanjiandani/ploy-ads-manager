import assert from "node:assert/strict";
import { test } from "node:test";
import { readFontWidths } from "./font-metrics.ts";

/** The smallest font the reader accepts: glyph 0 is 500 wide; space to ~ map to glyphs 1-95, each 10 wider than the last. */
function tinyFont(): ArrayBuffer {
  const glyphs = 96;
  const sizes: Record<string, number> = { cmap: 44, head: 54, hhea: 36, hmtx: glyphs * 4 };
  const total = 12 + 16 * 4 + Object.values(sizes).reduce((a, b) => a + b, 0);
  const v = new DataView(new ArrayBuffer(total));
  v.setUint16(4, 4);
  let at = 12 + 16 * 4;
  const offset: Record<string, number> = {};
  Object.entries(sizes).forEach(([tag, size], i) => {
    [...tag].forEach((c, k) => v.setUint8(12 + i * 16 + k, c.charCodeAt(0)));
    v.setUint32(12 + i * 16 + 8, at);
    offset[tag] = at;
    at += size;
  });
  v.setUint16(offset.head + 18, 1000);
  v.setUint16(offset.hhea + 34, glyphs);
  for (let g = 0; g < glyphs; g++) v.setUint16(offset.hmtx + g * 4, 500 + g * 10);
  v.setUint16(offset.cmap + 2, 1);
  v.setUint32(offset.cmap + 8, 12);
  const sub = offset.cmap + 12;
  v.setUint16(sub, 4);
  v.setUint16(sub + 6, 4); // two segments
  v.setUint16(sub + 14, 126);
  v.setUint16(sub + 16, 0xffff);
  v.setUint16(sub + 20, 32);
  v.setUint16(sub + 22, 0xffff);
  v.setInt16(sub + 24, -31);
  v.setInt16(sub + 26, 1);
  return v.buffer as ArrayBuffer;
}

test("reads each printable letter's width in em", () => {
  const w = readFontWidths(tinyFont());
  assert.equal(w.ascii.length, 95);
  assert.equal(w.ascii[0], 0.51); // space, glyph 1
  assert.equal(w.ascii["A".charCodeAt(0) - 32], 0.84); // glyph 34
  assert.ok(w.other >= 0.5);
});

test("refuses a file without the tables it needs", () => {
  assert.throws(() => readFontWidths(new ArrayBuffer(64)), /no head table|no hhea table|no hmtx table/);
});
