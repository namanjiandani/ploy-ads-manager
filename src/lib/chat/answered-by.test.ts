// Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { answeredBy } from "./answered-by.ts";

const CHAT = "anthropic/claude-haiku-5.5";
const FALLBACK = "openai/gpt-6-luna";
const from = (reported: string | undefined) => answeredBy(reported, [CHAT, FALLBACK]);

describe("answeredBy", () => {
  it("knows the chat model however the Gateway spells it", () => {
    for (const name of ["claude-haiku-5-5", "claude-haiku-5.5", CHAT, undefined]) assert.equal(from(name), CHAT);
  });

  it("still names the fallback when it answered", () => {
    assert.equal(from("gpt-6-luna"), FALLBACK);
    assert.equal(from(FALLBACK), FALLBACK);
  });

  it("keeps a model it doesn't know, including another version", () => {
    assert.equal(from("claude-haiku-5-6"), "claude-haiku-5-6");
    assert.equal(from("mystery-1"), "mystery-1");
  });
});
