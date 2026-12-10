// Unit tests for the briefing sweep's choice (#273). Run with `pnpm test`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS } from "../limits.ts";
import { sweepChoice } from "./briefing-sweep.ts";

const now = Date.parse("2026-12-09T12:00:00Z");
const ago = (ms: number) => new Date(now - ms).toISOString();

describe("sweepChoice", () => {
  it("cancels a run with no messages once it's older than phantomMs", () => {
    const old = { id: "a", created_at: ago(LIMITS.run.phantomMs + 1000), updated_at: ago(LIMITS.run.phantomMs + 1000), messageTimes: [] };
    assert.deepEqual(sweepChoice([old], now), { cancel: ["a"], review: [] });
  });

  it("leaves a young run with no messages alone (its first message may be on its way)", () => {
    const young = { id: "b", created_at: ago(5000), updated_at: ago(5000), messageTimes: [] };
    assert.deepEqual(sweepChoice([young], now), { cancel: [], review: [] });
  });

  it("moves a run with messages to review once it's stale, never cancels it", () => {
    const stale = ago(LIMITS.run.briefingStaleMs + 1000);
    const run = { id: "c", created_at: stale, updated_at: stale, messageTimes: [stale] };
    assert.deepEqual(sweepChoice([run], now), { cancel: [], review: ["c"] });
  });

  it("keeps a run with messages whose turn may still be running", () => {
    const stale = ago(LIMITS.run.briefingStaleMs + 1000);
    const run = { id: "d", created_at: stale, updated_at: stale, messageTimes: [stale, ago(60_000)] };
    assert.deepEqual(sweepChoice([run], now), { cancel: [], review: [] });
  });
});
