// Unit tests for the art-direction code checks (Track 5). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { archetypeDiversity, checkPlans, kitHexes, propProblem, type ArtDirectionPlan } from "./art-direction-rules.ts";

const plan = (over: Partial<ArtDirectionPlan> = {}): ArtDirectionPlan => ({
  angle: "feature",
  archetype: "texture_macro",
  camera: { angle: "eye_level", distance: "close_up" },
  product: { frame_share: 40, position: "center", resting_surface: "pale travertine slab" },
  lighting: "soft north window light from the left",
  surface: "warm off-white plaster wall",
  props: ["a linen napkin"],
  palette_lead: "natural",
  type_plan: "negative_space",
  scene: "The tube on travertine, a swipe of cream beside it.",
  ...over,
});
const ctx = { angles: ["feature", "lifestyle", "gift"], kitColors: { primary: "#1F1F1F", accent: "#E8C4B8", background: null }, brandName: "Dieux", placement: "website" as const };
const set = () => [plan(), plan({ angle: "lifestyle", archetype: "lifestyle_in_use" }), plan({ angle: "gift", archetype: "gift_moment" })];

describe("checkPlans", () => {
  it("passes a varied, valid set", () => {
    assert.deepEqual(checkPlans(set(), ctx), []);
  });
  it("needs at least two archetypes", () => {
    const same = set().map((p) => ({ ...p, archetype: "hero_still_life" as const }));
    assert.ok(checkPlans(same, ctx).some((p) => p.includes("at least two different archetypes")));
  });
  it("takes a kit hex in any case, or natural, and nothing else", () => {
    assert.deepEqual(checkPlans([plan({ palette_lead: "#e8c4b8" }), ...set().slice(1)], ctx), []);
    assert.ok(checkPlans([plan({ palette_lead: "#ff0000" }), ...set().slice(1)], ctx).some((p) => p.includes("isn't a kit colour")));
  });
  it("keeps the product inside the website hero zone", () => {
    assert.ok(checkPlans([plan({ product: { frame_share: 55, position: "center", resting_surface: "x" } }), ...set().slice(1)], ctx).some((p) => p.includes("frame_share")));
    assert.ok(checkPlans([plan({ product: { frame_share: 40, position: "lower_center", resting_surface: "x" } }), ...set().slice(1)], ctx).some((p) => p.includes("position")));
  });
  it("puts the Instagram product low", () => {
    const ig = { ...ctx, placement: "instagram" as const };
    const low = set().map((p) => ({ ...p, product: { ...p.product, position: "lower_center" as const } }));
    assert.deepEqual(checkPlans(low, ig), []);
    assert.ok(checkPlans(set(), ig).some((p) => p.includes("would overlap the text")));
  });
  it("matches plans to briefs by order and count", () => {
    assert.ok(checkPlans(set().slice(0, 2), ctx).some((p) => p.includes("exactly 3 plans")));
    assert.ok(checkPlans([plan({ angle: "gift" }), ...set().slice(1)], ctx).some((p) => p.includes('set its angle to "feature"')));
  });
  it("allows at most 3 props", () => {
    assert.ok(checkPlans([plan({ props: ["a", "b", "c", "d"] }), ...set().slice(1)], ctx).some((p) => p.includes("at most 3")));
  });
});

describe("propProblem", () => {
  it("passes plain generic objects", () => {
    for (const p of ["a linen napkin", "ceramic cup of black coffee", "sprig of eucalyptus", "blank kraft gift tag", "plain white card"]) assert.equal(propProblem(p, "Dieux"), null, p);
  });
  it("flags brand names, the store's own name and proper nouns", () => {
    assert.match(propProblem("an iPhone 16", "Dieux")!, /brand/);
    assert.match(propProblem("a Dieux tote", "Dieux")!, /brand/);
    assert.match(propProblem("a Chemex carafe", "Fellow")!, /brand/);
    assert.match(propProblem("a mug from Heath Ceramics", "Fellow")!, /brand or product name/);
  });
  it("flags props that carry text or logos", () => {
    for (const p of ["a folded newspaper", "handwritten note", "gift tag", "logo tote bag", "a coffee table book"]) assert.ok(propProblem(p, "Fellow"), p);
  });
});

describe("helpers", () => {
  it("kitHexes keeps valid hexes, lower-cased and deduplicated", () => {
    assert.deepEqual(kitHexes({ a: "#ABCDEF", b: "#abcdef", c: "red", d: null }), ["#abcdef"]);
  });
  it("archetypeDiversity counts distinct archetypes", () => {
    assert.equal(archetypeDiversity(set()), 3);
  });
});
