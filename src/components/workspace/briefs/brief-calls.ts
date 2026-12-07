// Reading the brief tool calls out of the chat (spec §2.1, pause 2). Pure
// functions over the shared chat state.
import type { ChatUIMessage } from "@/lib/chat/tools";

type Part = ChatUIMessage["parts"][number];
export type GeneratePart = Extract<Part, { type: "tool-generateAds" }>;
export type WriteBriefsPart = Extract<Part, { type: "tool-writeBriefs" }>;

export type PendingGenerate = {
  toolCallId: string;
  approvalId: string;
  campaignId: string;
  /** Only these products' briefs (products just added, R9 D8); undefined for all. */
  productIds?: string[];
  /** In the newest message, so `addToolApprovalResponse` can resume it; else the server action path. */
  inLast: boolean;
};

/**
 * The generateAds call waiting for Generate or Cancel: only the newest
 * generateAds call counts, so an older call the agent replaced with a new
 * set never reopens the editor.
 */
export function pendingGenerate(messages: ChatUIMessage[]): PendingGenerate | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const parts = messages[i].parts;
    for (let j = parts.length - 1; j >= 0; j--) {
      const p = parts[j];
      if (p.type !== "tool-generateAds") continue;
      if (p.state !== "approval-requested") return null;
      return {
        toolCallId: p.toolCallId,
        approvalId: p.approval.id,
        campaignId: p.input.campaignId,
        productIds: p.input.productIds?.length ? p.input.productIds : undefined,
        inLast: i === messages.length - 1 && messages[i].role === "assistant",
      };
    }
  }
  return null;
}

/** The newest generateAds call id, so the chat shows buttons on that one only. */
export function latestGenerateCallId(messages: ChatUIMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const p = messages[i].parts.findLast((x) => x.type === "tool-generateAds");
    if (p && "toolCallId" in p) return p.toolCallId;
  }
  return null;
}

/** A writeBriefs call that is still running in the newest message. */
export function writingBriefs(messages: ChatUIMessage[]): WriteBriefsPart | null {
  const last = messages.at(-1);
  if (last?.role !== "assistant") return null;
  const p = last.parts.findLast((x): x is WriteBriefsPart => x.type === "tool-writeBriefs");
  return p && (p.state === "input-streaming" || p.state === "input-available") ? p : null;
}

/**
 * Products whose briefs failed in the newest finished writeBriefs call for
 * this campaign, and the count that call asked for (Retry asks for the same).
 */
export function failedBriefs(messages: ChatUIMessage[], campaignId: string): { ids: string[]; perProduct?: number } {
  for (let i = messages.length - 1; i >= 0; i--) {
    const p = messages[i].parts.findLast(
      (x): x is WriteBriefsPart => x.type === "tool-writeBriefs" && x.state === "output-available" && x.input.campaignId === campaignId,
    );
    if (p && p.state === "output-available") {
      return { ids: p.output.perProduct.filter((r) => r.error).map((r) => r.productId), perProduct: p.input.perProduct };
    }
  }
  return { ids: [] };
}

/** Mark a generateAds call answered in the browser's copy (the server action did the same in the saved chat). */
export function closeGenerateCall(
  messages: ChatUIMessage[],
  toolCallId: string,
  output: { adIds: string[]; perProduct: { title: string; ads: number }[]; summary: string } | null,
): ChatUIMessage[] {
  return messages.map((m) => ({
    ...m,
    parts: m.parts.map((p) => {
      if (p.type !== "tool-generateAds" || p.toolCallId !== toolCallId || p.state !== "approval-requested") return p;
      const { approval, ...rest } = p;
      return output
        ? ({ ...rest, state: "output-available", output } as GeneratePart)
        : ({ ...rest, state: "output-denied", approval: { id: approval.id, approved: false, reason: "The user clicked Cancel." } } as GeneratePart);
    }),
  }));
}
