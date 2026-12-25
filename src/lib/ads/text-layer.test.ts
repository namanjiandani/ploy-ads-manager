import assert from "node:assert/strict";
import { test } from "node:test";
import { breakLines, buttonColors, contrastRatio, FALLBACK_WIDTHS, hexToRgb, layoutText, luminance, textWidth } from "./text-layer.ts";

const widths = FALLBACK_WIDTHS;
const room = 0.86;
const layout = (headline: string, cta = "Shop now", price: string | null = null) => layoutText({ headline, cta, price, widths });

test("breakLines uses the fewest lines, evenly filled, and loses no words", () => {
  const max = 10 * widths.other;
  assert.deepEqual(breakLines("one two", max, widths), ["one two"]);
  assert.deepEqual(breakLines("aaa bbb ccc ddd", max, widths), ["aaa bbb", "ccc ddd"]);
  assert.deepEqual(breakLines("  ", max, widths), []);
  const long = "Grip that never lets go even on the busiest days";
  assert.equal(breakLines(long, max, widths).join(" "), long);
});

test("breakLines gives a word that is too wide its own line", () => {
  assert.deepEqual(breakLines("a incomprehensibilities b", 5, widths), ["a", "incomprehensibilities", "b"]);
});

test("a short headline is drawn at full size, a long one shrinks to four lines", () => {
  assert.equal(layout("Hold on tight").headline.size, 0.112);
  const long = layout("One hand on the pole and the other on your phone all day").headline;
  assert.ok(long.size < 0.112 && long.size >= 0.08);
  assert.ok(long.lines.length <= 4);
});

test("no line ever runs past the side margins", () => {
  for (const h of ["Hold on tight", "Supercalifragilisticexpialidocious", "One hand on the pole and the other on your phone all day"]) {
    const { lines, size } = layout(h).headline;
    for (const l of lines) assert.ok(textWidth(l, widths) * size <= room + 1e-6, `${h}: ${l}`);
  }
});

test("the price sits above the button, or takes its place", () => {
  const withButton = layout("Hi", "Shop now", "$27.99");
  assert.ok(withButton.price!.bottom > withButton.button!.bottom);
  const alone = layout("Hi", " ", "$27.99");
  assert.equal(alone.button, null);
  assert.ok(Math.abs(alone.price!.bottom - 0.07) < 1e-9);
  assert.equal(layout("Hi").price, null);
});

test("the offer sits under the headline, clear of the product, inside the margins", () => {
  const offer = { text: "Buy two candles and get the third one completely free today!", detail: "Code ABCDEFGHIJKLMNOPQRST · Ends Sep 30" };
  const of = (headline: string) => layoutText({ headline, cta: "Shop now", price: "$27.99", offer, widths });
  const t = of("New year, new loop. Same firm grip here.");
  const end = t.headline.top + (t.headline.lines.length * t.headline.size * t.headline.lineHeight * 1080) / 1920;
  assert.ok(t.offer!.top > end);
  assert.ok(t.offer!.lines.length <= 2);
  for (const l of t.offer!.lines) assert.ok(textWidth(l, widths) * t.offer!.size <= room - 2 * t.offer!.padX + 1e-6, l);
  assert.ok(textWidth(offer.detail, widths) * t.offer!.detailSize <= room - 2 * t.offer!.padX + 1e-6);
  assert.equal(layout("Hi").offer, null);
});

test("button text is whichever of black and white reads better", () => {
  assert.equal(buttonColors("#000080").text, "#ffffff");
  assert.equal(buttonColors("#ffe100").text, "#17171a");
  assert.equal(buttonColors("ffe100").background, "#ffe100");
  assert.deepEqual(buttonColors(null), { background: "#17171a", text: "#ffffff" });
});

test("colour helpers", () => {
  assert.deepEqual(hexToRgb("#fff"), [255, 255, 255]);
  assert.equal(hexToRgb("red"), null);
  assert.ok(Math.abs(contrastRatio(luminance(255, 255, 255), luminance(0, 0, 0)) - 21) < 1e-9);
});
