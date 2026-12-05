// Chat persistence (spec §3.2, §4.1): one chat per brand, one
// `chat_messages` row per UIMessage. `parts` is a `json` column, so key order
// survives for prompt caching [R4 §5].
import "server-only";
import type { Json } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";
import type { ChatUIMessage } from "./tools";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export async function loadChat(
  supabase: Supabase,
  brandId: string,
): Promise<{ chatId: string; messages: ChatUIMessage[] } | null> {
  const { data: chat } = await supabase.from("chats").select("id").eq("brand_id", brandId).maybeSingle();
  if (!chat) return null;
  const { data: rows, error } = await supabase
    .from("chat_messages")
    .select("message_id, role, parts, metadata")
    .eq("chat_id", chat.id)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw new Error(`loadChat: ${error.message}`);
  const messages = (rows ?? []).map(
    (r) =>
      ({
        id: r.message_id,
        role: r.role as ChatUIMessage["role"],
        parts: r.parts as ChatUIMessage["parts"],
        ...(r.metadata != null ? { metadata: r.metadata as never } : {}),
      }) as ChatUIMessage,
  );
  return { chatId: chat.id, messages };
}

/**
 * Insert new messages and update changed ones, keyed by (chat_id,
 * message_id). Rows keep their first `created_at`, so order is stable.
 */
export async function saveMessages(supabase: Supabase, chatId: string, messages: ChatUIMessage[]) {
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
