import assert from "node:assert/strict";
import { test } from "node:test";
import { driftColors } from "./drift-colors.ts";

test("driftColors takes the first three brand colours, and turns them by slot", () => {
  const colors = ["#ff0000", "#00ff00", "#0000ff", "#ffffff"];
  assert.deepEqual(driftColors(colors), ["rgb(255 0 0 / 0.9)", "rgb(0 255 0 / 0.9)", "rgb(0 0 255 / 0.9)"]);
  assert.deepEqual(driftColors(colors, 1), ["rgb(0 255 0 / 0.9)", "rgb(0 0 255 / 0.9)", "rgb(255 0 0 / 0.9)"]);
});

test("driftColors softens near-black, repeats a short palette and skips bad values", () => {
  assert.deepEqual(driftColors(["#000", "nope", "#fff"]), ["rgb(0 0 0 / 0.4)", "rgb(255 255 255 / 0.9)", "rgb(0 0 0 / 0.4)"]);
  assert.equal(driftColors([]), null);
  assert.equal(driftColors(["nope"]), null);
});
