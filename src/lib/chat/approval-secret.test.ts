// Unit tests for the approval secret (#88). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { approvalSecret } from "./approval-secret.ts";

describe("approvalSecret", () => {
  it("returns the secret when set", () => {
    assert.equal(approvalSecret({ NODE_ENV: "production", AI_APPROVAL_SECRET: "s" }), "s");
  });

  it("throws in production without it", () => {
    assert.throws(() => approvalSecret({ NODE_ENV: "production" }), /AI_APPROVAL_SECRET/);
    assert.throws(() => approvalSecret({ NODE_ENV: "development", VERCEL_ENV: "production", AI_APPROVAL_SECRET: "" }), /AI_APPROVAL_SECRET/);
  });

  it("only warns in development", () => {
    assert.equal(approvalSecret({ NODE_ENV: "development" }), undefined);
    assert.equal(approvalSecret({}), undefined);
  });
});
