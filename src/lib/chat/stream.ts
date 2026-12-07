// Pieces every chat turn shares (spec §4.1): the approval secret, draining
// the server's copy of the stream, and the model's view of calls that are
// still waiting for the user.
import "server-only";
import type { UIMessage } from "ai";

let warnedNoSecret = false;
export function approvalSecret(): string | undefined {
  const secret = process.env.AI_APPROVAL_SECRET;
  if (!secret && !warnedNoSecret) {
    warnedNoSecret = true;
    console.warn("[chat] AI_APPROVAL_SECRET is not set: tool approvals are not signed");
  }
  return secret || undefined;
}

/** Reads a stream to the end, so `onEnd` (the save) runs with no browser attached. */
export async function drain(stream: ReadableStream<unknown>) {
  const reader = stream.getReader();
  try {
    while (!(await reader.read()).done) {
      // discard
    }
  } catch (error) {
    console.error("[chat] drain failed", error);
  }
}

export function userText(m: UIMessage): string {
  return m.parts.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("\n").trim();
}

type AnyPart = { type: string; state?: string };

/**
 * The model's view of the history only (what's saved is unchanged): a call
 * still waiting for the user (an approval with no answer, an `askUser`
 * nobody clicked), followed by later messages, gets a placeholder result. A
 * tool call with no result would make the provider reject the request.
 * `notes` maps a tool part type to what the model is told.
 */
export function closeWaitingCalls<M extends UIMessage>(messages: M[], notes: Record<string, string>): M[] {
  const waiting = (p: AnyPart) =>
    p.type in notes && (p.state === "approval-requested" || (p.type === "tool-askUser" && p.state === "input-available"));
  return messages.map((m, i) => {
    if (i === messages.length - 1 || m.role !== "assistant") return m;
    if (!m.parts.some((p) => waiting(p as AnyPart))) return m;
    return {
      ...m,
      parts: m.parts.map((p) =>
        waiting(p as AnyPart)
          ? // No approval on the placeholder: the model only needs to know it's still open.
            ({ ...p, approval: undefined, state: "output-available", output: { status: "waiting", note: notes[(p as AnyPart).type] } } as unknown as typeof p)
          : p,
      ),
    };
  });
}
