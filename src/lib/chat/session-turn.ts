// One turn of a session (spec §4.1, R10 D2): `POST /api/chat` with
// `{ chatId, message }` (or `{ adId, message }`, which finds or creates the
// ad's chat). The tools are bound to the chat's ad.
import "server-only";
import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  validateUIMessages,
  type UIMessage,
} from "ai";
import { withCurrent } from "braintrust";
import { after } from "next/server";
import { stepTelemetry } from "@/lib/ai/calls";
import { startAiSpan } from "@/lib/ai/tracing";
import { MODELS } from "@/lib/config";
import { listStandingNotes } from "@/lib/notes/notes";
import type { createClient } from "@/lib/supabase/server";
import { recordClarify } from "./ad-feedback";
import { answeredBy } from "./answered-by";
import { adGate, repairToolCall, turnCalls } from "./gating";
import { AD_APPROVALS, AD_WAITING_NOTES, adInstructions, adTools, loadAdState } from "./ad-session";
import { loadMessages, loadSession, saveMessages } from "./store";
import { approvalSecret, closeWaitingCalls, drain, userText } from "./stream";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Who can answer a turn: the chat model, then its fallback. */
const CHAT_MODELS = [MODELS.chat, MODELS.textFallback] as const;

const generateMessageId = createIdGenerator({ prefix: "msg", size: 16 });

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
  const adId = session.adId;
  if (!adId) return Response.json({ error: "This chat has no ad" }, { status: 400 });
  const [notes, history, ad] = await Promise.all([
    listStandingNotes(supabase, session.brandId),
    loadMessages<UIMessage>(supabase, chatId),
    loadAdState(supabase, adId),
  ]);
  if (!ad) return Response.json({ error: "Ad not found" }, { status: 404 });
  const instructions = adInstructions(ad, notes);
  const trace: Parameters<typeof stepTelemetry>[0] = { skill: "ad_agent", brandId: ad.brandId, campaignId: ad.campaignId, adId, chatId };

  // The client sends only its newest message. A known id replaces the
  // stored one (an approval or tool output answered on the client); a new
  // id is appended.
  const message = incoming as UIMessage;
  const known = history.findIndex((m) => m.id === message.id);
  const merged = known >= 0 ? history.with(known, message) : [...history, message];

  let messages: UIMessage[];
  try {
    messages = await validateUIMessages({ messages: merged, tools: adTools(supabase, adId, ad.brandId) as never });
  } catch (error) {
    console.error("[session] invalid messages", error);
    return Response.json({ error: "Invalid message" }, { status: 400 });
  }
  await saveMessages(supabase, chatId, [messages.at(-1)!]);

  const lastUser = messages.findLast((m) => m.role === "user");
  const newUserTurn = messages.at(-1)?.role === "user";
  const tools = adTools(supabase, adId, ad.brandId, { userText: lastUser ? userText(lastUser) : null, adId });

  const telemetry = stepTelemetry(trace, MODELS.chat);
  const modelMessages = await convertToModelMessages(closeWaitingCalls(messages, AD_WAITING_NOTES), { tools });
  // One Braintrust trace per turn: the steps, tool calls and any model call a
  // tool makes go under this span. Ended in `onEnd`, once the reply is saved.
  const span = startAiSpan(trace.skill, trace, newUserTurn && lastUser ? userText(lastUser) : "[answered a card]");
  const result = withCurrent(span, () => streamText({
    model: MODELS.chat,
    instructions,
    messages: modelMessages,
    tools,
    stopWhen: isStepCount(12),
    // Status-gated tools (#193, spec §4.1): one picture change per turn.
    prepareStep: async ({ steps }) => adGate(turnCalls(steps)),
    // An askUser with a fourth option keeps the first three (#203).
    repairToolCall,
    // The rule card (spec §2.1): signed, so a client can't forge an approval [R4 §5].
    toolApproval: AD_APPROVALS,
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
        model: { modelId: answeredBy(step.response.modelId, CHAT_MODELS) },
        usage: step.usage,
        providerMetadata: step.providerMetadata,
        performance: step.performance,
      }),
    onFinish: ({ response }) => {
      const model = answeredBy(response.modelId, CHAT_MODELS);
      if (model !== MODELS.chat) console.warn(`[session] ${MODELS.chat} failed, answered by ${model}`);
    },
  }));

  // Finish the turn even if the tab closes [R4 §5].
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
        // Feedback the agent answered with a question is stored with route `clarify` (spec §2.2).
        const asked = newUserTurn && lastUser && responseMessage.parts.some((p) => p.type === "tool-askUser") ? userText(lastUser) : null;
        if (asked) await recordClarify(supabase, { id: adId, brandId: ad.brandId }, asked);
      } catch (error) {
        console.error("[session] save failed", error);
      }
      span.log({ output: responseMessage.parts });
      span.end();
    },
  });
  const [forClient, forServer] = uiStream.tee();
  after(() => drain(forServer));
  return createUIMessageStreamResponse({ stream: forClient });
}
