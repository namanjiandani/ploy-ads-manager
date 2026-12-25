// Status-gated tools (#193, spec §4.1): before every step of a turn,
// `prepareStep` asks which tools the model may call, from the calls made
// earlier in the turn. One picture change per turn is then held in code, not
// only in prose for a small model.
//
// The rule, from the agent eval (#192): don't hide a tool whose own refusal
// explains the state. Haiku calls hidden tools anyway, gets "unavailable
// tool", and then tells the user to try again later, where the tool's
// refusal says what to do ("Click Edit again first").
//
// Pure functions, no database and no `server-only`, so they can be unit
// tested with `node --test` (gating.test.ts).
import type { AdTools } from "./ad-session";

export type AdToolName = keyof AdTools & string;

/** What one step may do. */
export type Gate<T extends string> = {
  activeTools: T[];
};

/** A tool call made earlier in this turn; `output` once it has run. */
export type TurnCall = { toolName: string; output?: unknown };

const AD_ALWAYS: AdToolName[] = ["setText", "proposeStandingNote", "askUser"];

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

/** The calls of the steps already run in this turn, for `adGate`. */
export function turnCalls(
  steps: readonly { toolCalls: readonly { toolCallId: string; toolName: string }[]; toolResults: readonly { toolCallId: string; output: unknown }[] }[],
): TurnCall[] {
  return steps.flatMap((s) =>
    s.toolCalls.map((c) => ({ toolName: c.toolName, output: s.toolResults.find((r) => r.toolCallId === c.toolCallId)?.output })),
  );
}

/**
 * `repairToolCall` (#203): an `askUser` with more than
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
