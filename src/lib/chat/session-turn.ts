// One turn of a session (spec §4.1, R10 D2): `POST /api/chat` with
// `{ chatId, message }` (or `{ adId, message }`, which finds or creates the
// ad's chat). The chat's subject, a run or an ad, picks the instructions and
// the tools, which are bound to that subject.
import "server-only";
import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  validateUIMessages,
  type SystemModelMessage,
  type ToolSet,
  type UIMessage,
} from "ai";
import { withCurrent } from "braintrust";
import { after } from "next/server";
import { stepTelemetry } from "@/lib/ai/calls";
import { startAiSpan } from "@/lib/ai/tracing";
import { MODELS } from "@/lib/config";
import { listStandingNotes, type NoteSource } from "@/lib/notes/notes";
import type { createClient } from "@/lib/supabase/server";
import { recordClarify } from "./ad-feedback";
import { loadRunGate } from "./gate-state";
import { adGate, isGenerateDenial, repairToolCall, runGate, turnCalls, withSteer, type Gate, type TurnCall } from "./gating";
import { AD_APPROVALS, AD_WAITING_NOTES, adInstructions, adTools, loadAdState } from "./ad-session";
import { settleBriefing } from "./run-stale";
import { RUN_APPROVALS, RUN_WAITING_NOTES, loadRunState, runInstructions, runTools } from "./run-session";
import { loadMessages, loadSession, saveMessages } from "./store";
import { approvalSecret, closeWaitingCalls, drain, userText } from "./stream";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const generateMessageId = createIdGenerator({ prefix: "msg", size: 16 });

/** What differs between a run session and an ad session. */
type Kind = {
  instructions: SystemModelMessage[];
  /** `ai_calls` trace ids for this chat's model calls (spec §3.2). */
  trace: Parameters<typeof stepTelemetry>[0];
  /** `source` empty: schemas only, to validate the history. */
  tools: (source?: NoteSource) => ToolSet;
  waitingNotes: Record<string, string>;
  approvals: Record<string, "user-approval">;
  /**
   * The tools the next step may call (#193). `loaded`: the state loaded for
   * the instructions is still current; otherwise it is re-read.
   */
  gate: (calls: TurnCall[], loaded: boolean, generateDenied: boolean) => Promise<Gate<string>>;
  /** After the reply is saved: the ad session records `clarify` feedback. */
  onSaved?: (lastUser: UIMessage | undefined, newUserTurn: boolean, response: UIMessage) => Promise<void>;
  /** After every turn, saved or not: the run session settles a run left `briefing`. */
  onEnded?: () => Promise<void>;
};

/**
 * The ad's chat (spec §4.1: created on the ad's first message). RLS: only
 * the visitor's ad. Two first messages at once both end up on the one chat
 * (`chats.ad_id` is unique).
 */
export async function findOrCreateAdChat(supabase: Supabase, adId: string): Promise<string | null> {
  const { data: chat } = await supabase.from("chats").select("id").eq("ad_id", adId).maybeSingle();
  if (chat) return chat.id;
  const { data: ad } = await supabase.from("ads").select("id, brand_id").eq("id", adId).maybeSingle();
  const brandId = ad?.brand_id;
  if (!ad || !brandId) return null;
  const { data: created, error } = await supabase.from("chats").insert({ brand_id: brandId, ad_id: adId }).select("id").single();
  if (created) return created.id;
  if (error?.code !== "23505") console.error("[session] ad chat insert failed", error);
  return (await supabase.from("chats").select("id").eq("ad_id", adId).maybeSingle()).data?.id ?? null;
}

export async function sessionTurn(supabase: Supabase, chatId: string, incoming: unknown): Promise<Response> {
  // Read first: in production a missing secret fails the turn closed (#88), before anything is saved.
  const toolApprovalSecret = approvalSecret();
  const session = await loadSession(supabase, chatId);
  if (!session) return Response.json({ error: "Chat not found" }, { status: 404 });
  const [notes, history] = await Promise.all([listStandingNotes(supabase, session.brandId), loadMessages<UIMessage>(supabase, chatId)]);

  let kind: Kind;
  if (session.runId) {
    const runId = session.runId;
    const run = await loadRunState(supabase, runId);
    if (!run) return Response.json({ error: "Run not found" }, { status: 404 });
    kind = {
      instructions: runInstructions(run, notes),
      trace: { skill: "run_agent", brandId: run.brandId, runId, chatId },
      tools: (source) => runTools(supabase, runId, run.brandId, source),
      waitingNotes: RUN_WAITING_NOTES,
      approvals: RUN_APPROVALS,
      gate: async (calls, loaded, generateDenied) => {
        const initial = { status: run.status, proposedBriefs: run.briefs.filter((b) => b.status === "proposed").length };
        const state = loaded ? initial : ((await loadRunGate(supabase, runId)) ?? initial);
        return runGate(state, { calls, generateDenied });
      },
      // A turn that ended without writeBriefs (a text-only reply, or the chat
      // model failed) leaves `briefing` for review with Retry (#191).
      onEnded: () => settleBriefing(supabase, runId),
    };
  } else if (session.adId) {
    const adId = session.adId;
    const ad = await loadAdState(supabase, adId);
    if (!ad) return Response.json({ error: "Ad not found" }, { status: 404 });
    kind = {
      instructions: adInstructions(ad, notes),
      trace: { skill: "ad_agent", brandId: ad.brandId, adId, chatId },
      tools: (source) => adTools(supabase, adId, ad.brandId, source && { ...source, adId }),
      waitingNotes: AD_WAITING_NOTES,
      approvals: AD_APPROVALS,
      gate: async (calls) => adGate(calls),
      // Feedback the agent answered with a question is stored with route `clarify` (spec §2.2).
      onSaved: async (lastUser, newUserTurn, response) => {
        if (!lastUser || !newUserTurn || !response.parts.some((p) => p.type === "tool-askUser")) return;
        const text = userText(lastUser);
        if (text) await recordClarify(supabase, { id: adId, brandId: ad.brandId }, text);
      },
    };
  } else {
    return Response.json({ error: "This chat has no run or ad" }, { status: 400 });
  }

  // The client sends only its newest message. A known id replaces the
  // stored one (an approval or tool output answered on the client); a new
  // id is appended.
  const message = incoming as UIMessage;
  const known = history.findIndex((m) => m.id === message.id);
  const merged = known >= 0 ? history.with(known, message) : [...history, message];

  let messages: UIMessage[];
  try {
    messages = await validateUIMessages({ messages: merged, tools: kind.tools() as never });
  } catch (error) {
    console.error("[session] invalid messages", error);
    return Response.json({ error: "Invalid message" }, { status: 400 });
  }
  await saveMessages(supabase, chatId, [messages.at(-1)!]);

  const lastUser = messages.findLast((m) => m.role === "user");
  const newUserTurn = messages.at(-1)?.role === "user";
  const tools = kind.tools({ userText: lastUser ? userText(lastUser) : null, adId: null });
  // The client's Cancel on the brief cards, answered in this request.
  const generateDenied = !newUserTurn && isGenerateDenial(messages.at(-1));

  const telemetry = stepTelemetry(kind.trace, MODELS.chat);
  const modelMessages = await convertToModelMessages(closeWaitingCalls(messages, kind.waitingNotes), { tools });
  // One Braintrust trace per turn: the steps, tool calls and any model call a
  // tool makes go under this span. Ended in `onEnd`, once the reply is saved.
  const span = startAiSpan(kind.trace.skill, kind.trace, newUserTurn && lastUser ? userText(lastUser) : "[answered a card]");
  const result = withCurrent(span, () => streamText({
    model: MODELS.chat,
    instructions: kind.instructions,
    messages: modelMessages,
    tools,
    stopWhen: isStepCount(12),
    // Status-gated tools (#193, spec §4.1): which tools each step may call,
    // and the step a run must take next, follow the run's or ad's status.
    // The state loaded above holds only for the first step of a new user
    // message: an approved call (Generate) runs before step 0 and changes it.
    prepareStep: async ({ steps, stepNumber }) => withSteer(await kind.gate(turnCalls(steps), stepNumber === 0 && newUserTurn, generateDenied), kind.instructions),
    // An askUser with a fourth option keeps the first three (#203).
    repairToolCall,
    // Pause 2 and the cards (spec §2.1): signed, so a client can't forge an approval [R4 §5].
    toolApproval: kind.approvals,
    experimental_toolApprovalSecret: toolApprovalSecret,
    // The chat model's fallback (spec §6.1, #191): the Gateway retries the
    // request on MODELS.textFallback when the primary fails before answering.
    providerOptions: { gateway: { models: [MODELS.textFallback] } },
    ...telemetry,
    // `step.model` is the model asked for; the Gateway names the one that
    // answered in `response.modelId`, so ai_calls records the fallback.
    onStepEnd: (step) =>
      telemetry.onStepEnd({
        stepNumber: step.stepNumber,
        model: { modelId: answeredBy(step.response.modelId) },
        usage: step.usage,
        providerMetadata: step.providerMetadata,
        performance: step.performance,
      }),
    onFinish: ({ response }) => {
      const model = answeredBy(response.modelId);
      if (model !== MODELS.chat) console.warn(`[session] ${MODELS.chat} failed, answered by ${model}`);
    },
  }));

  // Finish the turn even with no browser attached (multi-select sends N
  // first messages and doesn't read the streams) [R4 §5].
  void result.consumeStream();

  const uiStream = toUIMessageStream({
    stream: result.stream,
    tools,
    originalMessages: messages,
    generateMessageId,
    onError: (error) => {
      console.error("[session] stream error", error);
      span.log({ error });
      return "Something went wrong on our side. Try again in a moment.";
    },
    onEnd: async ({ responseMessage }) => {
      try {
        await saveMessages(supabase, chatId, [responseMessage]);
        await kind.onSaved?.(lastUser, newUserTurn, responseMessage);
      } catch (error) {
        console.error("[session] save failed", error);
      }
      await kind.onEnded?.().catch((error) => console.error("[session] onEnded failed", error));
      span.log({ output: responseMessage.parts });
      span.end();
    },
  });
  const [forClient, forServer] = uiStream.tee();
  after(() => drain(forServer));
  return createUIMessageStreamResponse({ stream: forClient });
}

/**
 * The full model id that answered a chat turn. The Gateway reports it
 * without the provider ("gpt-6-luna"), so it is matched against the chat
 * model and its fallback; anything else is kept as reported.
 */
function answeredBy(reported: string | undefined): string {
  if (!reported) return MODELS.chat;
  const tail = reported.replace(/^.*\//, "");
  for (const id of [MODELS.chat, MODELS.textFallback]) if (id.replace(/^.*\//, "") === tail) return id;
  return reported;
}
