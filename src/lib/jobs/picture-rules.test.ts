import assert from "node:assert/strict";
import { test } from "node:test";
import { judgePicture, picturePassed, pictureScore, pictureWarning, type PictureRead } from "./picture-rules.ts";

const clean: PictureRead = { strayText: [], productTopPct: 45, pastedBand: false };
const judge = (read: Partial<PictureRead> = {}, contrast = 9) => judgePicture({ ...clean, ...read }, { tone: "dark", contrast });

test("a clean picture passes with no warning", () => {
  const c = judge();
  assert.ok(picturePassed(c));
  assert.equal(pictureWarning(c), null);
  assert.equal(c.layered, true);
});

test("each miss is named for the retry and warned about in plain words", () => {
  const cases: [Partial<PictureRead>, number, RegExp, RegExp][] = [
    [{ strayText: ["SALE"] }, 9, /"SALE"/, /stray text/],
    [{ productTopPct: 12 }, 9, /top third/, /cover part of the product/],
    [{}, 3, /too busy/, /hard to read/],
    [{ pastedBand: true }, 9, /flat panel/, /look flat/],
  ];
  for (const [read, contrast, problem, warning] of cases) {
    const c = judge(read, contrast);
    assert.equal(c.problems.length, 1);
    assert.match(c.problems[0], problem);
    assert.match(pictureWarning(c)!, warning);
  }
});

test("blank stray text and an impossible product box are ignored", () => {
  assert.ok(picturePassed(judge({ strayText: [" "], productTopPct: -5 })));
  assert.ok(picturePassed(judge({ productTopPct: null })));
});

test("the score keeps the strict order, whatever the later misses", () => {
  const stray = judge({ strayText: ["x"] });
  const covered = judge({ productTopPct: 5, pastedBand: true }, 2);
  const busy = judge({ pastedBand: true }, 2);
  const band = judge({ pastedBand: true });
  assert.ok(pictureScore(covered) > pictureScore(stray));
  assert.ok(pictureScore(busy) > pictureScore(covered));
  assert.ok(pictureScore(band) > pictureScore(busy));
  assert.ok(pictureScore(judge()) > pictureScore(band));
});
