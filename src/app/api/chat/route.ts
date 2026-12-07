// POST /api/chat (spec §4.1): one turn of a session (R10 D2). Streams the
// chat model's reply and tool progress as a UI message stream, and saves the
// conversation to `chat_messages`, even if the tab closes mid-stream.
//
// `{ chatId, message }` is a turn of a run's session (`sessionTurn`);
// `{ adId, message }` is a turn of that ad's session, whose chat is created
// on its first message.
import { findOrCreateAdChat, sessionTurn } from "@/lib/chat/session-turn";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 300;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { chatId?: unknown; adId?: unknown; message?: unknown } | null;
  if ((typeof body?.chatId !== "string" && typeof body?.adId !== "string") || !body.message) {
    return Response.json({ error: "chatId or adId, and message, are required" }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (typeof body.chatId === "string") return sessionTurn(supabase, body.chatId, body.message);
  const adId = String(body.adId);
  if (!/^[0-9a-f-]{36}$/i.test(adId)) return Response.json({ error: "Invalid ad" }, { status: 400 });
  const chatId = await findOrCreateAdChat(supabase, adId);
  if (!chatId) return Response.json({ error: "Ad not found" }, { status: 404 });
  return sessionTurn(supabase, chatId, body.message);
}
