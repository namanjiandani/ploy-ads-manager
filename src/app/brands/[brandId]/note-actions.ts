"use server";

// Server actions for standing notes (spec §2.3): the Notes list and a note
// card answered after the user chatted past it. They run as the visitor, so
// RLS applies.
import { z } from "zod";
import { loadAttachedAd } from "@/lib/chat/ad-feedback";
import { loadChat, saveMessages } from "@/lib/chat/store";
import type { ChatUIMessage } from "@/lib/chat/tools";
import {
  archiveStandingNote,
  listStandingNotes,
  noteInputSchema,
  saveStandingNote,
  type NoteRow,
  type SaveNoteResult,
} from "@/lib/notes/notes";
import { closeNotePart, type NotePart } from "@/lib/notes/note-calls";
import { createClient } from "@/lib/supabase/server";

const id = z.string().uuid();

export async function listNotes(brandId: string): Promise<NoteRow[]> {
  if (!id.safeParse(brandId).success) return [];
  return listStandingNotes(await createClient(), brandId);
}

export async function archiveNote(brandId: string, noteId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!id.safeParse(brandId).success || !id.safeParse(noteId).success) return { ok: false, error: "Note not found." };
  return archiveStandingNote(await createClient(), brandId, noteId);
}

/**
 * Save or Don't save on a note card that is no longer in the newest chat
 * message (the user chatted since). The AI SDK resumes only an approval in
 * the newest message, so this does the tool's work here and marks the call
 * answered in the saved chat, as the brief editor's Generate does (E5).
 * Returns what the call's result now is, so the browser can patch its copy.
 */
export async function answerNoteFromChat(
  brandId: string,
  toolCallId: string,
  approved: boolean,
  openCampaignId: string | null,
): Promise<{ ok: true; output: SaveNoteResult | null } | { ok: false; error: string }> {
  const supabase = await createClient();
  const chat = await loadChat(supabase, brandId);
  if (!chat) return { ok: false, error: "Chat not found." };
  const at = chat.messages.findIndex((m) =>
    m.parts.some((p) => p.type === "tool-proposeStandingNote" && p.toolCallId === toolCallId && p.state === "approval-requested"),
  );
  if (at < 0) return { ok: false, error: "This note was already answered." };
  const message = chat.messages[at];
  const part = message.parts.find((p): p is NotePart => p.type === "tool-proposeStandingNote" && p.toolCallId === toolCallId)!;

  let output: SaveNoteResult | null = null;
  if (approved) {
    const input = noteInputSchema.safeParse(part.input);
    if (!input.success) return { ok: false, error: "This note can't be saved." };
    // The user's message the proposal answered: the last one before it.
    const user = chat.messages.slice(0, at).findLast((m) => m.role === "user");
    const ad = user?.metadata?.adId ? await loadAttachedAd(supabase, brandId, user.metadata.adId) : null;
    output = await saveStandingNote(supabase, brandId, input.data, {
      userText: user ? user.parts.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("\n").trim() : null,
      adId: ad?.id ?? null,
      adCampaignId: ad?.campaignId ?? null,
      openCampaignId: openCampaignId && id.safeParse(openCampaignId).success ? openCampaignId : null,
    });
    if (!output.ok) return { ok: false, error: output.error };
  }

  const closed: ChatUIMessage = {
    ...message,
    parts: message.parts.map((p) => (p.type === "tool-proposeStandingNote" && p.toolCallId === toolCallId ? closeNotePart(p, output) : p)),
  };
  try {
    await saveMessages(supabase, chat.chatId, [closed]);
  } catch (error) {
    console.error("[notes] closing the approval in the chat failed", error);
  }
  return { ok: true, output };
}
