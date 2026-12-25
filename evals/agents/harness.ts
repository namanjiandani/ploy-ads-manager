// The agent harness (#192, audit Part 4.2): runs one turn of a session the
// way `sessionTurn` does (src/lib/chat/session-turn.ts), with no database.
// - System messages: the real `adInstructions` on a fixture state.
// - Tools: the real `adTools` (so the real schemas and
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
import { checkBriefFields } from "@/lib/briefs/rules";
import { adGate, repairToolCall, turnCalls } from "@/lib/chat/gating";
import { aboutWords, newWords } from "@/lib/chat/edit-text";
import { closeWaitingCalls } from "@/lib/chat/stream";
import { NOTE_APPLIES_TO, type NoteRow } from "@/lib/notes/notes";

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

export type TurnInput = { state: AdState; notes: NoteRow[]; history: UIMessage[]; outputs: Record<string, Canned> };

/** The ROLE prompt, hashed into the report so a run says which prompt it measured. */
export function rolePrompt(input: TurnInput): string {
  return String(adInstructions(input.state, input.notes)[0]?.content ?? "");
}

export async function runTurn(input: TurnInput, model: string): Promise<Trajectory> {
  const executed = new Set<string>();

  // Real definitions, stubbed executes. Nothing reaches the database: the
  // factories only build closures, and every closure that would query is replaced.
  const real: ToolSet = adTools(null as never, input.state.id, input.state.brandId);
  const tools: ToolSet = Object.fromEntries(
    Object.entries(real).map(([name, t]) => {
      if (!t.execute) return [name, t]; // askUser: a client tool, the turn stops on it
      const stub = async (args: Record<string, unknown>, { toolCallId }: { toolCallId: string }) => {
        executed.add(toolCallId);
        const canned = name in input.outputs ? input.outputs[name] : defaultOutput(name, args, input);
        return typeof canned === "function" ? (canned as (a: Record<string, unknown>) => unknown)(args) : canned;
      };
      return [name, { ...t, execute: stub }];
    }),
  );

  const started = Date.now();
  const result = await generateText({
    model,
    instructions: adInstructions(input.state, input.notes),
    messages: await convertToModelMessages(closeWaitingCalls(input.history, AD_WAITING_NOTES), { tools }),
    tools,
    stopWhen: isStepCount(12),
    toolApproval: AD_APPROVALS,
    repairToolCall,
    prepareStep: ({ steps }) => adGate(turnCalls(steps)),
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
        : executed.has(c.toolCallId) ? "executed" : c.toolName in AD_APPROVALS ? "approval" : "client") as Call["how"],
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
 * What each tool returns when a case doesn't say: the success shape of the
 * real tool, or the refusal its own text checks give (`editAdForAgent`,
 * `setAdText`). Refusals that depend on the ad's state are the case's `outputs`.
 */
function defaultOutput(name: string, args: Record<string, unknown>, { state, notes }: TurnInput): unknown {
  const now = { headline: state.brief?.headline ?? "", cta: state.brief?.cta ?? "" };
  if (name === "setText") {
    const patch = args as { headline?: string; cta?: string };
    const next = { headline: patch.headline?.trim() ?? now.headline, cta: patch.cta?.trim() ?? now.cta };
    const avoid = notes.filter((n) => n.kind === "avoid" && n.status === "active").map((n) => n.text);
    const errors = checkBriefFields({ ...next, scene: "-" }, avoid);
    const error = (next.headline !== now.headline && errors.headline) || (next.cta !== now.cta && errors.cta);
    return error ? { ok: false, error } : { ok: true, ...next };
  }
  if (name === "editAd") {
    const instruction = String(args.instruction ?? "");
    // The sentence `editAdForAgent` refuses with.
    if (state.layered ? aboutWords(instruction) : newWords(instruction, now))
      return { ok: false, error: "The headline and button aren't part of the picture. Call setText with the new words instead." };
    return { ok: true, jobId: "job-1" };
  }
  if (name === "regenerateAd") return { ok: true, jobId: "job-2", scene: "The new scene." };
  return { ok: true, noteId: "note-1", scopeLabel: "Brand-wide", appliesTo: NOTE_APPLIES_TO };
}
