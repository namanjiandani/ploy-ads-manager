// Chat persistence (spec §3.2, §4.1): a chat per run or per ad (R10 D2),
// plus the legacy one per brand until R10's contract (#165). One
// `chat_messages` row per UIMessage. `parts` is a `json` column, so key order
// survives for prompt caching [R4 §5].
import "server-only";
import type { Json } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";
import type { UIMessage } from "ai";
import type { ChatUIMessage } from "./tools";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export async function loadChat(
  supabase: Supabase,
  brandId: string,
): Promise<{ chatId: string; messages: ChatUIMessage[] } | null> {
  const { data: chat } = await supabase
    .from("chats")
    .select("id")
    .eq("brand_id", brandId)
    .is("run_id", null)
    .is("ad_id", null)
    .maybeSingle();
  if (!chat) return null;
  return { chatId: chat.id, messages: await loadMessages<ChatUIMessage>(supabase, chat.id) };
}

/** A session (R10 D2): the chat row by id (RLS: only the visitor's) and its subject. */
export type Session = { chatId: string; brandId: string; runId: string | null; adId: string | null };

export async function loadSession(supabase: Supabase, chatId: string): Promise<Session | null> {
  const { data } = await supabase.from("chats").select("id, brand_id, run_id, ad_id").eq("id", chatId).maybeSingle();
  return data ? { chatId: data.id, brandId: data.brand_id, runId: data.run_id, adId: data.ad_id } : null;
}

export async function loadMessages<M extends UIMessage = ChatUIMessage>(supabase: Supabase, chatId: string): Promise<M[]> {
  const { data: rows, error } = await supabase
    .from("chat_messages")
    .select("message_id, role, parts, metadata")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw new Error(`loadMessages: ${error.message}`);
  return (rows ?? []).map(
    (r) =>
      ({
        id: r.message_id,
        role: r.role as M["role"],
        parts: r.parts as M["parts"],
        ...(r.metadata != null ? { metadata: r.metadata as never } : {}),
      }) as M,
  );
}

/**
 * Insert new messages and update changed ones, keyed by (chat_id,
 * message_id). Rows keep their first `created_at`, so order is stable.
 */
export async function saveMessages(supabase: Supabase, chatId: string, messages: UIMessage[]) {
  if (!messages.length) return;
  const { error } = await supabase.from("chat_messages").upsert(
    messages.map((m) => ({
      chat_id: chatId,
      message_id: m.id,
      role: m.role,
      parts: m.parts as unknown as NonNullable<Json>,
      metadata: (m.metadata ?? null) as Json,
    })),
    { onConflict: "chat_id,message_id" },
  );
  if (error) throw new Error(`saveMessages: ${error.message}`);
}
