"use server";

// Server actions for standing notes (spec §2.3): the Notes list. They run
// as the visitor, so RLS applies.
import { z } from "zod";
import { archiveStandingNote, listStandingNotes, type NoteRow } from "@/lib/notes/notes";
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
