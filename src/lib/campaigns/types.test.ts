import assert from "node:assert/strict";
import { test } from "node:test";
import { offerLine, offerText, PromptInput } from "./types.ts";

const brandId = "7b0c4a57-3a1c-4c0a-9b52-0b6d5a3a7f10";
const product = "1f0e4a57-3a1c-4c0a-9b52-0b6d5a3a7f11";
const input = (prompt: string, productIds: string[]) => PromptInput.safeParse({ brandId, prompt, productIds, offer: null });

test("the prompt box takes words, a product, or both", () => {
  assert.ok(input("Back to school", []).success);
  assert.ok(input("", [product]).success);
  assert.ok(input("Back to school", [product]).success);
});

test("an empty prompt with no product is refused", () => {
  const res = input("   ", []);
  assert.equal(res.success, false);
  assert.equal(res.error?.issues[0]?.message, "Describe a campaign, or pick a product.");
});

test("an offer reads the same day in every time zone", () => {
  const offer = { text: "20% off", code: "NY20", ends_at: "2027-01-05" };
  assert.equal(offerLine(offer), "20% off, code NY20, ends Jan 5");
  assert.deepEqual(offerText(offer), { text: "20% off", detail: "Code NY20 · Ends Jan 5" });
  assert.deepEqual(offerText({ text: "Free shipping" }), { text: "Free shipping", detail: null });
  assert.equal(offerText(null), null);
});
