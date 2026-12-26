// Unit tests for the product ad templates (R13). Run with `pnpm test`.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { findTemplate, kindOf, STORE_PHOTO, styleTemplate, suggestTemplates, templateById, templatePrompt, TEMPLATES, templatesFor, templateThumb, usesPictureStyle, type ProductKind } from "./templates.ts";

const KINDS: ProductKind[] = ["food", "beauty", "fashion", "home", "tech", "general"];

describe("product ad templates", () => {
  it("each has its own id and a thumbnail", () => {
    assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
    for (const kind of KINDS) for (const t of TEMPLATES) if (t.id !== STORE_PHOTO) assert.ok(existsSync(`public${templateThumb(t.id, kind)}`), `${kind} ${t.id}`);
  });
  it("suggests six different templates that the product is offered, all year", () => {
    for (const kind of KINDS)
      for (let m = 0; m < 12; m++) {
        const ids = suggestTemplates(kind, new Date(2026, m, 15)).map((s) => s.id);
        assert.equal(new Set(ids).size, 6, `${kind} ${m}`);
        for (const id of ids) assert.ok(templatesFor(kind).some((t) => t.id === id), `${kind} ${id}`);
      }
  });
  it("starts every product with the store's own photo, until it has an ad from it", () => {
    for (const kind of KINDS)
      for (const month of [0, 6]) {
        assert.equal(suggestTemplates(kind, new Date(2026, month, 15))[0].id, STORE_PHOTO);
        assert.ok(!suggestTemplates(kind, new Date(2026, month, 15), new Set([STORE_PHOTO])).some((s) => s.id === STORE_PHOTO));
      }
  });
  it("gives every kind of product its own first picks", () => {
    const firsts = KINDS.map((k) => suggestTemplates(k, new Date(2026, 6, 15)).map((s) => s.id).join());
    assert.equal(new Set(firsts).size, KINDS.length);
  });
  it("suggests templates the product has no ads from first, and still six once most are used", () => {
    const july = new Date(2026, 6, 15);
    for (const kind of KINDS) {
      const first = suggestTemplates(kind, july).map((s) => s.id);
      const next = suggestTemplates(kind, july, new Set(first)).map((s) => s.id);
      assert.equal(new Set(next).size, 6, kind);
      const fresh = next.filter((id) => !first.includes(id));
      assert.ok(fresh.length >= 3, `${kind} ${fresh}`);
      assert.deepEqual(next.slice(0, fresh.length), fresh);
    }
  });
  it("never suggests In use, even once everything else is used, but still offers it", () => {
    const others = new Set(TEMPLATES.map((t) => t.id).filter((id) => id !== "in-use"));
    for (const kind of KINDS) {
      for (const month of [0, 6]) assert.ok(!suggestTemplates(kind, new Date(2026, month, 15), others).some((s) => s.id === "in-use"), kind);
      assert.ok(templatesFor(kind).some((t) => t.id === "in-use"), kind);
    }
  });
  it("lets the scene decide the camera once the user asks for another picture, and keeps the look", () => {
    const flat = templateById("flat-lay")!;
    assert.match(templatePrompt(flat, false).framing!, /straight down/);
    assert.doesNotMatch(templatePrompt(flat, true).framing!, /straight down/);
    const paint = templateById("watercolour")!;
    assert.equal(templatePrompt(paint, true).look, paint.look);
    assert.equal(templatePrompt(templateById("golden-hour")!, true).framing, undefined);
  });
  it("knows which templates the brand's picture style reaches", () => {
    assert.equal(usesPictureStyle("studio"), false);
    assert.equal(usesPictureStyle("golden-hour"), true);
    assert.equal(usesPictureStyle(null), true);
    assert.equal(usesPictureStyle(STORE_PHOTO), false);
    assert.equal(usesPictureStyle("5b0c1f0e-0000-4000-8000-000000000000"), false, "one of the brand's own");
  });
  it("turns one of the brand's own styles into a template, and finds both sorts", () => {
    const style = { id: "5b0c1f0e-0000-4000-8000-000000000000", name: "Neon night", description: "Wet street, neon light." };
    const t = findTemplate(style.id, [style])!;
    assert.deepEqual(t, styleTemplate(style));
    assert.match(t.shot, /Wet street, neon light\./);
    assert.match(t.look!, /Wet street, neon light\./);
    assert.match(templatePrompt(t, false).framing!, /top third/);
    assert.equal(findTemplate("studio", [style])?.name, "Studio");
    assert.equal(findTemplate("gone", [style]), undefined);
    assert.equal(findTemplate(null, [style]), undefined);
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
    assert.equal(kind("cases", "Gingerbread Lane"), "tech");
    assert.equal(kind("Phone Cases", "Coffee Dots"), "tech");
    assert.equal(kind("Accessories", "Coffee Dots"), "general");
    assert.equal(kind("Bedding", "Linen pillow case"), "home");
    assert.equal(kind(null, "Mystery thing"), "general");
  });
});
