// POST /api/chat (spec §4.1): the agent. Streams the chat model's reply and
// tool progress as a UI message stream, and saves the conversation to
// `chat_messages`, even if the tab closes mid-stream.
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
import { buildInstructions, type CampaignState } from "@/lib/chat/instructions";
import { loadChat, saveMessages } from "@/lib/chat/store";
import { chatTools, type ChatUIMessage } from "@/lib/chat/tools";
import { MODELS } from "@/lib/config";
import { isResearchPending } from "@/lib/research/steps";
import { createClient } from "@/lib/supabase/server";

// Research runs inside a tool call here (about 60-90 s, spec §5.4).
export const maxDuration = 300;

const generateMessageId = createIdGenerator({ prefix: "msg", size: 16 });

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { brandId?: unknown; message?: unknown } | null;
  const brandId = typeof body?.brandId === "string" ? body.brandId : null;
  if (!brandId || !body?.message) return Response.json({ error: "brandId and message are required" }, { status: 400 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return Response.json({ error: "Not signed in" }, { status: 401 });

  // RLS: only the visitor's own brand comes back.
  const { data: brand } = await supabase
    .from("brands")
    .select("id, domain, research_status, research_step, research_error, research_warnings, updated_at, brand_kits(name, one_liner, default_cta)")
    .eq("id", brandId)
    .maybeSingle();
  const [chat, campaigns] = brand
    ? await Promise.all([loadChat(supabase, brandId), loadCampaigns(supabase, brandId)])
    : [null, []];
  if (!brand || !chat) return Response.json({ error: "Brand not found" }, { status: 404 });

  const tools = chatTools(supabase, brandId);

  // The client sends only its newest message. A message with a known id
  // replaces the stored one (a tool output added on the client); a new id is
  // appended.
  const incoming = body.message as ChatUIMessage;
  const known = chat.messages.findIndex((m) => m.id === incoming.id);
  const merged = known >= 0 ? chat.messages.with(known, incoming) : [...chat.messages, incoming];

  let messages: ChatUIMessage[];
  try {
    messages = await validateUIMessages<ChatUIMessage>({ messages: merged, tools });
  } catch (error) {
    console.error("[chat] invalid messages", error);
    return Response.json({ error: "Invalid message" }, { status: 400 });
  }

  // Save the user's message now, so a reload mid-reply shows it and the
  // workspace doesn't start research a second time.
  await saveMessages(supabase, chat.chatId, [messages.at(-1)!]);

  const researchPending = isResearchPending(brand);
  const result = streamText({
    model: MODELS.chat,
    instructions: buildInstructions(brand, campaigns),
    messages: await convertToModelMessages(closeWaitingSetupCalls(messages), { tools }),
    tools,
    stopWhen: isStepCount(12),
    // A brand that hasn't been researched yet gets research on the first
    // step, whatever the message says (spec §1.2: research starts
    // automatically).
    prepareStep: ({ stepNumber }) =>
      researchPending && stepNumber === 0 ? { toolChoice: { type: "tool", toolName: "researchStore" } } : undefined,
  });

  // Read the model stream to the end even if the browser goes away
  // (spec §4.1, R4 §5).
  void result.consumeStream();

  const uiStream = toUIMessageStream<typeof tools, ChatUIMessage>({
    stream: result.stream,
    tools,
    originalMessages: messages,
    generateMessageId,
    onError: (error) => {
      console.error("[chat] stream error", error);
      return "Something went wrong on our side. Try again in a moment.";
    },
    onEnd: async ({ responseMessage }) => {
      try {
        await saveMessages(supabase, chat.chatId, [responseMessage]);
      } catch (error) {
        console.error("[chat] save failed", error);
      }
    },
  });

  // One copy goes to the browser. The other is drained here, inside
  // `after()`, so `onEnd` (the save) still runs when the browser disconnects
  // and cancels its copy.
  const [forClient, forServer] = uiStream.tee();
  after(() => drain(forServer));

  return createUIMessageStreamResponse({ stream: forClient });
}

/**
 * The model's view of the history only (what's saved is unchanged): a
 * `confirmSetup` call that is still waiting for the user, followed by later
 * messages (the user chatted while the setup screen was open), gets a
 * placeholder result. A tool call with no result would make the provider
 * reject the request.
 */
function closeWaitingSetupCalls(messages: ChatUIMessage[]): ChatUIMessage[] {
  return messages.map((m, i) => {
    if (i === messages.length - 1 || m.role !== "assistant") return m;
    if (!m.parts.some((p) => p.type === "tool-confirmSetup" && p.state === "input-available")) return m;
    return {
      ...m,
      parts: m.parts.map((p) =>
        p.type === "tool-confirmSetup" && p.state === "input-available"
          ? ({
              ...p,
              state: "output-available",
              output: { status: "waiting", note: "The setup screen is still open; the user hasn't confirmed yet." },
            } as unknown as typeof p)
          : p,
      ),
    };
  });
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function loadCampaigns(supabase: Supabase, brandId: string): Promise<CampaignState[]> {
  const { data, error } = await supabase
    .from("campaigns")
    .select("name, goal, offer, created_at, campaign_products(position, products(title))")
    .eq("brand_id", brandId)
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) console.error("[chat] campaigns load failed", error);
  return (data ?? []).map((c) => ({
    name: c.name,
    goal: c.goal,
    offer: (c.offer as { text?: string } | null)?.text ?? null,
    products: [...c.campaign_products]
      .sort((a, b) => a.position - b.position)
      .map((cp) => cp.products?.title)
      .filter((t): t is string => !!t),
  }));
}

async function drain(stream: ReadableStream<unknown>) {
  const reader = stream.getReader();
  try {
    while (!(await reader.read()).done) {
      // discard
    }
  } catch (error) {
    console.error("[chat] drain failed", error);
  }
}
