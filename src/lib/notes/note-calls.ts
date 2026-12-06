// The proposeStandingNote calls in the chat (spec §2.3). Pure functions over
// the chat, used by the server action (saved chat) and the browser (its copy).
import type { ChatUIMessage } from "@/lib/chat/tools";
import type { SaveNoteResult } from "./notes";

export type NotePart = Extract<ChatUIMessage["parts"][number], { type: "tool-proposeStandingNote" }>;

/**
 * Saved: a plain result, without the approval (as E5's Generate path does).
 * Not saved: a denied approval, which is what the SDK itself would store.
 */
export function closeNotePart(p: NotePart, output: SaveNoteResult | null): NotePart {
  if (p.state !== "approval-requested") return p;
  const { approval, ...rest } = p;
  return output
    ? ({ ...rest, state: "output-available", output } as NotePart)
    : ({ ...rest, state: "output-denied", approval: { id: approval.id, approved: false, reason: "The user clicked Don't save." } } as NotePart);
}

/** Close one note call wherever it is in the chat. */
export function closeNoteCall(messages: ChatUIMessage[], toolCallId: string, output: SaveNoteResult | null): ChatUIMessage[] {
  return messages.map((m) =>
    m.parts.some((p) => p.type === "tool-proposeStandingNote" && p.toolCallId === toolCallId)
      ? { ...m, parts: m.parts.map((p) => (p.type === "tool-proposeStandingNote" && p.toolCallId === toolCallId ? closeNotePart(p, output) : p)) }
      : m,
  );
}

/**
 * The id of the newest message holding a note call. Only cards there take a
 * click: an older card was answered by typing, or replaced by a new proposal.
 */
export function latestNoteMessageId(messages: ChatUIMessage[]): string | null {
  return messages.findLast((m) => m.parts.some((p) => p.type === "tool-proposeStandingNote"))?.id ?? null;
}
