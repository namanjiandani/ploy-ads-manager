// After a Retry in the brief editor succeeds, the writeBriefs result in the
// chat still says that product failed, and the agent believed it. This
// rewrites that product's entry in the newest writeBriefs result for the
// campaign, so the history says what's true. Pure, used by the server action
// (saved chat) and the browser (its copy, which it sends back on Generate).
import type { ChatUIMessage } from "@/lib/chat/tools";
import type { Angle } from "./rules";

export function markProductRetried(
  messages: ChatUIMessage[],
  campaignId: string,
  productId: string,
  retried: { angles: Angle[]; briefIds: string[] },
): { messages: ChatUIMessage[]; changed: ChatUIMessage | null } {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    const j = m.parts.findLastIndex(
      (p) => p.type === "tool-writeBriefs" && p.state === "output-available" && p.input.campaignId === campaignId,
    );
    if (j < 0) continue;
    const part = m.parts[j];
    if (part.type !== "tool-writeBriefs" || part.state !== "output-available") return { messages, changed: null };
    const out = part.output;
    const next: ChatUIMessage = {
      ...m,
      parts: m.parts.with(j, {
        ...part,
        output: {
          ...out,
          ok: true,
          briefIds: [...out.briefIds, ...retried.briefIds],
          perProduct: out.perProduct.map((r) =>
            r.productId === productId ? { productId, title: r.title, angles: retried.angles } : r,
          ),
        },
      }),
    };
    return { messages: messages.with(i, next), changed: next };
  }
  return { messages, changed: null };
}
