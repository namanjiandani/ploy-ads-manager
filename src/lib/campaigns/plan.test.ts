import assert from "node:assert/strict";
import { test } from "node:test";
import { planAds, shareImages } from "./plan.ts";

const FOUR = ["problem-solution", "lifestyle", "gift", "feature"] as const;
const SIX = ["offer", "problem-solution", "social-proof", "lifestyle", "gift", "feature"] as const;
const total = (p: { count: number }[]) => p.reduce((n, x) => n + x.count, 0);

test("one product gets every ad, with the angles to choose from", () => {
  const p = planAds({ products: 1, count: 4, allowed: [...SIX], used: [] });
  assert.equal(p.length, 1);
  assert.equal(p[0].count, 4);
  assert.deepEqual([...p[0].angles].sort(), [...SIX].sort());
  assert.deepEqual(p[0].required, ["offer"]);
});

test("products share the ads evenly and never share an angle", () => {
  const p = planAds({ products: 3, count: 4, allowed: [...SIX], used: [] });
  assert.deepEqual(p.map((x) => x.count), [2, 1, 1]);
  const all = p.flatMap((x) => x.angles);
  assert.equal(new Set(all).size, all.length);
  for (const x of p) assert.ok(x.angles.length >= x.count);
});

test("added ads use new angles first, then repeat, and the count always holds", () => {
  assert.deepEqual([...planAds({ products: 1, count: 2, allowed: [...SIX], used: [...FOUR] })[0].angles].sort(), ["offer", "social-proof"]);
  const again = planAds({ products: 1, count: 2, allowed: [...FOUR], used: [...FOUR] });
  assert.equal(total(again), 2);
  for (const count of [1, 2, 3, 4, 5, 7]) for (const products of [1, 2, 3, 4]) assert.equal(total(planAds({ products, count, allowed: [...FOUR], used: ["gift"] })), count);
});

test("a short daily limit gives every campaign a first ad first", () => {
  assert.deepEqual(shareImages(60, 3, 4), [4, 4, 4]);
  assert.deepEqual(shareImages(5, 3, 4), [2, 2, 1]);
  assert.deepEqual(shareImages(0, 3, 4), [0, 0, 0]);
});
