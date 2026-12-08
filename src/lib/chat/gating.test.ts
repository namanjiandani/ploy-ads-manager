// Unit tests for status-gated tools (#193). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adGate, isGenerateDenial, runGate, turnCalls, type AdGateState, type RunGateState, type TurnCall } from "./gating.ts";

const run = (status: RunGateState["status"], proposedBriefs = 0): RunGateState => ({ status, proposedBriefs });
const fresh = { calls: [] as TurnCall[], generateDenied: false };
const forced = (name: string) => ({ activeTools: [name], toolChoice: { type: "tool", toolName: name } });

describe("runGate", () => {
  it("forces writeBriefs first in a briefing run", () => {
    assert.deepEqual(runGate(run("briefing"), fresh), forced("writeBriefs"));
  });

  it("doesn't force writeBriefs twice when the status didn't move", () => {
    const g = runGate(run("briefing"), { calls: [{ toolName: "writeBriefs", output: { error: "x" } }], generateDenied: false });
    assert.deepEqual(g, { activeTools: ["askUser"] });
  });

  it("forces generateAds after a successful write", () => {
    const calls = [{ toolName: "writeBriefs", output: { briefIds: ["a"], angles: ["gift"] } }];
    assert.deepEqual(runGate(run("review", 3), { calls, generateDenied: false }), forced("generateAds"));
  });

  it("forces generateAds after a revise that rewrote a brief", () => {
    const calls = [{ toolName: "reviseBriefs", output: { revised: [{ briefId: "a" }], refused: [] } }];
    assert.deepEqual(runGate(run("review", 3), { calls, generateDenied: false }), forced("generateAds"));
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

  it("offers no generateAds with no waiting briefs (a failed write leaves review with none)", () => {
    const g = runGate(run("review", 0), fresh);
    assert.ok(!g.activeTools.includes("generateAds"));
    assert.ok(g.activeTools.includes("writeBriefs"));
  });

  it("offers every tool in review with waiting briefs", () => {
    const g = runGate(run("review", 2), fresh);
    assert.deepEqual(new Set(g.activeTools), new Set(["writeBriefs", "reviseBriefs", "generateAds", "saveArtifact", "proposeStandingNote", "askUser"]));
    assert.equal(g.toolChoice, undefined);
  });

  it("doesn't offer generateAds twice in one turn", () => {
    const calls = [{ toolName: "writeBriefs", output: {} }, { toolName: "generateAds" }];
    const g = runGate(run("review", 2), { calls, generateDenied: false });
    assert.ok(!g.activeTools.includes("generateAds"));
    assert.equal(g.toolChoice, undefined);
  });

  it("after Cancel, offers no brief tools until the user answers", () => {
    assert.deepEqual(runGate(run("review", 3), { calls: [], generateDenied: true }), { activeTools: ["saveArtifact", "proposeStandingNote", "askUser"] });
  });

  it("closes brief tools in generated and cancelled runs", () => {
    for (const status of ["generated", "cancelled"] as const) {
      assert.deepEqual(runGate(run(status, 0), fresh), { activeTools: ["saveArtifact", "proposeStandingNote", "askUser"] });
    }
  });
});

describe("adGate", () => {
  const ad = (over: Partial<AdGateState>): AdGateState => ({ status: "ready", approved: false, rejected: false, hasImage: true, ...over });

  it("offers edit and regenerate on a ready or failed ad", () => {
    assert.deepEqual(adGate(ad({})).activeTools, ["editAd", "regenerateAd", "proposeStandingNote", "askUser"]);
    assert.deepEqual(adGate(ad({ status: "failed" })).activeTools, ["editAd", "regenerateAd", "proposeStandingNote", "askUser"]);
  });

  it("locks approved, rejected and running ads", () => {
    for (const over of [{ approved: true }, { rejected: true }, { status: "generating" as const }, { status: "queued" as const }, { status: "checking_text" as const }]) {
      assert.deepEqual(adGate(ad(over)), { activeTools: ["proposeStandingNote", "askUser"] });
    }
  });

  it("offers regenerate but not edit with no image", () => {
    assert.deepEqual(adGate(ad({ status: "failed", hasImage: false })).activeTools, ["regenerateAd", "proposeStandingNote", "askUser"]);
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
