// One turn of a session (spec §4.1, R10 D2): `POST /api/chat` with
// `{ chatId, message }`. The chat's subject (a run; an ad from #160) picks
// the instructions and the tools, which are bound to that subject.
import "server-only";
import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  validateUIMessages,
} from "ai";
import { after } from "next/server";
import { MODELS } from "@/lib/config";
import { listStandingNotes } from "@/lib/notes/notes";
import type { createClient } from "@/lib/supabase/server";
import { RUN_APPROVALS, RUN_WAITING_NOTES, loadRunState, runInstructions, runTools, type RunUIMessage } from "./run-session";
import { loadMessages, loadSession, saveMessages } from "./store";
import { approvalSecret, closeWaitingCalls, drain, userText } from "./stream";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const generateMessageId = createIdGenerator({ prefix: "msg", size: 16 });

export async function sessionTurn(supabase: Supabase, chatId: string, incoming: unknown): Promise<Response> {
  const session = await loadSession(supabase, chatId);
  if (!session) return Response.json({ error: "Chat not found" }, { status: 404 });
  if (!session.runId) return Response.json({ error: "This chat has no run" }, { status: 400 });
  const runId = session.runId;

  const [run, notes, history] = await Promise.all([
    loadRunState(supabase, runId),
    listStandingNotes(supabase, session.brandId),
    loadMessages<RunUIMessage>(supabase, chatId),
  ]);
  if (!run) return Response.json({ error: "Run not found" }, { status: 404 });

  // The client sends only its newest message. A known id replaces the
  // stored one (an approval or tool output answered on the client); a new
  // id is appended.
  const message = incoming as RunUIMessage;
  const known = history.findIndex((m) => m.id === message.id);
  const merged = known >= 0 ? history.with(known, message) : [...history, message];

  let messages: RunUIMessage[];
  try {
    messages = await validateUIMessages<RunUIMessage>({ messages: merged, tools: runTools(supabase, runId, run.brandId) });
  } catch (error) {
    console.error("[session] invalid messages", error);
    return Response.json({ error: "Invalid message" }, { status: 400 });
  }
  await saveMessages(supabase, chatId, [messages.at(-1)!]);

  const lastUser = messages.findLast((m) => m.role === "user");
  const tools = runTools(supabase, runId, run.brandId, {
    userText: lastUser ? userText(lastUser) : null,
    adId: null,
    adCampaignId: null,
    openCampaignId: null,
  });

  const result = streamText({
    model: MODELS.chat,
    instructions: runInstructions(run, notes),
    messages: await convertToModelMessages(closeWaitingCalls(messages, RUN_WAITING_NOTES), { tools }),
    tools,
    stopWhen: isStepCount(12),
    // Pause 2 and the two cards (spec §2.1): signed, so a client can't forge an approval [R4 §5].
    toolApproval: RUN_APPROVALS,
    experimental_toolApprovalSecret: approvalSecret(),
  });

  // Finish the turn even with no browser attached (multi-select sends N
  // first messages and doesn't read the streams) [R4 §5].
  void result.consumeStream();

  const uiStream = toUIMessageStream<typeof tools, RunUIMessage>({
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
      } catch (error) {
        console.error("[session] save failed", error);
      }
    },
  });
  const [forClient, forServer] = uiStream.tee();
  after(() => drain(forServer));
  return createUIMessageStreamResponse({ stream: forClient });
}
