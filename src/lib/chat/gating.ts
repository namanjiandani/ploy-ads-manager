// Status-gated tools (#193, spec §4.1): before every step of a session
// turn, `prepareStep` asks these functions which tools the model may call,
// from the run's status read from the database and the calls made earlier
// in the turn. The workflow order the prompts describe (write briefs, then
// ask for Generate; one ad change per turn) is then held in code, not only
// in prose for a small model.
//
// The rule, from the agent eval (#192): force the next step, but don't hide
// a tool whose own refusal explains the state. Haiku calls hidden tools
// anyway, gets "unavailable tool", and then tells the user to try again
// later, where the tool's refusal says what to do ("Click Edit again first").
// So outside the forced steps a tool is hidden only when this turn has
// already ruled it out. The tools' status checks stay the last line of defence.
//
// Pure functions, no database and no `server-only`, so they can be unit
// tested with `node --test` (gating.test.ts).
import type { AdTools } from "./ad-session";
import type { RunTools } from "./run-session";

export type RunToolName = keyof RunTools & string;
export type AdToolName = keyof AdTools & string;

/** What one step may do. `toolChoice`: the model must call that tool, or (`required`) one of `activeTools`. */
export type Gate<T extends string> = {
  activeTools: T[];
  toolChoice?: { type: "tool"; toolName: T } | "required";
  /** A system line added to the instructions for this step (and the rest of the turn). */
  steer?: string;
};

/** A tool call made earlier in this turn; `output` once it has run. */
export type TurnCall = { toolName: string; output?: unknown };

export type RunGateState = {
  status: "briefing" | "review" | "generated" | "cancelled";
  /** Briefs waiting for Generate. */
  proposedBriefs: number;
};

export type RunTurn = {
  calls: TurnCall[];
  /** This turn resumes after the user clicked Cancel on the brief cards. */
  generateDenied: boolean;
};

/** Tools that never change the run's briefs or ads. */
const RUN_ALWAYS: RunToolName[] = ["saveArtifact", "proposeStandingNote", "askUser"];

export function runGate(state: RunGateState, turn: RunTurn): Gate<RunToolName> {
  // A call with no output in an earlier step of this turn was refused by the SDK (a tool this
  // gate didn't offer, or bad input): it didn't run. Calls that pause (approvals, askUser) end the turn.
  const called = (name: RunToolName) => turn.calls.some((c) => c.toolName === name && c.output !== undefined);
  const refused = (name: RunToolName) => turn.calls.some((c) => c.toolName === name && c.output === undefined);

  if (state.status === "briefing") {
    // A new run's first step is always the brief write (spec §4.2), so a
    // `briefing` run can't end a turn without one (#191). Mutations run
    // before approvals (#220): only writeBriefs is offered here. A forced
    // tool still lets Haiku add parallel calls, and an offered brand note
    // in this step paused the turn before Generate (run.first.with-rule).
    // Haiku still tries the hidden generateAds or note; the SDK refuses
    // them (nothing runs, the panel shows nothing) and the next step
    // forces generateAds, with the note allowed alongside and `steer`
    // telling the model its note didn't run.
    // `required` with one tool offered forces it just the same, but a step
    // with only a refused hidden call doesn't throw (a forced tool name
    // threw AI_ToolChoiceViolationError, about 1 in 10 run.first.with-rule
    // attempts): the next step lands here again.
    if (!called("writeBriefs")) {
      return { activeTools: ["writeBriefs"], toolChoice: "required" };
    }
    // The write ran but the status didn't move (a failed update): explain, don't loop.
    return { activeTools: ["askUser"] };
  }

  // After Cancel, ask what to change; brief tools wait for the user's answer.
  if (state.status === "review" && turn.generateDenied) return { activeTools: RUN_ALWAYS };

  const canGenerate = state.status === "review" && state.proposedBriefs > 0 && !called("generateAds");
  // Briefs written or rewritten in this turn: the next step puts Generate
  // in front of the user. Without a waiting generateAds call the cards have
  // no working Generate button. Mutations run before approvals (#220): the
  // brief changes are done by now, and generateAds is forced so a brand
  // note (allowed alongside, in the same step) can't pause the turn
  // before Generate is up.
  if (canGenerate && turn.calls.some(changedBriefs)) {
    // A note the model asked for while it was hidden (the forced write step) didn't run: it is
    // forced now, one step later, after the briefs, and `steer` asks for generateAds alongside.
    // Forcing generateAds instead (or `required`) made Haiku drop the note (agent eval, #220).
    // Residual risk: if that hidden note was spurious and the model won't repeat it, the forced
    // call is a tool-choice violation and the turn errors (1 in 342 eval turns; follow-up issue).
    if (refused("proposeStandingNote")) return { activeTools: ["generateAds", "proposeStandingNote"], toolChoice: { type: "tool", toolName: "proposeStandingNote" }, steer: NOTE_AFTER_WRITE };
    return { activeTools: ["generateAds", "proposeStandingNote"], toolChoice: { type: "tool", toolName: "generateAds" } };
  }
  // Otherwise every tool, in every status: the tools refuse a closed run
  // themselves ("This run was discarded."), and Haiku calls a hidden tool
  // anyway. Only a second generateAds in one turn is hidden.
  return { activeTools: ["writeBriefs", "reviseBriefs", ...(called("generateAds") ? [] : (["generateAds"] as const)), ...RUN_ALWAYS] };
}

export const NOTE_AFTER_WRITE =
  "Your proposeStandingNote call in the last step did not run: the briefs had to be written first. Call proposeStandingNote again now, and generateAds in this same step, so the brief cards get their Generate button.";

/** A writeBriefs without an error, or a reviseBriefs that rewrote at least one brief. */
function changedBriefs(call: TurnCall): boolean {
  const out = call.output as { error?: unknown; revised?: unknown[] } | undefined;
  if (!out) return false;
  if (call.toolName === "writeBriefs") return !out.error;
  if (call.toolName === "reviseBriefs") return (out.revised?.length ?? 0) > 0;
  return false;
}

const AD_ALWAYS: AdToolName[] = ["proposeStandingNote", "askUser"];

/**
 * The ad session's gate. One change per turn: once editAd or regenerateAd
 * has started a job, the ad is `generating` and both are off for the rest
 * of the turn. Before that they stay on even for a locked ad (approved,
 * rejected, a job running): the agent eval showed Haiku calls them anyway
 * when they're hidden, gets "unavailable tool" and tells the user to try
 * again later, while the tool's own refusal says what to do ("Click Edit again
 * to make changes").
 */
export function adGate(calls: TurnCall[]): Gate<AdToolName> {
  const started = calls.some((c) => (c.toolName === "editAd" || c.toolName === "regenerateAd") && (c.output as { ok?: unknown } | undefined)?.ok === true);
  return { activeTools: started ? AD_ALWAYS : ["editAd", "regenerateAd", ...AD_ALWAYS] };
}

/** A gate's `steer` line (#220) as one more system message after the session's instructions. */
export function withSteer<T extends string, M extends { role: "system"; content: string }>({ steer, ...gate }: Gate<T>, instructions: M[]) {
  return steer ? { ...gate, instructions: [...instructions, { role: "system" as const, content: steer }] } : gate;
}

/** The calls of the steps already run in this turn, for `runGate`. */
export function turnCalls(
  steps: readonly { toolCalls: readonly { toolCallId: string; toolName: string }[]; toolResults: readonly { toolCallId: string; output: unknown }[] }[],
): TurnCall[] {
  return steps.flatMap((s) =>
    s.toolCalls.map((c) => ({ toolName: c.toolName, output: s.toolResults.find((r) => r.toolCallId === c.toolCallId)?.output })),
  );
}

type LooseMessage = { role: string; parts: readonly { type: string; state?: string; approval?: { approved?: boolean } }[] };

/**
 * Whether `message` (the newest one, sent by the client) answers the brief
 * cards with Cancel. Only a fresh answer counts: once the server has run it
 * the part is `output-denied`, and a later reply on the same message (an
 * askUser answer) is a normal turn again.
 */
export function isGenerateDenial(message: LooseMessage | undefined): boolean {
  if (message?.role !== "assistant") return false;
  return message.parts.some((p) => p.type === "tool-generateAds" && p.state === "approval-responded" && p.approval?.approved === false);
}

/**
 * `repairToolCall` for both sessions (#203): an `askUser` with more than
 * three options (the schema's max; Haiku sometimes sends a fourth) keeps
 * the first three instead of failing the schema and retrying, which left a
 * dead card in the chat. Anything else is left to fail as usual.
 */
export async function repairToolCall<C extends { toolName: string; input: string }>({ toolCall }: { toolCall: C }): Promise<C | null> {
  if (toolCall.toolName !== "askUser") return null;
  try {
    const input = JSON.parse(toolCall.input) as { options?: unknown };
    if (!Array.isArray(input.options) || input.options.length <= 3) return null;
    return { ...toolCall, input: JSON.stringify({ ...input, options: input.options.slice(0, 3) }) };
  } catch {
    return null;
  }
}
