// Unit tests for the text check's compare step (#83). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compare, ocrScore, passed, warningFor, type Expected, type OcrRead, type OcrResult, type TextBox } from "./ocr-compare.ts";

// A block inside the website band unless placed elsewhere.
const block = (text: string, role: TextBox["role"], y0 = 50, y1 = 55): TextBox => ({ text, role, xLeftPct: 20, xRightPct: 80, yTopPct: y0, yBottomPct: y1 });
const read = (...texts: TextBox[]): OcrRead => ({ texts, onProduct: [], notes: "" });

const withPrice: Expected = { headline: "Glow, all winter.", cta: "Shop now", price: "$27.99 (was $39.99)" };
const noPrice: Expected = { ...withPrice, price: null };
const clean = [block("Glow, all winter.", "headline", 10, 20), block("$27.99 (was $39.99)", "price", 76, 79), block("Shop now", "button", 81, 86)];

describe("compare: price line", () => {
  it("passes when the price reads exactly (curly quotes and spacing normalised)", () => {
    const r = compare(read(...clean), withPrice, "website");
    assert.equal(r.price?.exact, true);
    assert.equal(passed(r), true);
    assert.deepEqual(r.problems, []);
  });

  it("flags a wrong price and names what was drawn", () => {
    const r = compare(read(clean[0], block("$27.99", "price", 76, 79), clean[2]), withPrice, "website");
    assert.equal(r.price?.exact, false);
    assert.equal(r.price?.text, "$27.99");
    assert.equal(passed(r), false);
    assert.ok(r.problems.some((p) => p === 'the price line read "$27.99" instead of exactly "$27.99 (was $39.99)"'));
  });

  it("flags a missing price", () => {
    const r = compare(read(clean[0], clean[2]), withPrice, "website");
    assert.equal(r.price?.exact, false);
    assert.equal(r.price?.text, null);
    assert.ok(r.problems.includes('the price line "$27.99 (was $39.99)" was missing'));
  });

  it("matches the price by text even when the model labels it other", () => {
    const r = compare(read(clean[0], block("$27.99 (was $39.99)", "other", 76, 79), clean[2]), withPrice, "website");
    assert.equal(r.price?.exact, true);
    assert.deepEqual(r.extra_text, []);
  });

  it("has no price check when the brief hides the price", () => {
    const r = compare(read(clean[0], clean[2]), noPrice, "website");
    assert.equal(r.price, null);
    assert.equal(passed(r), true);
  });
});

describe("compare: extra text", () => {
  it("flags a block that is none of the headline, CTA or price", () => {
    const r = compare(read(...clean, block("Free shipping", "other", 30, 33)), withPrice, "website");
    assert.deepEqual(r.extra_text, ["Free shipping"]);
    assert.equal(passed(r), false);
    assert.ok(r.problems.at(-1)!.startsWith('extra text "Free shipping" appeared'));
  });

  it("flags a price drawn when the brief hides it", () => {
    const r = compare(read(clean[0], clean[1], clean[2]), noPrice, "website");
    assert.deepEqual(r.extra_text, ["$27.99 (was $39.99)"]);
    assert.equal(passed(r), false);
  });

  it("flags a second button", () => {
    const r = compare(read(...clean, block("Learn more", "button", 88, 91)), withPrice, "website");
    assert.deepEqual(r.extra_text, ["Learn more"]);
  });

  it("does not count a piece of an expected line as extra (a split headline, a lone was-price)", () => {
    const split = compare(read(block("Glow,", "headline", 10, 14), block("all winter.", "headline", 15, 20), clean[1], clean[2]), withPrice, "website");
    assert.equal(split.headline.exact, false);
    assert.deepEqual(split.extra_text, []);
    const was = compare(read(clean[0], block("$27.99", "price", 76, 79), block("$39.99", "other", 76, 79), clean[2]), withPrice, "website");
    assert.deepEqual(was.extra_text, []);
  });

  it("ignores text on the product (onProduct) and empty blocks", () => {
    const r = compare({ texts: [...clean, block("  ", "other")], onProduct: ["DIEUX"], notes: "" }, withPrice, "website");
    assert.deepEqual(r.extra_text, []);
    assert.equal(passed(r), true);
  });

  it("a near-miss headline block is the headline, not extra text", () => {
    const r = compare(read(block("Glow all winter", "headline", 10, 20), clean[1], clean[2]), withPrice, "website");
    assert.equal(r.headline.text, "Glow all winter");
    assert.deepEqual(r.extra_text, []);
  });
});

describe("compare: problems order and band", () => {
  it("lists headline, price, CTA, band, then extra text", () => {
    const r = compare(
      read(block("Glow", "headline", 10, 20), block("$1", "price", 76, 79), block("Shop", "button", 92, 97), block("NEW", "other", 30, 33)),
      withPrice,
      "website",
    );
    assert.equal(r.problems.length, 5);
    assert.match(r.problems[0], /^the headline read/);
    assert.match(r.problems[1], /^the price line read/);
    assert.match(r.problems[2], /^the button read/);
    assert.match(r.problems[3], /ended at 97%/);
    assert.match(r.problems[4], /^extra text "NEW"/);
  });
});

describe("ocrScore: headline > price > CTA > band > no extra text", () => {
  const base = compare(read(...clean), withPrice, "website");
  const miss = (patch: Partial<OcrResult>): OcrResult => ({ ...base, ...patch });
  const no = { text: "x", exact: false, box: null };
  it("each check outweighs every check below it together", () => {
    const headlineOnly = miss({ price: no, cta: no, in_safe_band: false, extra_text: ["x"] });
    const allButHeadline = miss({ headline: no });
    assert.ok(ocrScore(headlineOnly) > ocrScore(allButHeadline));
    assert.ok(ocrScore(miss({ cta: no, in_safe_band: false, extra_text: ["x"] })) > ocrScore(miss({ price: no })));
    assert.ok(ocrScore(miss({ in_safe_band: false, extra_text: ["x"] })) > ocrScore(miss({ cta: no })));
    assert.ok(ocrScore(miss({ extra_text: ["x"] })) > ocrScore(miss({ in_safe_band: false })));
    assert.ok(ocrScore(base) > ocrScore(miss({ extra_text: ["x"] })));
  });

  it("rows from before #83 (no price, no extra_text) score and pass as before", () => {
    const old = { ...base } as OcrResult;
    delete old.price;
    delete old.extra_text;
    assert.equal(passed(old), true);
    assert.equal(ocrScore(old), ocrScore(base));
  });
});

describe("warningFor", () => {
  const base = compare(read(...clean), withPrice, "website");
  const no = { text: "x", exact: false, box: null };
  it("names the first problem in the score's order", () => {
    assert.equal(warningFor({ ...base, headline: no, price: no }), "The headline may not read exactly as written.");
    assert.equal(warningFor({ ...base, price: no, cta: no }), "The price may not read exactly as written.");
    assert.equal(warningFor({ ...base, cta: no }), "The button text may not read exactly as written.");
    assert.equal(warningFor({ ...base, in_safe_band: false, out_of_band: ["bottom"], extra_text: ["x"] }), "Some text may sit too close to the edge.");
    assert.equal(warningFor({ ...base, extra_text: ["x"] }), "The image may show text that isn't in the brief.");
  });
});
