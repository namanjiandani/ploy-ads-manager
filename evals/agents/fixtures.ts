// Fixture states for the agent eval: plain objects shaped like what
// `loadAdState` returns, for one store (Loopy, the store the
// extraction spike used: spikes/extraction/out/). No database.
import type { UIMessage } from "ai";
import type { AdState } from "@/lib/chat/ad-session";
import type { NoteRow } from "@/lib/notes/notes";

const BRAND = {
  domain: "loopycases.com",
  kitName: "Loopy",
  oneLiner: "Phone cases with a finger loop so you stop dropping your phone.",
  kitLine: "approved 8 Dec",
};

export const CAMPAIGN: NonNullable<AdState["campaign"]> = {
  title: "Never drop it again",
  about: "Busy hands drop phones; the finger loop keeps this one in yours.",
  goal: "Steady sales all year",
  offer: null,
  rules: [],
  prompt: null,
};

export function adState(over: Partial<AdState> = {}): AdState {
  return {
    id: "ad-eval",
    brandId: "brand-eval",
    campaignId: "campaign-eval",
    layered: true,
    storePhoto: false,
    status: "ready",
    approvedVersionNo: null,
    rejected: false,
    warning: null,
    error: null,
    brand: BRAND,
    product: { title: "Leopard Loopy Case", priceLine: "$34.99" },
    brief: {
      angle: "problem-solution",
      headline: "Never drop it again",
      cta: "Shop Loopy",
      showPrice: false,
      scene: "A hand mid-scroll on a crowded subway, the loop around one finger, phone tilted toward the camera.",
      template: null,
    },
    versions: [{ no: 1, kind: "generate", label: null, current: true }],
    campaign: CAMPAIGN,
    ...over,
  };
}

export function note(kind: NoteRow["kind"], text: string): NoteRow {
  return { id: `note-${text}`, kind, text, status: "active", createdAt: "2026-12-07T00:00:00Z" };
}

// History builders: UIMessages as `chat_messages` stores them.

let seq = 0;
const id = (p: string) => `${p}-${++seq}`;

export function user(text: string): UIMessage {
  return { id: id("u"), role: "user", parts: [{ type: "text", text }] };
}

export function assistant(...parts: UIMessage["parts"]): UIMessage {
  return { id: id("a"), role: "assistant", parts };
}

/** Separates the model's steps inside one assistant message, as streamed. */
export const STEP: UIMessage["parts"][number] = { type: "step-start" };

export function text(t: string): UIMessage["parts"][number] {
  return { type: "text", text: t };
}

/** A tool call that finished with an output. */
export function toolDone(tool: string, input: unknown, output: unknown): UIMessage["parts"][number] {
  return { type: `tool-${tool}`, toolCallId: id("call"), state: "output-available", input, output } as never;
}

/** An approval the user just answered: the next turn runs (or denies) the tool. */
export function toolAnswered(tool: string, input: unknown, approved: boolean, reason?: string): UIMessage["parts"][number] {
  return {
    type: `tool-${tool}`,
    toolCallId: id("call"),
    state: "approval-responded",
    input,
    approval: { id: id("appr"), approved, ...(reason ? { reason } : {}) },
  } as never;
}

/** An `askUser` the user answered by clicking an option. */
export function askAnswered(question: string, options: string[], answer: string): UIMessage["parts"][number] {
  return { type: "tool-askUser", toolCallId: id("call"), state: "output-available", input: { question, options }, output: { answer } } as never;
}
