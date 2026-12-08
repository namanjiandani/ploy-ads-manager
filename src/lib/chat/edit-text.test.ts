// Unit tests for editAd's quoted-text guard (#89). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { quotedFields, quotedTextProblem } from "./edit-text.ts";

const current = { headline: "Drop it. It's fine.", cta: "Shop now" };

describe("quotedFields", () => {
  it("finds a quoted headline and button text", () => {
    assert.deepEqual(quotedFields('Change only the headline to "Summer ready" and the button to “Get yours”'), [
      { field: "headline", text: "Summer ready" },
      { field: "cta", text: "Get yours" },
    ]);
  });

  it("finds nothing in an instruction without quoted text", () => {
    assert.deepEqual(quotedFields("Change only the lighting to warmer, golden-hour light"), []);
  });

  it("doesn't take a quote far from the field name", () => {
    assert.deepEqual(quotedFields('Change only the headline colour to white, keeping the background of the photo the same as "before"'), []);
  });
});

describe("quotedTextProblem", () => {
  it("refuses a quoted new headline without the headline arg", () => {
    const why = quotedTextProblem({ instruction: 'Change only the headline to "Summer ready"' }, current);
    assert.match(why ?? "", /headline: "Summer ready"/);
  });

  it("refuses a quoted new button text without the cta arg", () => {
    const why = quotedTextProblem({ instruction: 'Change only the button text to "Get yours"' }, current);
    assert.match(why ?? "", /cta: "Get yours"/);
  });

  it("refuses a headline arg that differs from the quote", () => {
    const why = quotedTextProblem({ instruction: 'Change only the headline to "Summer ready"', headline: "Summer" }, current);
    assert.match(why ?? "", /headline is "Summer"/);
  });

  it("accepts a matching call, case and spaces aside", () => {
    assert.equal(quotedTextProblem({ instruction: 'Change only the headline to "Summer ready"', headline: " summer ready" }, current), null);
    assert.equal(quotedTextProblem({ instruction: 'Change only the button to "Get yours"', cta: "Get yours" }, current), null);
  });

  it("accepts the current text quoted without an arg", () => {
    assert.equal(quotedTextProblem({ instruction: `Change only the light to warmer; keep the headline "Drop it. It's fine."` }, current), null);
  });

  it("accepts an edit with no quoted text", () => {
    assert.equal(quotedTextProblem({ instruction: "Change only the background: less busy" }, current), null);
  });
});
