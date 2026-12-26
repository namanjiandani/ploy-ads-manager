import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanFamily, isSerif, spaced } from "./font-name.ts";

test("cleanFamily takes the first real family", () => {
  assert.equal(cleanFamily("Exo_2"), "Exo 2");
  assert.equal(cleanFamily("'Exo 2', sans-serif"), "Exo 2");
  assert.equal(cleanFamily("Freight-Big-Pro"), "Freight Big Pro");
  for (const f of ["system-ui", "-apple-system", "BlinkMacSystemFont", "sans-serif", "ui-serif", "serif"]) assert.equal(cleanFamily(f), null, f);
  assert.equal(cleanFamily("Helvetica Neue, Arial"), null);
  assert.equal(cleanFamily("x}body{"), null);
  assert.equal(cleanFamily(null), null);
});

test("spaced puts back the spaces a theme dropped", () => {
  assert.equal(spaced("Exo2"), "Exo 2");
  assert.equal(spaced("OpenSans"), "Open Sans");
  assert.equal(spaced("Archivo"), "Archivo");
  assert.equal(spaced("DM Sans"), "DM Sans");
});

test("isSerif reads the generic name that ends a font stack", () => {
  assert.equal(isSerif(["Domaine Display", "serif"]), true);
  assert.equal(isSerif(["Acumin Pro", "Helvetica Neue", "sans-serif"]), false);
  assert.equal(isSerif(["Modern Era"]), null);
  assert.equal(isSerif(null), null);
});
