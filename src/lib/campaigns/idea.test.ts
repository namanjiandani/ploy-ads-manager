import assert from "node:assert/strict";
import { test } from "node:test";
import { findProducts, ideaWords, productLine, typedOffer, type IdeaProduct } from "./idea.ts";

const product = (title: string, more: Partial<IdeaProduct> = {}): IdeaProduct => ({
  id: title, title, product_type: "cases", tags: [], available: true, images: [{ kind: "lifestyle" }], compare_at_price: null, published_at: null, ...more,
});
const titles = (r: { products: IdeaProduct[] }) => r.products.map((p) => p.title);

test("a product the idea names comes first, whatever its photos are tagged", () => {
  const store = [product("Leopard", { tags: ["bestseller"] }), ...Array.from({ length: 200 }, (_, i) => product(`Case ${i}`)), product("Gardenia")];
  assert.equal(titles(findProducts("Push the Gardenia case to moms", store, 150))[0], "Gardenia");
});

test("plurals and product types match", () => {
  assert.deepEqual(ideaWords("Our new Grinders"), ["grinder"]);
  const store = [product("Mug", { tags: ["bestseller"] }), product("Opus", { product_type: "Coffee Grinders" })];
  assert.equal(titles(findProducts("coffee grinders", store, 5))[0], "Opus");
});

test("with nothing named, bestsellers lead and the store's own rows are left out", () => {
  const store = [product("Screws", { product_type: "Replacement Part" }), product("Plain"), product("Star", { tags: ["Best Seller"] })];
  assert.deepEqual(titles(findProducts("something fun", store, 5)), ["Star", "Plain"]);
  assert.ok(titles(findProducts("replacement screws", store, 5)).includes("Screws"));
});

test("a named product that can't be used is reported with the reason", () => {
  const store = [product("Gardenia", { available: false }), product("Fern", { images: [] }), product("Leopard")];
  const r = findProducts("Gardenia and Fern", store, 5);
  assert.deepEqual(titles(r), ["Leopard"]);
  assert.deepEqual(r.unusable.map((u) => `${u.title}: ${u.reason}`).sort(), ["Fern: No photo", "Gardenia: Sold out"]);
});

test("a product line drops the store's bookkeeping tags", () => {
  assert.equal(productLine(product("Runner", { tags: ["allbirds::hue => red", "shoes"] }), "$98"), "Runner | $98 | cases | shoes");
});

test("an offer is kept only in the owner's own numbers and code", () => {
  const idea = "New Year sale, 20% off everything with code NY20, ends Jan 5";
  const today = "2026-12-25";
  assert.deepEqual(typedOffer({ text: "20% off everything", code: "NY20", ends_at: "2027-01-05" }, idea, today), { text: "20% off everything", code: "NY20", ends_at: "2027-01-05" });
  assert.deepEqual(typedOffer({ text: "20% off everything", code: "SAVE20", ends_at: "2026-01-05" }, idea, today), { text: "20% off everything" });
  assert.equal(typedOffer({ text: "25% off", code: null, ends_at: null }, idea, today), null);
  assert.equal(typedOffer({ text: "Free gift wrap", code: null, ends_at: null }, "Gifts from grandparents", today), null);
  assert.deepEqual(typedOffer({ text: "Free shipping", code: null, ends_at: null }, "Free shipping this week", today), { text: "Free shipping" });
  assert.equal(typedOffer(null, idea, today), null);
});
