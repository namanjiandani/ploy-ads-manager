import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CURATED_FONTS, curatedFont } from "./curated-fonts.ts";
import { readFontWidths } from "./font-metrics.ts";
import { layoutText, textWidth } from "./text-layer.ts";

test("every curated font has its file, with the widths the layout uses", () => {
  assert.equal(new Set(CURATED_FONTS.map((f) => f.id)).size, CURATED_FONTS.length);
  for (const f of CURATED_FONTS) {
    const file = readFileSync(`public${f.url}`);
    const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
    assert.deepEqual(readFontWidths(bytes), f.widths, f.id);
  }
});

test("a long headline stays inside the margins in every curated font", () => {
  for (const f of CURATED_FONTS) {
    const { lines, size } = layoutText({ headline: "WWWW MMMM hold on tight all day long now", cta: "Shop now", price: null, widths: f.widths }).headline;
    for (const l of lines) assert.ok(textWidth(l, f.widths) * size <= 0.86 + 1e-6, f.id);
  }
});

test("null and unknown ids mean the brand's font", () => {
  assert.equal(curatedFont(null), undefined);
  assert.equal(curatedFont("comic-sans"), undefined);
  assert.equal(curatedFont("anton")?.family, "Anton");
});
