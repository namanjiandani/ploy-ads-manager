// Unit tests for the brief copy lint and rewrite checks (#226). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { copyLint, offerCode, repeatedHooks, rewriteTask, scenesTooSimilar, siblingProblems, type Sibling } from "./lint.ts";

const ctx = { sampleLines: ["Tired of dropping your phone?", "Get in the Loop™ and StoptheDrop® today!", "Have Mercy"], offer: "20% off holiday cases, code MERRY20, ends 2026-12-24" };
const lint = (headline: string, cta = "Get in the Loop") => copyLint({ headline, cta }, ctx).map((x) => `${x.field}: ${x.reason}`);

describe("cliché lint (briefs@3)", () => {
  const ctx = { sampleLines: [], offer: null };
  it('flags "X, meet Y", "say hello to", "a sweet deal" and "in shades of"', () => {
    for (const headline of ["Dry skin, meet dew", "Say hello to softer mornings", "A sweet deal on your carry", "Saturday, in shades of latte"]) {
      assert.ok(copyLint({ headline, cta: "Shop now" }, ctx).some((p) => p.reason.includes("cliché")), headline);
    }
  });
  it('passes plain lines and "Meet the maker"', () => {
    for (const headline of ["Cold for 24 hours. Even in the car.", "Meet the maker", "Laptop, lunch, gym kit. One zip."]) {
      assert.deepEqual(copyLint({ headline, cta: "Meet the maker" }, ctx), [], headline);
    }
  });
});

describe("copyLint", () => {
  it("passes plain, specific copy", () => {
    assert.deepEqual(lint("Hands full? Loop in a finger."), []);
    assert.deepEqual(lint("A 2.5% peptide blend for firmer skin", "Shop Instant Angel"), [], "a percentage that isn't a discount is a fact");
    assert.deepEqual(lint("70,000+ five-star reviews"), []);
  });
  it("flags prices, discounts and codes in the headline or CTA", () => {
    assert.match(lint("Now just $33.99")[0], /^headline: has a price/);
    assert.match(lint("Cozy for 40 bucks")[0], /^headline: has a price/);
    assert.match(lint("20% off holiday cases")[0], /^headline: has a discount/);
    assert.match(lint("Save 15% this week")[0], /^headline: has a discount/);
    assert.match(lint("Holiday cases are here", "Use code MERRY20")[0], /^cta: has a promo code/);
    assert.match(lint("Unwrap MERRY20 savings")[0], /^headline: has a promo code/, "the run's own code, even without the word code");
  });
  it("flags stock hype as a whole word", () => {
    assert.match(lint("The game-changer for your phone")[0], /stock phrase "game-changer"/);
    assert.match(lint("A must have this winter")[0], /"must have"/);
    assert.deepEqual(lint("Unmatchedness is not a word"), [], "inside a longer word");
  });
  it("flags a brand sample line copied word for word, in any case or punctuation", () => {
    assert.match(lint("Tired of dropping your phone")[0], /copies a line/);
    assert.match(lint("get in the loop and stopthedrop today")[0], /copies a line/);
    assert.deepEqual(lint("Have Mercy on your skin"), [], "sample lines under three words are left alone");
  });
  it("flags a CTA with no words", () => {
    assert.deepEqual(lint("Hands full? Loop in a finger.", "→"), ["cta: has no words; write a short call to action"]);
  });
  it("reads the code from an offer line", () => {
    assert.equal(offerCode(ctx.offer), "MERRY20");
    assert.equal(offerCode("Free shipping on orders over $50"), null);
    assert.equal(offerCode(null), null);
  });
});

describe("siblingProblems", () => {
  const cafe = "Casual cafe snapshot in warm window light, a woman holds the checkered case with a finger in the loop beside a coffee cup";
  const desk = "Overhead close-up on a pale blue desk in soft afternoon light, the case lies back-up next to a notebook and a pen";
  const siblings: Sibling[] = [{ angle: "social-proof", scene: cafe }];
  it("passes a new scene", () => assert.deepEqual(siblingProblems({ scene: desk }, siblings), []));
  it("flags a scene like a sibling's", () => {
    assert.equal(scenesTooSimilar(cafe, `${cafe} and sunglasses`), true);
    assert.match(siblingProblems({ scene: `${cafe} and sunglasses` }, siblings)[0], /nearly the same as the social-proof/);
  });
});

describe("rewriteTask", () => {
  const current = { angle: "lifestyle" as const, headline: "Latte in hand", cta: "Get in the Loop", show_price: false, scene: "A cafe counter in morning light" };
  const siblings: Sibling[] = [{ angle: "offer", scene: "A flat lay on a desk" }];
  it("regenerate gives the user's words and the other ads, and rewrites only the scene", () => {
    const t = rewriteTask(current, "regenerate", "show it in use", siblings);
    assert.match(t, /"show it in use"/);
    assert.match(t, /- offer: A flat lay on a desk/);
    assert.match(t, /Rewrite only the scene[\s\S]*Copy the angle, headline, CTA and show price word for word/);
  });
  it("photo fits the scene to the photo, with no user words (#267)", () => {
    const t = rewriteTask(current, "photo", "ignored", siblings);
    assert.doesNotMatch(t, /ignored|FEEDBACK/);
    assert.match(t, /Rewrite only the scene so it fits that photo/);
  });
});

describe("repeatedHooks (R13)", () => {
  const h = (...headlines: string[]) => repeatedHooks(headlines.map((headline) => ({ headline })));
  it("flags the same headline, and the same number in two", () => {
    assert.equal(h("Dry feet inside.", "Dry feet inside").length, 1);
    assert.equal(h("70,000+ five-star reviews. Wow.", "Join 70,000 happy hands.").length, 1);
  });
  it("passes different facts", () => assert.deepEqual(h("Dropped from 8 ft. Still smiling.", "70,000+ reviews. Wow.", "Hands full? It stays put."), []));
});
