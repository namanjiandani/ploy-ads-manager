// Unit tests for status-gated tools (#193). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adGate, repairToolCall, turnCalls } from "./gating.ts";

describe("adGate", () => {
  const all = ["editAd", "regenerateAd", "setText", "proposeStandingNote", "askUser"];

  it("offers every tool before a change starts, so a locked ad gets the tool's own refusal", () => {
    assert.deepEqual(adGate([]).activeTools, all);
    assert.deepEqual(adGate([{ toolName: "editAd", output: { ok: false, error: "This ad is approved. Click Edit again to make changes." } }]).activeTools, all);
  });

  it("allows one picture change per turn; the words can still change", () => {
    for (const toolName of ["editAd", "regenerateAd"]) {
      assert.deepEqual(adGate([{ toolName, output: { ok: true, jobId: "j" } }]), { activeTools: ["setText", "proposeStandingNote", "askUser"] });
    }
  });
});

describe("turnCalls", () => {
  it("pairs calls with their outputs; a waiting call has none", () => {
    const steps = [
      { toolCalls: [{ toolCallId: "1", toolName: "setText" }], toolResults: [{ toolCallId: "1", output: { ok: true } }] },
      { toolCalls: [{ toolCallId: "2", toolName: "editAd" }], toolResults: [] },
    ];
    assert.deepEqual(turnCalls(steps), [
      { toolName: "setText", output: { ok: true } },
      { toolName: "editAd", output: undefined },
    ]);
  });
});

describe("repairToolCall", () => {
  const call = (toolName: string, input: unknown) => ({ toolCallId: "c1", toolName, input: JSON.stringify(input) });

  it("keeps the first three options of an askUser with four", async () => {
    const fixed = await repairToolCall({ toolCall: call("askUser", { question: "Which?", options: ["a", "b", "c", "d"] }) });
    assert.deepEqual(JSON.parse(fixed!.input), { question: "Which?", options: ["a", "b", "c"] });
  });

  it("leaves other failures alone", async () => {
    assert.equal(await repairToolCall({ toolCall: call("askUser", { question: "Which?", options: ["a"] }) }), null);
    assert.equal(await repairToolCall({ toolCall: call("editAd", { instruction: "x" }) }), null);
  });
});
