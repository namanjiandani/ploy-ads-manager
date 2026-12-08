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
import { after } from "next/server";
import { MODELS } from "@/lib/config";
import { listStandingNotes, type NoteSource } from "@/lib/notes/notes";
import type { createClient } from "@/lib/supabase/server";
import { recordClarify } from "./ad-feedback";
import { loadAdGate, loadRunGate } from "./gate-state";
import { adGate, isGenerateDenial, runGate, turnCalls, type Gate, type AdGateState, type TurnCall } from "./gating";
import { AD_APPROVALS, AD_WAITING_NOTES, adInstructions, adTools, loadAdState } from "./ad-session";
import { RUN_APPROVALS, RUN_WAITING_NOTES, loadRunState, runInstructions, runTools } from "./run-session";
import { loadMessages, loadSession, saveMessages } from "./store";
import { approvalSecret, closeWaitingCalls, drain, userText } from "./stream";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const generateMessageId = createIdGenerator({ prefix: "msg", size: 16 });

/** What differs between a run session and an ad session. */
type Kind = {
  instructions: SystemModelMessage[];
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
      tools: (source) => runTools(supabase, runId, run.brandId, source),
      waitingNotes: RUN_WAITING_NOTES,
      approvals: RUN_APPROVALS,
      gate: async (calls, loaded, generateDenied) => {
        const initial = { status: run.status, proposedBriefs: run.briefs.filter((b) => b.status === "proposed").length };
        const state = loaded ? initial : ((await loadRunGate(supabase, runId)) ?? initial);
        return runGate(state, { calls, generateDenied });
      },
    };
  } else if (session.adId) {
    const adId = session.adId;
    const ad = await loadAdState(supabase, adId);
    if (!ad) return Response.json({ error: "Ad not found" }, { status: 404 });
    kind = {
      instructions: adInstructions(ad, notes),
      tools: (source) => adTools(supabase, adId, ad.brandId, source && { ...source, adId }),
      waitingNotes: AD_WAITING_NOTES,
      approvals: AD_APPROVALS,
      gate: async (_calls, loaded) => {
        const initial = { status: ad.status as AdGateState["status"], approved: ad.approvedVersionNo !== null, rejected: ad.rejected, hasImage: ad.versions.some((v) => v.current) };
        return adGate(loaded ? initial : ((await loadAdGate(supabase, adId)) ?? initial));
      },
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

  const result = streamText({
    model: MODELS.chat,
    instructions: kind.instructions,
    messages: await convertToModelMessages(closeWaitingCalls(messages, kind.waitingNotes), { tools }),
    tools,
    stopWhen: isStepCount(12),
    // Status-gated tools (#193, spec §4.1): which tools each step may call,
    // and the step a run must take next, follow the run's or ad's status.
    // The state loaded above holds only for the first step of a new user
    // message: an approved call (Generate) runs before step 0 and changes it.
    prepareStep: ({ steps, stepNumber }) => kind.gate(turnCalls(steps), stepNumber === 0 && newUserTurn, generateDenied),
    // Pause 2 and the cards (spec §2.1): signed, so a client can't forge an approval [R4 §5].
    toolApproval: kind.approvals,
    experimental_toolApprovalSecret: approvalSecret(),
  });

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
      return "Something went wrong on our side. Try again in a moment.";
    },
    onEnd: async ({ responseMessage }) => {
      try {
        await saveMessages(supabase, chatId, [responseMessage]);
        await kind.onSaved?.(lastUser, newUserTurn, responseMessage);
      } catch (error) {
        console.error("[session] save failed", error);
      }
    },
  });
  const [forClient, forServer] = uiStream.tee();
  after(() => drain(forServer));
  return createUIMessageStreamResponse({ stream: forClient });
}
