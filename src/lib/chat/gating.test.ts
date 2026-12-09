// Unit tests for status-gated tools (#193). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NOTE_AFTER_WRITE, adGate, isGenerateDenial, repairToolCall, runGate, turnCalls, type RunGateState, type TurnCall } from "./gating.ts";

const run = (status: RunGateState["status"], proposedBriefs = 0): RunGateState => ({ status, proposedBriefs });
const fresh = { calls: [] as TurnCall[], generateDenied: false };
const generateNext = { activeTools: ["generateAds", "proposeStandingNote"], toolChoice: { type: "tool", toolName: "generateAds" } };

describe("runGate", () => {
  it("forces writeBriefs alone first in a briefing run, so no approval pauses the turn before it (#220)", () => {
    assert.deepEqual(runGate(run("briefing"), fresh), {
      activeTools: ["writeBriefs"],
      toolChoice: "required",
    });
  });

  it("doesn't force writeBriefs twice when the status didn't move", () => {
    const g = runGate(run("briefing"), { calls: [{ toolName: "writeBriefs", output: { error: "x" } }], generateDenied: false });
    assert.deepEqual(g, { activeTools: ["askUser"] });
  });

  it("forces generateAds, with a note allowed alongside, after a successful write", () => {
    const calls = [{ toolName: "writeBriefs", output: { briefIds: ["a"], angles: ["gift"] } }];
    assert.deepEqual(runGate(run("review", 3), { calls, generateDenied: false }), generateNext);
  });

  it("tells the model a note tried in the forced write step didn't run (#220)", () => {
    const calls = [{ toolName: "writeBriefs", output: { briefIds: ["a"], angles: ["gift"] } }, { toolName: "proposeStandingNote" }];
    assert.deepEqual(runGate(run("review", 3), { calls, generateDenied: false }), { ...generateNext, toolChoice: { type: "tool", toolName: "proposeStandingNote" }, steer: NOTE_AFTER_WRITE });
  });

  it("forces generateAds after a write when a hidden generateAds was refused in the write step", () => {
    const calls = [{ toolName: "writeBriefs", output: { briefIds: ["a"], angles: ["gift"] } }, { toolName: "generateAds" }];
    assert.deepEqual(runGate(run("review", 3), { calls, generateDenied: false }), generateNext);
  });

  it("forces generateAds after a revise that rewrote a brief", () => {
    const calls = [{ toolName: "reviseBriefs", output: { revised: [{ briefId: "a" }], refused: [] } }];
    assert.deepEqual(runGate(run("review", 3), { calls, generateDenied: false }), generateNext);
  });

  it("doesn't force generateAds after a failed write or a fully refused revise", () => {
    for (const call of [
      { toolName: "writeBriefs", output: { briefIds: [], angles: [], error: "Brief writing failed." } },
      { toolName: "reviseBriefs", output: { revised: [], refused: [{ briefId: "a", error: "no" }] } },
    ]) {
      const g = runGate(run("review", 3), { calls: [call], generateDenied: false });
      assert.equal(g.toolChoice, undefined);
      assert.ok(g.activeTools.includes("reviseBriefs"));
    }
  });

  it("doesn't force generateAds with no waiting briefs", () => {
    const calls = [{ toolName: "writeBriefs", output: { briefIds: [], angles: [] } }];
    assert.equal(runGate(run("review", 0), { calls, generateDenied: false }).toolChoice, undefined);
  });

  it("offers every tool otherwise, in every status, so a closed run gets the tools' own refusals", () => {
    for (const state of [run("review", 2), run("review", 0), run("generated"), run("cancelled")]) {
      const g = runGate(state, fresh);
      assert.deepEqual(new Set(g.activeTools), new Set(["writeBriefs", "reviseBriefs", "generateAds", "saveArtifact", "proposeStandingNote", "askUser"]));
      assert.equal(g.toolChoice, undefined);
    }
  });

  it("doesn't offer generateAds twice in one turn", () => {
    const calls = [{ toolName: "writeBriefs", output: {} }, { toolName: "generateAds", output: { adIds: [] } }];
    const g = runGate(run("review", 2), { calls, generateDenied: false });
    assert.ok(!g.activeTools.includes("generateAds"));
    assert.equal(g.toolChoice, undefined);
  });

  it("after Cancel, offers no brief tools until the user answers", () => {
    assert.deepEqual(runGate(run("review", 3), { calls: [], generateDenied: true }), { activeTools: ["saveArtifact", "proposeStandingNote", "askUser"] });
  });
});

describe("adGate", () => {
  const all = ["editAd", "regenerateAd", "proposeStandingNote", "askUser"];

  it("offers every tool before a change starts, so a locked ad gets the tool's own refusal", () => {
    assert.deepEqual(adGate([]).activeTools, all);
    assert.deepEqual(adGate([{ toolName: "editAd", output: { ok: false, error: "This ad is approved. Click Edit again to make changes." } }]).activeTools, all);
  });

  it("allows one change per turn", () => {
    for (const toolName of ["editAd", "regenerateAd"]) {
      assert.deepEqual(adGate([{ toolName, output: { ok: true, jobId: "j" } }]), { activeTools: ["proposeStandingNote", "askUser"] });
    }
  });
});

describe("turnCalls", () => {
  it("pairs calls with their outputs; a waiting call has none", () => {
    const steps = [
      { toolCalls: [{ toolCallId: "1", toolName: "writeBriefs" }], toolResults: [{ toolCallId: "1", output: { briefIds: [] } }] },
      { toolCalls: [{ toolCallId: "2", toolName: "generateAds" }], toolResults: [] },
    ];
    assert.deepEqual(turnCalls(steps), [
      { toolName: "writeBriefs", output: { briefIds: [] } },
      { toolName: "generateAds", output: undefined },
    ]);
  });
});

describe("isGenerateDenial", () => {
  const msg = (state: string, approved?: boolean) => ({ role: "assistant", parts: [{ type: "tool-generateAds", state, approval: { approved } }] });

  it("is true only for a fresh Cancel", () => {
    assert.equal(isGenerateDenial(msg("approval-responded", false)), true);
    assert.equal(isGenerateDenial(msg("approval-responded", true)), false);
    assert.equal(isGenerateDenial(msg("output-denied", false)), false);
    assert.equal(isGenerateDenial({ role: "user", parts: [] }), false);
    assert.equal(isGenerateDenial(undefined), false);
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
