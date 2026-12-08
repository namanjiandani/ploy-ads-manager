// Unit tests for the brand look mapping (#223). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { colorsFrom, isSeasonalLogo, looksBlank, orderLogoCandidates } from "./look.ts";

describe("colorsFrom", () => {
  it("drops Shopify's default blues from primary and accent (allbirds' stored branding)", () => {
    const c = colorsFrom({ colors: { link: "#136F99", accent: "#136F99", primary: "#1990C6", background: "#ECE9E2", textPrimary: "#000000" } });
    assert.deepEqual(c, { primary: null, accent: null, background: "#ECE9E2", text: "#000000" });
  });

  it("falls back to secondary only when it isn't a default blue too (Dieux's stored branding)", () => {
    const c = colorsFrom({ colors: { link: "#1990C6", accent: "#1990C6", primary: "#404972", secondary: "#136F99", background: "#FDFAF7", textPrimary: "#2E2E2E" } });
    assert.deepEqual(c, { primary: "#404972", accent: null, background: "#FDFAF7", text: "#2E2E2E" });
    assert.equal(colorsFrom({ colors: { accent: "#1990c6", secondary: "#D32F2F" } })?.accent, "#D32F2F");
  });

  it("keeps a brand's own colours (Loopy, Fishwife)", () => {
    assert.deepEqual(colorsFrom({ colors: { primary: "#8FE8B3", accent: "#8FE8B3", background: "#FFFFFF", textPrimary: "#000000" } }), {
      primary: "#8FE8B3",
      accent: "#8FE8B3",
      background: "#FFFFFF",
      text: "#000000",
    });
    assert.equal(colorsFrom({ colors: { primary: "#fc6", accent: "#D32F2F" } })?.primary, "#FFCC66");
  });
});

describe("orderLogoCandidates", () => {
  const og = "https://www.loopycases.com/cdn/shop/files/shopify_logo_dark.png?v=1";

  it("puts the header logo first (Fellow: og:image is a product photo)", () => {
    const header = "https://fellowproducts.com/cdn/shop/files/Fellow_Wordmark.svg?v=1&width=600";
    assert.deepEqual(
      orderLogoCandidates("https://fellowproducts.com/cdn/shop/files/Fellow-Web-Share-v2.jpg", header).map((c) => c.source),
      ["header", "og"],
    );
  });

  it("puts og:image first when the header logo's file name is seasonal (Loopy's 2026-xmas logo)", () => {
    const header = "https://www.loopycases.com/cdn/shop/files/2026-xmas-Loopy-logo-site.png?height=160&v=1795231896";
    assert.deepEqual(orderLogoCandidates(og, header).map((c) => c.source), ["og", "header"]);
  });

  it("keeps whichever exists", () => {
    assert.deepEqual(orderLogoCandidates(og, null).map((c) => c.source), ["og"]);
    assert.deepEqual(orderLogoCandidates(null, og).map((c) => c.source), ["header"]);
    assert.deepEqual(orderLogoCandidates(null, null), []);
  });

  it("reads only the file name, not the domain or query", () => {
    assert.equal(isSeasonalLogo("https://holidaycases.com/files/logo.png?v=christmas"), false);
    assert.equal(isSeasonalLogo("https://x.com/files/Logo_Black-Friday.png"), true);
    assert.equal(isSeasonalLogo("https://x.com/files/halloween%20logo.png"), true);
  });
});

describe("looksBlank", () => {
  const ch = (min: number, max: number) => ({ min, max });

  it("flags a fully transparent canvas", () => {
    assert.equal(looksBlank({ channels: [ch(0, 255), ch(0, 255), ch(0, 255), ch(0, 0)] }, true), true);
  });

  it("flags a single flat colour", () => {
    assert.equal(looksBlank({ channels: [ch(255, 255), ch(255, 255), ch(255, 255)] }, false), true);
    assert.equal(looksBlank({ channels: [ch(254, 255), ch(254, 255), ch(254, 255), ch(255, 255)] }, true), true);
  });

  it("keeps a white logo on transparency and an ordinary logo", () => {
    assert.equal(looksBlank({ channels: [ch(255, 255), ch(255, 255), ch(255, 255), ch(0, 255)] }, true), false);
    assert.equal(looksBlank({ channels: [ch(0, 255), ch(10, 240), ch(3, 250)] }, false), false);
  });
});
