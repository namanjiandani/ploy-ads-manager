// Unit tests for the brief copy lint and rewrite checks (#226). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { asksForNewAngle, copyLint, offerCode, rewriteAngleChoices, rewriteAngles, rewriteTask, scenesTooSimilar, siblingProblems, type RewriteMode, type Sibling } from "./lint.ts";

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

describe("asksForNewAngle", () => {
  it("is true for a different message", () => {
    for (const s of ["lead with the gift idea instead", "make it about the reviews", "focus on the wool", "try a lifestyle angle", "lead with the sale"]) assert.equal(asksForNewAngle(s), true, s);
  });
  it("is false for copy and image tweaks", () => {
    for (const s of ["shorter headline, punchier", "put it on a beach instead", "make the CTA less pushy", "use the matte green one instead of the black", "warmer light"]) assert.equal(asksForNewAngle(s), false, s);
  });
});

describe("rewriteAngleChoices", () => {
  const allowed = ["problem-solution", "social-proof", "lifestyle", "gift", "feature"] as const;
  const siblings: Sibling[] = [
    { angle: "social-proof", scene: "s" },
    { angle: "feature", scene: "f" },
  ];
  it("locks the angle", () => {
    assert.deepEqual(rewriteAngleChoices([...allowed], "problem-solution", siblings, true), ["problem-solution"]);
  });
  it("otherwise offers the current angle and the ones no sibling uses", () => {
    assert.deepEqual(rewriteAngleChoices([...allowed], "problem-solution", siblings, false), ["problem-solution", "lifestyle", "gift"]);
  });
});

describe("siblingProblems", () => {
  const cafe = "Casual cafe snapshot in warm window light, a woman holds the checkered case with a finger in the loop beside a coffee cup";
  const desk = "Overhead close-up on a pale blue desk in soft afternoon light, the case lies back-up next to a notebook and a pen";
  const siblings: Sibling[] = [{ angle: "social-proof", scene: cafe }];
  const current = { angle: "feature" as const, headline: "Feel that pebbled silicone" };
  it("passes a new scene and angle", () => {
    assert.deepEqual(siblingProblems({ angle: "feature", headline: "New line", scene: desk }, current, siblings, "revise"), []);
  });
  it("flags a scene like a sibling's", () => {
    assert.equal(scenesTooSimilar(cafe, `${cafe} and sunglasses`), true);
    assert.match(siblingProblems({ angle: "feature", headline: "x", scene: `${cafe} and sunglasses` }, current, siblings, "regenerate")[0], /nearly the same as the social-proof/);
  });
  it("flags a changed angle a sibling already has", () => {
    assert.match(siblingProblems({ angle: "social-proof", headline: "x", scene: desk }, current, siblings, "revise")[0], /already uses the social-proof angle/);
  });
  it("flags a fresh rewrite that keeps the headline", () => {
    assert.match(siblingProblems({ angle: "feature", headline: "feel that pebbled silicone ", scene: desk }, current, siblings, "fresh")[0], /headline is the current one/);
    assert.deepEqual(siblingProblems({ angle: "feature", headline: "Feel that pebbled silicone", scene: desk }, current, siblings, "revise"), [], "revise may keep it");
  });
});

describe("rewrite modes", () => {
  const allowed = ["offer", "problem-solution", "social-proof", "lifestyle", "gift", "feature"] as const;
  const current = { angle: "lifestyle" as const, headline: "Latte in hand", cta: "Get in the Loop", show_price: false, scene: "A cafe counter in morning light" };
  const siblings: Sibling[] = [
    { angle: "problem-solution", scene: "An entryway, hands full" },
    { angle: "offer", scene: "A flat lay on a desk" },
  ];
  const angles = (mode: RewriteMode, feedback: string) => rewriteAngles({ allowed: [...allowed], current, mode, feedback, siblings });

  it("fresh always keeps the angle", () => {
    assert.deepEqual(angles("fresh", ""), ["lifestyle"]);
  });
  it("revise keeps the angle unless the instruction asks for a new message, then only free angles", () => {
    assert.deepEqual(angles("revise", "put it on a beach instead"), ["lifestyle"]);
    assert.deepEqual(angles("revise", "lead with the gift idea instead"), ["lifestyle", "social-proof", "gift", "feature"]);
  });
  it("regenerate may move to any allowed angle (\"lead with the sale\")", () => {
    assert.deepEqual(angles("regenerate", "lead with the sale"), [...allowed]);
  });
  it("each mode gets its own task text; fresh has no user words", () => {
    const revise = rewriteTask(current, "revise", "shorter headline", siblings);
    assert.match(revise, /INSTRUCTION FROM THE MARKETER\n"shorter headline"/);
    assert.match(revise, /copy every other field word for word/);
    assert.match(revise, /- offer: A flat lay on a desk/);
    assert.match(rewriteTask(current, "regenerate", "simpler"), /FEEDBACK FROM THE MARKETER ON THE DRAWN AD\n"simpler"[\s\S]*Rewrite the scene to fix what the feedback is about/);
    const fresh = rewriteTask(current, "fresh", "ignored", siblings);
    assert.doesNotMatch(fresh, /ignored|MARKETER/);
    assert.match(fresh, /new execution of this brief's angle/);
  });
  it("photo keeps the angle and asks for the scene only, with no user words (#267)", () => {
    assert.deepEqual(angles("photo", "lead with the sale"), ["lifestyle"]);
    const photo = rewriteTask(current, "photo", "ignored", siblings);
    assert.doesNotMatch(photo, /ignored|INSTRUCTION|FEEDBACK/);
    assert.match(photo, /Rewrite only the scene so it fits that photo/);
    assert.match(photo, /Copy the angle, headline, CTA and show price word for word/);
  });
});
