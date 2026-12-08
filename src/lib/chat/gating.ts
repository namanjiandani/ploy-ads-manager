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
// later, where the tool's refusal says what to do ("Unapprove it first").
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
  const called = (name: RunToolName) => turn.calls.some((c) => c.toolName === name);

  if (state.status === "briefing") {
    // A new run's first step is always the brief write (spec §4.2), so a
    // `briefing` run can't end a turn without one (#191). Haiku often calls
    // generateAds or a brand note in the same step; both wait for the
    // user's approval (Generate reads the briefs saved by then), so they're
    // offered rather than turned into "unavailable tool" errors on the cards.
    if (!called("writeBriefs")) {
      return { activeTools: ["writeBriefs", "generateAds", "proposeStandingNote"], toolChoice: { type: "tool", toolName: "writeBriefs" } };
    }
    // The write ran but the status didn't move (a failed update): explain, don't loop.
    return { activeTools: ["askUser"] };
  }

  // After Cancel, ask what to change; brief tools wait for the user's answer.
  if (state.status === "review" && turn.generateDenied) return { activeTools: RUN_ALWAYS };

  const canGenerate = state.status === "review" && state.proposedBriefs > 0 && !called("generateAds");
  // Briefs written or rewritten in this turn: the next step puts Generate
  // in front of the user. Without a waiting generateAds call the cards have
  // no working Generate button. A brand note is allowed alongside: a first
  // message with a rule in it ("never say cheap") proposes the note here,
  // because the forced brief write before can't (agent eval, run.first.with-rule).
  if (canGenerate && turn.calls.some(changedBriefs)) {
    return { activeTools: ["generateAds", "proposeStandingNote"], toolChoice: "required" };
  }
  // Otherwise every tool, in every status: the tools refuse a closed run
  // themselves ("This run was discarded."), and Haiku calls a hidden tool
  // anyway. Only a second generateAds in one turn is hidden.
  return { activeTools: ["writeBriefs", "reviseBriefs", ...(called("generateAds") ? [] : (["generateAds"] as const)), ...RUN_ALWAYS] };
}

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
 * again later, while the tool's own refusal says what to do ("Unapprove it
 * to make changes").
 */
export function adGate(calls: TurnCall[]): Gate<AdToolName> {
  const started = calls.some((c) => (c.toolName === "editAd" || c.toolName === "regenerateAd") && (c.output as { ok?: unknown } | undefined)?.ok === true);
  return { activeTools: started ? AD_ALWAYS : ["editAd", "regenerateAd", ...AD_ALWAYS] };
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
