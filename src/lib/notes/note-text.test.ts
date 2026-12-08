// Unit tests for the avoid note guard. Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { avoidTextProblem } from "./note-text.ts";

describe("avoidTextProblem", () => {
  it("accepts a bare term or short phrase", () => {
    for (const t of ["grip", "indestructible", "military-grade", "best in class", "it's unbreakable"]) assert.equal(avoidTextProblem(t), null, t);
  });

  it("rejects a sentence", () => {
    for (const t of ["Never say grip in any ad", "grip.", "Don't claim it's indestructible!", "avoid: cheap", "no words like cheap or budget please", "cheap or budget", "cheap, budget"]) {
      assert.match(avoidTextProblem(t) ?? "", /kind "rule"/, t);
    }
  });
});
