// Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { omitFiles } from "./omit-files.ts";

const bytes = Buffer.from(Array.from({ length: 3000 }, (_, i) => (i * 37) % 256));

describe("omitFiles", () => {
  it("drops file bytes in every form they are logged in", () => {
    const logged = {
      base64: bytes.toString("base64"),
      base64url: bytes.toString("base64url"),
      dataUrl: `data:image/png;base64,${bytes.toString("base64")}`,
      inJsonText: JSON.stringify({ data: bytes.toString("base64") }),
      raw: new Uint8Array(bytes),
      buffer: JSON.parse(JSON.stringify(bytes)),
      typedArray: JSON.parse(JSON.stringify(new Uint8Array(bytes))),
      nested: [{ content: [{ type: "file", file: { base64Data: bytes.toString("base64") } }] }],
    };
    assert.deepEqual(omitFiles(logged), {
      base64: "[file omitted]",
      base64url: "[file omitted]",
      dataUrl: "[file omitted]",
      inJsonText: '{"data":"[file omitted]"}',
      raw: "[file omitted]",
      buffer: "[file omitted]",
      typedArray: "[file omitted]",
      nested: [{ content: [{ type: "file", file: { base64Data: "[file omitted]" } }] }],
    });
  });

  it("keeps text, urls, numbers and empty values", () => {
    const logged = {
      prompt: "Warm light on a walnut table. ".repeat(200),
      url: `https://cdn.shopify.com/s/files/${"a1/".repeat(40)}cup.jpg?width=2048`,
      metrics: { prompt_tokens: 653, cost_usd: 0.04 },
      none: null,
      ok: true,
    };
    assert.deepEqual(omitFiles(logged), logged);
  });
});
