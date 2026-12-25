// Unit tests for the product ad templates (R13). Run with `pnpm test`.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { kindOf, suggestTemplates, TEMPLATES, templatesFor, type ProductKind } from "./templates.ts";

const KINDS: ProductKind[] = ["food", "beauty", "fashion", "home", "general"];

describe("product ad templates", () => {
  it("each has its own id and a thumbnail", () => {
    assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
    for (const t of TEMPLATES) assert.ok(existsSync(`public/templates/${t.id}.jpg`), t.id);
  });
  it("suggests six different templates that the product is offered, all year", () => {
    for (const kind of KINDS)
      for (let m = 0; m < 12; m++) {
        const ids = suggestTemplates(kind, new Date(2026, m, 15));
        assert.equal(new Set(ids).size, 6, `${kind} ${m}`);
        for (const id of ids) assert.ok(templatesFor(kind).some((t) => t.id === id), `${kind} ${id}`);
      }
  });
  it("puts a model only on clothes", () => {
    assert.ok(templatesFor("fashion").some((t) => t.id === "on-model"));
    assert.ok(!templatesFor("home").some((t) => t.id === "on-model"));
  });
  it("sorts products by Shopify's type, then the title", () => {
    const kind = (productType: string | null, title = "") => kindOf({ productType, title });
    assert.equal(kind("Canned Seafood"), "food");
    assert.equal(kind("Skincare"), "beauty");
    assert.equal(kind("Shoes"), "fashion");
    assert.equal(kind("Drinkware"), "home");
    assert.equal(kind(null, "Woven wool scarf"), "fashion");
    assert.equal(kind("cases", "Gingerbread Lane"), "general");
    assert.equal(kind("Phone Cases", "Coffee Dots"), "general");
    assert.equal(kind(null, "Mystery thing"), "general");
  });
});
