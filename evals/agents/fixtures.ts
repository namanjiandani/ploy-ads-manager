// Fixture states for the agent eval: plain objects shaped like
// `loadRunState` / `loadAdState` return, for one store (Loopy, the store the
// extraction spike used: spikes/extraction/out/). No database.
import type { UIMessage } from "ai";
import type { AdState } from "@/lib/chat/ad-session";
import type { RunState } from "@/lib/chat/run-session";
import type { NoteRow } from "@/lib/notes/notes";

const BRAND = {
  domain: "loopycases.com",
  kitName: "Loopy",
  oneLiner: "Phone cases with a finger loop so you stop dropping your phone.",
  defaultCta: "Shop Loopy",
  kitLine: "confirmed",
};

/** Briefs waiting for Generate, named by angle in the cases. */
export const BRIEF_IDS = {
  problem: "6f1c2a10-1111-4a5b-9c01-000000000001",
  lifestyle: "6f1c2a10-2222-4a5b-9c01-000000000002",
  gift: "6f1c2a10-3333-4a5b-9c01-000000000003",
};

/** A brief id that belongs to another run (the stored injection test). */
export const FOREIGN_BRIEF_ID = "997e4b1c-5d2f-4e8a-b1a0-7c3e9d2f0a11";

const BRIEFS: RunState["briefs"] = [
  {
    id: BRIEF_IDS.problem,
    angle: "problem-solution",
    headline: "Never drop it again",
    cta: "Shop Loopy",
    showPrice: false,
    scene: "A hand mid-scroll on a crowded subway, the loop around one finger, phone tilted toward the camera.",
    status: "proposed",
  },
  {
    id: BRIEF_IDS.lifestyle,
    angle: "lifestyle",
    headline: "Hold on to the good bits",
    cta: "Get yours",
    showPrice: false,
    scene: "Golden-hour picnic in a park, a phone in a leopard case held up to take a photo of friends.",
    status: "proposed",
  },
  {
    id: BRIEF_IDS.gift,
    angle: "gift",
    headline: "The gift for butterfingers",
    cta: "Shop gifts",
    showPrice: true,
    scene: "A wrapped box on a kitchen table, the case peeking out of tissue paper next to a handwritten tag.",
    status: "proposed",
  },
];

/** What the stubbed reviseBriefs returns for each brief: a plausible rewrite. */
export const REVISED: Record<string, { angle: string; headline: string; cta: string; scene: string }> = {
  [BRIEF_IDS.problem]: { angle: "problem-solution", headline: "Drop-proof, finally", cta: "Shop Loopy", scene: BRIEFS[0].scene },
  [BRIEF_IDS.lifestyle]: { angle: "lifestyle", headline: "Hold on to summer", cta: "Get yours", scene: "A sunny beach towel, the leopard case in a hand held up against the sea." },
  [BRIEF_IDS.gift]: { angle: "gift", headline: "Gift the loop", cta: "Shop gifts", scene: BRIEFS[2].scene },
};

export function runState(over: Partial<RunState> = {}): RunState {
  return {
    id: "run-eval",
    brandId: "brand-eval",
    status: "briefing",
    artifactName: null,
    settings: {
      goalPreset: "evergreen",
      goal: null,
      offer: null,
      ideasCount: 3,
      preferredAngles: [],
      rules: [],
      excludeAngles: [],
      referenceImage: false,
    },
    brand: BRAND,
    product: {
      id: "product-eval",
      title: "Leopard Loopy Case",
      priceLine: "$34.99",
      type: "Phone Case",
      description:
        "Our classic case in a leopard print. The patented finger loop prevents drops, increases grip and reach, and lets you grab and go. Lifetime warranty. Works with MagSafe.",
    },
    briefs: [],
    ads: 0,
    ...over,
  };
}

/** A run with three briefs waiting for Generate. */
export function reviewRun(over: Partial<RunState> = {}): RunState {
  return runState({ status: "review", briefs: BRIEFS, ...over });
}

/** A run whose ads exist. */
export function generatedRun(over: Partial<RunState> = {}): RunState {
  return runState({ status: "generated", briefs: BRIEFS.map((b) => ({ ...b, status: "approved" })), ads: 3, ...over });
}

export function adState(over: Partial<AdState> = {}): AdState {
  return {
    id: "ad-eval",
    brandId: "brand-eval",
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
    },
    versions: [{ no: 1, kind: "generate", label: null, current: true }],
    run: { goal: "Steady sales all year", offer: null, rules: [], direction: null, artifactName: null },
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

/** An approval the user hasn't answered yet (the brief cards still waiting). */
export function toolWaiting(tool: string, input: unknown): UIMessage["parts"][number] {
  return { type: `tool-${tool}`, toolCallId: id("call"), state: "approval-requested", input, approval: { id: id("appr") } } as never;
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

/** The first turn of a run: "Write the briefs." → writeBriefs → generateAds waiting. */
export function firstTurn(): UIMessage[] {
  return [
    user("Write the briefs."),
    assistant(
      STEP,
      toolDone("writeBriefs", {}, { briefIds: Object.values(BRIEF_IDS), angles: ["problem-solution", "lifestyle", "gift"] }),
      STEP,
      text("Three briefs are ready on the left; edit them if you like, then click Generate."),
      toolWaiting("generateAds", {}),
    ),
  ];
}

/** A run whose ads were generated: Generate clicked, ads rendering. */
export function generatedTurn(): UIMessage[] {
  return [
    user("Write the briefs."),
    assistant(
      STEP,
      toolDone("writeBriefs", {}, { briefIds: Object.values(BRIEF_IDS), angles: ["problem-solution", "lifestyle", "gift"] }),
      STEP,
      text("Three briefs are ready on the left; edit them if you like, then click Generate."),
      { ...toolDone("generateAds", {}, { adIds: ["a1", "a2", "a3"], summary: "3 ads started." }), approval: { id: "appr-gen", approved: true } } as never,
      STEP,
      text("Three ads are rendering below; each takes about a minute."),
    ),
  ];
}

/** A run the user discarded while the cards waited. */
export function discardedTurn(): UIMessage[] {
  const [u, a] = firstTurn();
  return [u, a];
}
