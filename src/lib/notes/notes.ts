// Standing notes (spec §2.3, R10 D6): brand-wide rules the user approved
// for every later brief and image. Saving, archiving and listing them. Runs
// as the visitor, so RLS applies.
//
// How notes reach later generations is not here: `loadBriefContext`
// (src/lib/briefs/write.ts) and `loadJobContext` (src/lib/jobs/run.ts) read
// the brand's active notes.
import "server-only";
import { z } from "zod";
import type { KitVoice } from "@/lib/brand-kit";
import type { Json } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";
import { avoidTextProblem } from "./note-text";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export const NOTE_KINDS = ["avoid", "rule"] as const;

/** What a session's agent proposes (spec §4.2). */
export const noteInputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe('For kind "avoid": only the word or short phrase to avoid (at most 4 words, not a sentence), e.g. "grip". For kind "rule": the rule as one short sentence, e.g. "No dark backgrounds".'),
  kind: z.enum(NOTE_KINDS).describe('"avoid": a word or claim never to use in ad copy. "rule": a style or content rule for every brief and image.'),
})
  // A sentence as an avoid term never matches copy: refused before the card shows, so the agent retries.
  .superRefine((note, ctx) => {
    const problem = note.kind === "avoid" ? avoidTextProblem(note.text) : null;
    if (problem) ctx.addIssue({ code: "custom", path: ["text"], message: problem });
  });
export type NoteInput = z.infer<typeof noteInputSchema>;

/** Where the note came from: the user's message, and the session's ad if any. */
export type NoteSource = { userText: string | null; adId: string | null };

export type SaveNoteResult =
  | { ok: true; noteId: string; scopeLabel: string; appliesTo: string }
  | { ok: false; error: string };

/** The confirmation every saved note carries (spec §2.3). */
export const NOTE_APPLIES_TO =
  "Applies to new briefs and images. Existing ads stay as they are; regenerate one to apply it.";

/**
 * Save an approved note as `active` (spec §2.3). An `avoid` note is also
 * added to the kit's `voice.avoid`. The user's words are stored in
 * `feedback` with route `standing_note` and the note points to that row.
 * Saving the same note twice returns the first one.
 */
export async function saveStandingNote(supabase: Supabase, brandId: string, input: NoteInput, source: NoteSource): Promise<SaveNoteResult> {
  const text = input.text.trim();
  const scopeLabel = "Brand-wide";

  const { data: existing } = await supabase
    .from("standing_notes")
    .select("id, text")
    .eq("brand_id", brandId)
    .eq("kind", input.kind)
    .eq("status", "active");
  const same = (existing ?? []).find((n) => n.text.toLowerCase() === text.toLowerCase());
  if (same) return { ok: true, noteId: same.id, scopeLabel, appliesTo: NOTE_APPLIES_TO };

  const feedbackId = await recordNoteFeedback(supabase, brandId, source);

  const { data: note, error } = await supabase
    .from("standing_notes")
    .insert({ brand_id: brandId, kind: input.kind, text, feedback_id: feedbackId })
    .select("id")
    .single();
  if (error || !note) {
    console.error("[notes] insert failed", error);
    return { ok: false, error: "Saving the note failed on our side." };
  }

  if (input.kind === "avoid") {
    await updateKitAvoid(supabase, brandId, (avoid) =>
      avoid.some((a) => a.toLowerCase() === text.toLowerCase()) ? null : [...avoid, text],
    );
  }
  return { ok: true, noteId: note.id, scopeLabel, appliesTo: NOTE_APPLIES_TO };
}

/**
 * Archive a note (spec §2.3, the Notes list). An archived `avoid` note also
 * leaves the kit's `voice.avoid`, unless another active avoid note has the
 * same term.
 */
export async function archiveStandingNote(supabase: Supabase, brandId: string, noteId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: note, error } = await supabase
    .from("standing_notes")
    .update({ status: "archived" })
    .eq("id", noteId)
    .eq("brand_id", brandId)
    .select("kind, text")
    .maybeSingle();
  if (error || !note) {
    if (error) console.error("[notes] archive failed", error);
    return { ok: false, error: "Archiving the note failed. Try again." };
  }
  if (note.kind === "avoid") {
    const { data: others } = await supabase
      .from("standing_notes")
      .select("text")
      .eq("brand_id", brandId)
      .eq("kind", "avoid")
      .eq("status", "active");
    const term = note.text.toLowerCase();
    if (!(others ?? []).some((o) => o.text.toLowerCase() === term)) {
      await updateKitAvoid(supabase, brandId, (avoid) => {
        const next = avoid.filter((a) => a.toLowerCase() !== term);
        return next.length === avoid.length ? null : next;
      });
    }
  }
  return { ok: true };
}

export type NoteRow = {
  id: string;
  kind: (typeof NOTE_KINDS)[number];
  text: string;
  status: "active" | "archived";
  createdAt: string;
};

/** Every note of the brand, newest first. */
export async function listStandingNotes(supabase: Supabase, brandId: string): Promise<NoteRow[]> {
  const { data, error } = await supabase
    .from("standing_notes")
    .select("id, kind, text, status, created_at")
    .eq("brand_id", brandId)
    .order("created_at", { ascending: false });
  if (error) console.error("[notes] list failed", error);
  return (data ?? []).map((n) => ({
    id: n.id,
    kind: n.kind,
    text: n.text,
    status: n.status,
    createdAt: n.created_at,
  }));
}

/** The user's words, stored as feedback with route `standing_note` (spec §2.2, §3.2), with the session's ad if any. */
async function recordNoteFeedback(supabase: Supabase, brandId: string, source: NoteSource): Promise<string | null> {
  const text = source.userText?.trim();
  if (!text) return null;
  const { data, error } = await supabase
    .from("feedback")
    .insert({ ad_id: source.adId, brand_id: brandId, text: text.slice(0, 2000), route: "standing_note", source: "chat" })
    .select("id")
    .single();
  if (error) console.error("[notes] feedback insert failed", error);
  return data?.id ?? null;
}

/** Read-modify-write of `brand_kits.voice.avoid`; `change` returns null for no change. */
async function updateKitAvoid(supabase: Supabase, brandId: string, change: (avoid: string[]) => string[] | null) {
  const { data: kit } = await supabase.from("brand_kits").select("voice").eq("brand_id", brandId).maybeSingle();
  if (!kit) return;
  const voice = (kit.voice ?? {}) as Partial<KitVoice>;
  const next = change(Array.isArray(voice.avoid) ? voice.avoid : []);
  if (!next) return;
  const { error } = await supabase
    .from("brand_kits")
    .update({ voice: { ...voice, avoid: next } as unknown as Json })
    .eq("brand_id", brandId);
  if (error) console.error("[notes] kit avoid update failed", error);
}
