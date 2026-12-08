"use server";

// A session's saved messages (spec §4.1, R10 D2), for the run panel and the
// ad drawer. They run as the visitor, so RLS limits them to their own chats.
import type { UIMessage } from "ai";
import { z } from "zod";
import { sweepStaleBriefing } from "@/lib/chat/run-stale";
import { loadMessages } from "@/lib/chat/store";
import { createClient } from "@/lib/supabase/server";

const id = z.uuid();

/**
 * The run's chat (created with the run) and its messages. The panel polls
 * this while a run is briefing with no reply, so it also runs the brand's
 * `briefing` stale rule (#191): a stuck run moves to review over Realtime.
 */
export async function loadRunSession(runId: string): Promise<{ chatId: string; messages: UIMessage[] } | null> {
  if (!id.safeParse(runId).success) return null;
  const supabase = await createClient();
  const { data: chat } = await supabase.from("chats").select("id, brand_id").eq("run_id", runId).maybeSingle();
  if (!chat) return null;
  await sweepStaleBriefing(supabase, chat.brand_id);
  return { chatId: chat.id, messages: await loadMessages<UIMessage>(supabase, chat.id) };
}

/** The ad's chat, if it has one yet (it's created on the first message), and its messages. */
export async function loadAdSession(adId: string): Promise<{ chatId: string | null; messages: UIMessage[] }> {
  if (!id.safeParse(adId).success) return { chatId: null, messages: [] };
  const supabase = await createClient();
  const { data: chat } = await supabase.from("chats").select("id").eq("ad_id", adId).maybeSingle();
  if (!chat) return { chatId: null, messages: [] };
  return { chatId: chat.id, messages: await loadMessages<UIMessage>(supabase, chat.id) };
}
