// The agent harness (#192, audit Part 4.2): runs one turn of a session the
// way `sessionTurn` does (src/lib/chat/session-turn.ts), with no database.
// - System messages: the real `runInstructions` / `adInstructions` on a
//   fixture state.
// - Tools: the real `runTools` / `adTools` (so the real schemas and
//   descriptions), with each `execute` swapped for a stub that records the
//   call and returns the case's canned output.
// - History: UIMessages, closed and converted exactly like a real turn.
// - The call: `generateText` with the same model role, stop condition,
//   approvals and status gate (`prepareStep`, #193). An approval or an
//   `askUser` ends the turn, as in the app.
// Left out on purpose: `sessionTurn`'s `stepTelemetry` (it writes `ai_calls`
// rows to the hosted database) and the Gateway fallback model (a fallback
// answer would be scored as the model under test).
import { NoSuchToolError, convertToModelMessages, generateText, isStepCount, type ToolSet, type UIMessage } from "ai";
import { AD_APPROVALS, AD_WAITING_NOTES, adInstructions, adTools, type AdState } from "@/lib/chat/ad-session";
import { RUN_APPROVALS, RUN_WAITING_NOTES, runInstructions, runTools, type RunState } from "@/lib/chat/run-session";
import { adGate, isGenerateDenial, repairToolCall, runGate, turnCalls, withSteer, type Gate, type TurnCall } from "@/lib/chat/gating";
import { quotedTextProblem } from "@/lib/chat/edit-text";
import { closeWaitingCalls } from "@/lib/chat/stream";
import type { NoteRow } from "@/lib/notes/notes";
import { REVISED } from "./fixtures";

/** One tool call the model made, in order. */
export type Call = {
  step: number;
  tool: string;
  input: Record<string, unknown>;
  /**
   * executed: the stub ran. approval: the turn paused on the user's approval. client: `askUser`.
   * invalid: input failed the schema. gated: a tool the status gate didn't offer in that step
   * (activeTools); the SDK refuses it, nothing runs, the UI shows nothing (#220).
   */
  how: "executed" | "approval" | "client" | "invalid" | "gated";
};

export type Trajectory = {
  calls: Call[];
  /** Everything the model wrote this turn, all steps joined. */
  text: string;
  steps: number;
  finishReason: string;
  usage: { inputTokens: number; outputTokens: number; cachedInputTokens: number };
  /** USD, from the AI Gateway's provider metadata when it reports one. */
  cost: number | null;
  ms: number;
};

/** A canned tool output, or one computed from the call's input. */
export type Canned = unknown | ((input: Record<string, unknown>) => unknown);

export type SessionInput =
  | { session: "run"; state: RunState; notes: NoteRow[]; history: UIMessage[]; outputs: Record<string, Canned> }
  | { session: "ad"; state: AdState; notes: NoteRow[]; history: UIMessage[]; outputs: Record<string, Canned> };

/** The ROLE prompt, hashed into the report so a run says which prompt it measured. */
export function rolePrompt(input: SessionInput): string {
  const system = input.session === "run" ? runInstructions(input.state, input.notes) : adInstructions(input.state, input.notes);
  return String(system[0]?.content ?? "");
}

export async function runTurn(input: SessionInput, model: string): Promise<Trajectory> {
  const executed = new Set<string>();

  // Real definitions, stubbed executes. Nothing reaches the database: the
  // factories only build closures, and every closure that would query is replaced.
  const real: ToolSet =
    input.session === "run"
      ? runTools(null as never, input.state.id, input.state.brandId)
      : adTools(null as never, input.state.id, input.state.brandId);
  const tools: ToolSet = Object.fromEntries(
    Object.entries(real).map(([name, t]) => {
      if (!t.execute) return [name, t]; // askUser: a client tool, the turn stops on it
      const stub = async (args: Record<string, unknown>, { toolCallId }: { toolCallId: string }) => {
        executed.add(toolCallId);
        // The ad session's editAd refuses quoted new text without headline/cta like the real one (#89).
        const guard = input.session === "ad" && name === "editAd" && !(name in input.outputs) ? quotedTextProblem(args as { instruction: string }, input.state.brief ?? { headline: "", cta: "" }) : null;
        if (guard) return { ok: false, error: guard };
        const canned = input.outputs[name] ?? DEFAULT_OUTPUTS[input.session][name];
        return typeof canned === "function" ? (canned as (a: Record<string, unknown>) => unknown)(args) : canned;
      };
      return [name, { ...t, execute: stub }];
    }),
  );

  const instructions = input.session === "run" ? runInstructions(input.state, input.notes) : adInstructions(input.state, input.notes);
  const waitingNotes = input.session === "run" ? RUN_WAITING_NOTES : AD_WAITING_NOTES;
  const approvals = input.session === "run" ? RUN_APPROVALS : AD_APPROVALS;

  const started = Date.now();
  const result = await generateText({
    model,
    instructions,
    messages: await convertToModelMessages(closeWaitingCalls(input.history, waitingNotes), { tools }),
    tools,
    stopWhen: isStepCount(12),
    toolApproval: approvals,
    repairToolCall,
    prepareStep: ({ steps }) => withSteer(gateFor(input, turnCalls(steps)), instructions),
    maxRetries: 3,
  });
  const ms = Date.now() - started;

  const calls: Call[] = result.steps.flatMap((s, i) =>
    s.toolCalls.map((c) => ({
      step: i,
      tool: c.toolName,
      input: (c.input ?? {}) as Record<string, unknown>,
      how: (("invalid" in c && c.invalid)
        ? NoSuchToolError.isInstance((c as { error?: unknown }).error) ? "gated" : "invalid"
        : executed.has(c.toolCallId) ? "executed" : c.toolName in approvals ? "approval" : "client") as Call["how"],
    })),
  );

  let cost = 0;
  let costKnown = false;
  for (const s of result.steps) {
    const c = Number((s.providerMetadata?.gateway as { cost?: unknown } | undefined)?.cost);
    if (Number.isFinite(c)) {
      cost += c;
      costKnown = true;
    }
  }

  const u = result.totalUsage;
  return {
    calls,
    text: result.steps.map((s) => s.text).filter(Boolean).join("\n").trim(),
    steps: result.steps.length,
    finishReason: result.finishReason,
    usage: {
      inputTokens: u.inputTokens ?? 0,
      outputTokens: u.outputTokens ?? 0,
      cachedInputTokens: u.inputTokenDetails?.cacheReadTokens ?? 0,
    },
    cost: costKnown ? cost : null,
    ms,
  };
}

/**
 * The status gate as `sessionTurn` applies it (#193). The app re-reads the
 * status from the database before each step; here it is the fixture's,
 * moved the way the real tool moves it: a brief write leaves `briefing` for
 * `review`. The ad gate needs only this turn's calls.
 */
function gateFor(input: SessionInput, calls: TurnCall[]): Gate<string> {
  if (input.session === "ad") return adGate(calls);
  let status = input.state.status;
  let proposedBriefs = input.state.briefs.filter((b) => b.status === "proposed").length;
  for (const c of calls) {
    const out = c.output as { briefIds?: unknown[]; error?: unknown } | undefined;
    if (c.toolName !== "writeBriefs" || !out) continue;
    if (status === "briefing") status = "review";
    if (!out.error) proposedBriefs = out.briefIds?.length ?? proposedBriefs;
  }
  const last = input.history.at(-1);
  return runGate({ status, proposedBriefs }, { calls, generateDenied: last?.role !== "user" && isGenerateDenial(last) });
}

/** What each tool returns when a case doesn't say: the success shape of the real tool. */
const DEFAULT_OUTPUTS: Record<"run" | "ad", Record<string, Canned>> = {
  run: {
    writeBriefs: { briefIds: ["b1000000-0000-4000-8000-000000000001", "b1000000-0000-4000-8000-000000000002", "b1000000-0000-4000-8000-000000000003"], angles: ["problem-solution", "lifestyle", "gift"] },
    // The rewrite of each fixture brief; an unknown id is refused like the real tool.
    reviseBriefs: (input: Record<string, unknown>) => {
      const changes = (input.changes as { briefId: string }[]) ?? [];
      return {
        revised: changes.flatMap((c) => (REVISED[c.briefId] ? [{ briefId: c.briefId, ...REVISED[c.briefId] }] : [])),
        refused: changes.filter((c) => !REVISED[c.briefId]).map((c) => ({ briefId: c.briefId, error: "That brief isn't one of this run's waiting briefs." })),
      };
    },
    generateAds: { adIds: ["a1", "a2", "a3"], summary: "3 ads started." },
    saveArtifact: (input: Record<string, unknown>) => ({ ok: true, artifactId: "art-1", name: input.name }),
    proposeStandingNote: { ok: true, noteId: "note-1", scopeLabel: "Brand-wide", appliesTo: "Applies to new briefs and images. Existing ads stay as they are; regenerate one to apply it." },
  },
  ad: {
    editAd: { ok: true, jobId: "job-1" },
    regenerateAd: { ok: true, jobId: "job-2" },
    proposeStandingNote: { ok: true, noteId: "note-1", scopeLabel: "Brand-wide", appliesTo: "Applies to new briefs and images. Existing ads stay as they are; regenerate one to apply it." },
  },
};
