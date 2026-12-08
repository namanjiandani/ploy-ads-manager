// Status-gated tools (#193, spec §4.1): before every step of a session
// turn, `prepareStep` asks these functions which tools the model may call,
// from the run's or ad's status read from the database. The workflow order
// the prompts describe (write briefs, then ask for Generate; no edits to a
// locked ad) is then held in code, not only in prose for a small model.
// The tools' own status checks stay as the last line of defence.
//
// Pure functions, no database and no `server-only`, so they can be unit
// tested with `node --test` (gating.test.ts).
import type { AdTools } from "./ad-session";
import type { RunTools } from "./run-session";

export type RunToolName = keyof RunTools & string;
export type AdToolName = keyof AdTools & string;

/** What one step may do. `toolChoice` set: the model must call that tool. */
export type Gate<T extends string> = {
  activeTools: T[];
  toolChoice?: { type: "tool"; toolName: T };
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

/** Tools that never change the run's briefs or ads; offered in every status. */
const RUN_ALWAYS: RunToolName[] = ["saveArtifact", "proposeStandingNote", "askUser"];

export function runGate(state: RunGateState, turn: RunTurn): Gate<RunToolName> {
  const called = (name: RunToolName) => turn.calls.some((c) => c.toolName === name);

  if (state.status === "briefing") {
    // A new run's first step is always the brief write (spec §4.2), so a
    // `briefing` run can't end a turn without one (#191).
    if (!called("writeBriefs")) return { activeTools: ["writeBriefs"], toolChoice: { type: "tool", toolName: "writeBriefs" } };
    // The write ran but the status didn't move (a failed update): explain, don't loop.
    return { activeTools: ["askUser"] };
  }

  // `generated` and `cancelled`: the briefs and ads of this run are final.
  if (state.status !== "review") return { activeTools: RUN_ALWAYS };

  // After Cancel, ask what to change; brief tools wait for the user's answer.
  if (turn.generateDenied) return { activeTools: RUN_ALWAYS };

  const canGenerate = state.proposedBriefs > 0 && !called("generateAds");
  // Briefs written or rewritten in this turn: the next step puts Generate
  // in front of the user. Without a waiting generateAds call the cards have
  // no working Generate button.
  if (canGenerate && turn.calls.some(changedBriefs)) {
    return { activeTools: ["generateAds"], toolChoice: { type: "tool", toolName: "generateAds" } };
  }
  return {
    activeTools: ["writeBriefs", "reviseBriefs", ...(canGenerate ? (["generateAds"] as const) : []), ...RUN_ALWAYS],
  };
}

/** A writeBriefs without an error, or a reviseBriefs that rewrote at least one brief. */
function changedBriefs(call: TurnCall): boolean {
  const out = call.output as { error?: unknown; revised?: unknown[] } | undefined;
  if (!out) return false;
  if (call.toolName === "writeBriefs") return !out.error;
  if (call.toolName === "reviseBriefs") return (out.revised?.length ?? 0) > 0;
  return false;
}

export type AdGateState = {
  status: "queued" | "generating" | "checking_text" | "ready" | "failed";
  approved: boolean;
  rejected: boolean;
  /** The ad has a current version (an edit needs one; a regenerate doesn't). */
  hasImage: boolean;
};

const AD_ALWAYS: AdToolName[] = ["proposeStandingNote", "askUser"];

export function adGate(state: AdGateState): Gate<AdToolName> {
  // Approved or rejected ads are locked; a running job owns the ad until it
  // ends (the same refusals as `startEdit` / `startRegenerate`). After an
  // edit starts in this turn the ad is `generating`, so a second change in
  // the same turn is gated too.
  const locked = state.approved || state.rejected || (state.status !== "ready" && state.status !== "failed");
  if (locked) return { activeTools: AD_ALWAYS };
  return { activeTools: [...(state.hasImage ? (["editAd"] as const) : []), "regenerateAd", ...AD_ALWAYS] };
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
