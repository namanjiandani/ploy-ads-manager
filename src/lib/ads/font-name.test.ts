import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanFamily, spaced } from "./font-name.ts";

test("cleanFamily takes the first real family", () => {
  assert.equal(cleanFamily("Exo_2"), "Exo 2");
  assert.equal(cleanFamily("'Exo 2', sans-serif"), "Exo 2");
  assert.equal(cleanFamily("system-ui"), null);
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
