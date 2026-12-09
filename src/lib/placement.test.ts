// Unit tests for the placement bands (#231). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bandWarning, checkBand, impossibleBox, SAFE_BANDS, toPlacement, type BandBox } from "./placement.ts";

const box = (role: string, x0: number, y0: number, x1: number, y1: number): BandBox => ({
  text: role,
  role,
  xLeftPct: x0,
  xRightPct: x1,
  yTopPct: y0,
  yBottomPct: y1,
});

describe("checkBand: website", () => {
  it("passes a 3-band editorial layout inside 6% margins", () => {
    const r = checkBand([box("headline", 10, 9, 90, 26), box("price", 40, 76, 60, 79), box("button", 30, 81, 70, 90)], "website");
    assert.deepEqual(r.out, []);
  });
  it("allows text low and right, where Instagram's rail would be", () => {
    assert.deepEqual(checkBand([box("button", 60, 85, 92, 92)], "website").out, []);
  });
  it("flags text inside the 6% margin, with the tolerance", () => {
    assert.deepEqual(checkBand([box("headline", 10, 4, 90, 20)], "website").out, ["top"]);
    assert.deepEqual(checkBand([box("button", 30, 85, 70, 96)], "website").out, ["bottom"]);
    assert.deepEqual(checkBand([box("headline", 3, 10, 90, 20)], "website").out, ["side"]);
    // 5.5% from the edge is within the 1% tolerance.
    assert.deepEqual(checkBand([box("headline", 5.5, 10, 94.5, 20)], "website").out, []);
  });
  it("never names Instagram", () => {
    const r = checkBand([box("button", 30, 85, 70, 97)], "website");
    assert.ok(!r.problems.join(" ").includes("app's"));
    assert.equal(bandWarning(r.out, "website"), "Some text may sit too close to the edge.");
  });
});

describe("checkBand: instagram", () => {
  it("passes S2's zones", () => {
    assert.deepEqual(checkBand([box("headline", 10, 16, 90, 33), box("button", 30, 47, 70, 60)], "instagram").out, []);
  });
  it("flags the top bar, the bottom buttons and the rail", () => {
    assert.deepEqual(checkBand([box("headline", 10, 10, 90, 20)], "instagram").out, ["top"]);
    assert.deepEqual(checkBand([box("button", 30, 60, 70, 70)], "instagram").out, ["bottom"]);
    assert.deepEqual(checkBand([box("button", 50, 58, 85, 64)], "instagram").out, ["rail"]);
    assert.equal(bandWarning(["rail"], "instagram"), "Some text may sit under Instagram's side buttons.");
    assert.equal(bandWarning(["top"], "instagram"), "The headline may sit under Instagram's top bar.");
  });
});

describe("bands", () => {
  it("match the owner's numbers", () => {
    assert.deepEqual(SAFE_BANDS.website, { top: 0.06, bottom: 0.06, side: 0.06, tolerance: 0.01, rail: null });
    assert.deepEqual(SAFE_BANDS.instagram, { top: 0.14, bottom: 0.35, side: 0.06, tolerance: 0.01, rail: { x: 0.79, y: 0.6 } });
  });
  it("reads unknown stored values as website", () => {
    assert.equal(toPlacement(null), "website");
    assert.equal(toPlacement("instagram"), "instagram");
    assert.equal(toPlacement("tiktok"), "website");
  });
});

describe("checkBand: impossible boxes (#245)", () => {
  it("skips a box with an edge off the image instead of calling a miss", () => {
    const bad = box("button", 30, 81, 770, 90);
    assert.equal(impossibleBox(bad), true);
    assert.deepEqual(checkBand([bad], "website").out, []);
  });
  it("skips edges in the wrong order", () => {
    assert.equal(impossibleBox(box("headline", 80, 10, 20, 20)), true);
    assert.equal(impossibleBox(box("headline", 10, 30, 90, 20)), true);
  });
  it("still checks the other boxes", () => {
    assert.deepEqual(checkBand([box("button", 30, 81, 770, 90), box("headline", 10, 2, 90, 20)], "website").out, ["top"]);
  });
  it("keeps real misses at the image edge", () => {
    assert.equal(impossibleBox(box("button", 30, 85, 100, 100)), false);
    assert.deepEqual(checkBand([box("button", 30, 85, 100, 100)], "website").out.sort(), ["bottom", "side"]);
  });
});
