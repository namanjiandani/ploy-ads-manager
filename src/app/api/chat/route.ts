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
import { loadAttachedAd, recordClarify } from "@/lib/chat/ad-feedback";
import { buildInstructions, type CampaignState, type OpenCampaignState } from "@/lib/chat/instructions";
import { loadChat, saveMessages } from "@/lib/chat/store";
import { chatMetadataSchema, chatTools, type ChatUIMessage } from "@/lib/chat/tools";
import { MODELS } from "@/lib/config";
import { listStandingNotes } from "@/lib/notes/notes";
import { isResearchPending } from "@/lib/research/steps";
import { createClient } from "@/lib/supabase/server";

// Research runs inside a tool call here (about 60-90 s, spec §5.4).
export const maxDuration = 300;

const generateMessageId = createIdGenerator({ prefix: "msg", size: 16 });

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { brandId?: unknown; message?: unknown; campaignId?: unknown } | null;
  const brandId = typeof body?.brandId === "string" ? body.brandId : null;
  const openCampaignId = typeof body?.campaignId === "string" ? body.campaignId : null;
  if (!brandId || !body?.message) return Response.json({ error: "brandId and message are required" }, { status: 400 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return Response.json({ error: "Not signed in" }, { status: 401 });

  // RLS: only the visitor's own brand comes back.
  const { data: brand } = await supabase
    .from("brands")
    .select("id, domain, research_status, research_step, research_error, research_warnings, updated_at, brand_kits(name, one_liner, default_cta, kit_status, confirmed_at, kit_updated_at)")
    .eq("id", brandId)
    .maybeSingle();
  const [chat, campaigns, openCampaign, notes] = brand
    ? await Promise.all([
        loadChat(supabase, brandId),
        loadCampaigns(supabase, brandId),
        loadOpenCampaign(supabase, brandId, openCampaignId),
        listStandingNotes(supabase, brandId),
      ])
    : [null, [], null, []];
  if (!brand || !chat) return Response.json({ error: "Brand not found" }, { status: 404 });

  // Schemas only, to validate the history; the tools that run are made
  // below, once the user's latest message is known.
  const schemaTools = chatTools(supabase, brandId);

  // The client sends only its newest message. A message with a known id
  // replaces the stored one (a tool output added on the client); a new id is
  // appended.
  const incoming = body.message as ChatUIMessage;
  const known = chat.messages.findIndex((m) => m.id === incoming.id);
  const merged = known >= 0 ? chat.messages.with(known, incoming) : [...chat.messages, incoming];

  let messages: ChatUIMessage[];
  try {
    messages = await validateUIMessages<ChatUIMessage>({ messages: merged, tools: schemaTools, metadataSchema: chatMetadataSchema });
  } catch (error) {
    console.error("[chat] invalid messages", error);
    return Response.json({ error: "Invalid message" }, { status: 400 });
  }

  // Save the user's message now, so a reload mid-reply shows it and the
  // workspace doesn't start research a second time.
  await saveMessages(supabase, chat.chatId, [messages.at(-1)!]);

  // The ad attached to the user's latest message (spec §2.2). Also on a
  // resumed turn (an askUser answer), which continues that message.
  const lastUser = messages.findLast((m) => m.role === "user");
  const attachedId = lastUser?.metadata?.adId;
  const attached = attachedId ? await loadAttachedAd(supabase, brandId, attachedId) : null;
  const newUserTurn = messages.at(-1)?.role === "user";

  // A standing note approved on this turn records the user's words it came
  // from (spec §2.3): the latest user message, which led to the proposal.
  const tools = chatTools(supabase, brandId, {
    userText: lastUser ? userText(lastUser) : null,
    adId: attached?.id ?? null,
    adCampaignId: attached?.campaignId ?? null,
    openCampaignId: openCampaign?.id ?? null,
  });

  const researchPending = isResearchPending(brand);
  const result = streamText({
    model: MODELS.chat,
    instructions: buildInstructions(brand, campaigns, openCampaign, attached, notes),
    messages: await convertToModelMessages(markAttachedAds(closeWaitingCalls(messages)), { tools }),
    tools,
    stopWhen: isStepCount(12),
    // Pause 2 (spec §2.1): Generate is a signed tool approval, so a client
    // can't forge one [R4 §5]. A standing note is saved only on Save (§2.3).
    toolApproval: { generateAds: "user-approval", proposeStandingNote: "user-approval" },
    experimental_toolApprovalSecret: approvalSecret(),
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
      // Feedback on the attached ad that the agent answered with a question
      // is stored with route `clarify` (spec §2.2).
      if (attached && newUserTurn && lastUser && responseMessage.parts.some((p) => p.type === "tool-askUser")) {
        const text = userText(lastUser);
        if (text) await recordClarify(supabase, attached, text);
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
 * The model's view of the history only (what's saved is unchanged): a call
 * that is still waiting for the user (a `confirmSetup` with no output, a
 * `generateAds` or `proposeStandingNote` approval with no answer, an
 * `askUser` nobody clicked), followed by later messages (the
 * user chatted while the screen was open), gets a placeholder result. A tool
 * call with no result would make the provider reject the request.
 */
function closeWaitingCalls(messages: ChatUIMessage[]): ChatUIMessage[] {
  return messages.map((m, i) => {
    if (i === messages.length - 1 || m.role !== "assistant") return m;
    if (!m.parts.some(isWaiting)) return m;
    return {
      ...m,
      parts: m.parts.map((p) => {
        if (!isWaiting(p)) return p;
        const note =
          p.type === "tool-confirmSetup"
            ? "The setup screen is still open; the user hasn't confirmed yet."
            : p.type === "tool-askUser"
              ? "The user didn't pick an option; their next message is the answer."
              : p.type === "tool-proposeStandingNote"
                ? "The note card is still in the chat; the user hasn't clicked Save or Don't save. Nothing is saved yet."
                : "The brief editor is still open; the user hasn't clicked Generate or Cancel yet.";
        // No approval on the placeholder: the model only needs to know it's still open.
        return { ...p, approval: undefined, state: "output-available", output: { status: "waiting", note } } as unknown as typeof p;
      }),
    };
  });
}

/**
 * The model's view only: a user message sent with an ad attached starts with
 * a note naming that ad (spec §2.2), so every turn of the history says which
 * ad it was about, including after an `askUser` answer resumes the agent.
 */
function markAttachedAds(messages: ChatUIMessage[]): ChatUIMessage[] {
  return messages.map((m) => {
    const adId = m.role === "user" ? m.metadata?.adId : undefined;
    if (!adId) return m;
    const note = `[Attached ad: adId ${adId}${m.metadata?.adLabel ? ` (${m.metadata.adLabel})` : ""}]`;
    return { ...m, parts: [{ type: "text", text: note }, ...m.parts] };
  });
}

function userText(m: ChatUIMessage): string {
  return m.parts.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("\n").trim();
}

function isWaiting(p: ChatUIMessage["parts"][number]): boolean {
  return (
    (p.type === "tool-confirmSetup" && p.state === "input-available") ||
    (p.type === "tool-generateAds" && p.state === "approval-requested") ||
    (p.type === "tool-askUser" && p.state === "input-available") ||
    (p.type === "tool-proposeStandingNote" && p.state === "approval-requested")
  );
}

let warnedNoSecret = false;
function approvalSecret(): string | undefined {
  const secret = process.env.AI_APPROVAL_SECRET;
  if (!secret && !warnedNoSecret) {
    warnedNoSecret = true;
    console.warn("[chat] AI_APPROVAL_SECRET is not set: tool approvals are not signed");
  }
  return secret || undefined;
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function loadCampaigns(supabase: Supabase, brandId: string): Promise<CampaignState[]> {
  const { data, error } = await supabase
    .from("campaigns")
    .select(
      "id, name, goal, offer, created_at, campaign_products(position, removed_at, products(id, title)), briefs(product_id, angle, status), ads(status)",
    )
    .eq("brand_id", brandId)
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) console.error("[chat] campaigns load failed", error);
  return (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    goal: c.goal,
    offer: (c.offer as { text?: string } | null)?.text ?? null,
    products: [...c.campaign_products]
      .sort((a, b) => a.position - b.position)
      // R8 D5: a product removed from the campaign is left out.
      .filter((cp) => !cp.removed_at)
      .flatMap((cp) => (cp.products ? [cp.products] : []))
      .map((p) => {
        const briefs = c.briefs.filter((b) => b.product_id === p.id);
        return {
          id: p.id,
          title: p.title,
          approvedAngles: briefs.filter((b) => b.status === "approved").map((b) => b.angle),
          proposedAngles: briefs.filter((b) => b.status === "proposed").map((b) => b.angle),
        };
      }),
    adsCount: c.ads.length,
  }));
}

/**
 * The campaign open in the work panel (the one in the URL, else the newest)
 * and its ads (spec §4.1: id, product, angle, headline, status).
 */
async function loadOpenCampaign(supabase: Supabase, brandId: string, campaignId: string | null): Promise<OpenCampaignState | null> {
  const base = supabase.from("campaigns").select("id, name, ads(id, status, approved_version_id, rejected_at, created_at, products(title), briefs(angle, headline))").eq("brand_id", brandId);
  const { data, error } = await (campaignId
    ? base.eq("id", campaignId).maybeSingle()
    : base.order("created_at", { ascending: false }).limit(1).maybeSingle());
  if (error) console.error("[chat] open campaign load failed", error);
  if (!data) return campaignId ? loadOpenCampaign(supabase, brandId, null) : null;
  return {
    id: data.id,
    name: data.name,
    ads: [...data.ads]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((a) => ({
        id: a.id,
        product: a.products?.title ?? "",
        angle: a.briefs?.angle ?? null,
        headline: a.briefs?.headline ?? null,
        status: a.status,
        approved: !!a.approved_version_id,
        rejected: !!a.rejected_at,
      })),
  };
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
