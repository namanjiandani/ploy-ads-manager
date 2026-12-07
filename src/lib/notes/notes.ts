// Standing notes (spec §2.3): rules the user approved for every later brief
// and image. Saving, archiving and listing them. Runs as the visitor, so RLS
// applies; every campaign is also checked to be in this brand.
//
// How notes reach later generations is not here: `loadBriefContext`
// (src/lib/briefs/write.ts) and `loadJobContext` (src/lib/jobs/run.ts) read
// the active notes for the brand and the campaign being worked on.
import "server-only";
import { z } from "zod";
import type { KitVoice } from "@/lib/brand-kit";
import type { Json } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export const NOTE_KINDS = ["avoid", "rule"] as const;
export const NOTE_SCOPES = ["brand", "campaign"] as const;

/** What the agent proposes (spec §4.2). */
export const noteInputSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe('For kind "avoid": only the word or short phrase to avoid, e.g. "grip". For kind "rule": the rule as one short sentence, e.g. "No dark backgrounds".'),
  kind: z.enum(NOTE_KINDS).describe('"avoid": a word or claim never to use in ad copy. "rule": a style or content rule for every brief and image.'),
  scope: z.enum(NOTE_SCOPES).describe('"brand": every campaign of this brand. "campaign": only the open campaign.'),
  campaignId: z
    .string()
    .optional()
    .describe('For scope "campaign": the open campaign\'s campaignId from the current brand state'),
});
export type NoteInput = z.infer<typeof noteInputSchema>;

/** A session's note (R10 D6): always brand-wide, so no scope. */
export const brandNoteInputSchema = noteInputSchema.pick({ text: true, kind: true });

/** Where the note came from: the user's message, and the ad attached to it if any. */
export type NoteSource = {
  userText: string | null;
  adId: string | null;
  adCampaignId: string | null;
  openCampaignId: string | null;
};

export type SaveNoteResult =
  | { ok: true; noteId: string; scopeLabel: string; appliesTo: string }
  | { ok: false; error: string };

/** The confirmation every saved note carries (spec §2.3). */
export const NOTE_APPLIES_TO =
  "Applies to new briefs and images. Existing ads stay as they are; regenerate one to apply it.";

/**
 * Save an approved note as `active` (spec §2.3). A brand-wide `avoid` note is
 * also added to the kit's `voice.avoid`; a campaign `avoid` note is that
 * campaign's avoid list by itself (brief writing reads active avoid notes for
 * the campaign). When a campaign is known, the user's words are stored in
 * `feedback` with route `standing_note` and the note points to that row.
 * Saving the same note twice returns the first one.
 */
export async function saveStandingNote(
  supabase: Supabase,
  brandId: string,
  input: NoteInput,
  source: NoteSource,
): Promise<SaveNoteResult> {
  const text = input.text.trim();
  let campaignId: string | null = null;
  let scopeLabel = "Brand-wide";
  if (input.scope === "campaign") {
    // The id the agent passed, else the campaign open in the work panel.
    const id = input.campaignId ?? source.openCampaignId;
    const campaign = id ? await loadCampaign(supabase, brandId, id) : null;
    if (!campaign) return { ok: false, error: "That campaign wasn't found, so the note wasn't saved." };
    campaignId = campaign.id;
    scopeLabel = `${campaign.name} only`;
  }

  const { data: existing } = await supabase
    .from("standing_notes")
    .select("id, text, campaign_id")
    .eq("brand_id", brandId)
    .eq("kind", input.kind)
    .eq("status", "active");
  const same = (existing ?? []).find((n) => n.campaign_id === campaignId && n.text.toLowerCase() === text.toLowerCase());
  if (same) return { ok: true, noteId: same.id, scopeLabel, appliesTo: NOTE_APPLIES_TO };

  const feedbackId = await recordNoteFeedback(supabase, brandId, campaignId, source);

  const { data: note, error } = await supabase
    .from("standing_notes")
    .insert({ brand_id: brandId, campaign_id: campaignId, kind: input.kind, text, feedback_id: feedbackId })
    .select("id")
    .single();
  if (error || !note) {
    console.error("[notes] insert failed", error);
    return { ok: false, error: "Saving the note failed on our side." };
  }

  if (input.kind === "avoid" && campaignId === null) {
    await updateKitAvoid(supabase, brandId, (avoid) =>
      avoid.some((a) => a.toLowerCase() === text.toLowerCase()) ? null : [...avoid, text],
    );
  }
  return { ok: true, noteId: note.id, scopeLabel, appliesTo: NOTE_APPLIES_TO };
}

/**
 * Archive a note (spec §2.3, the Notes list). An archived brand-wide `avoid`
 * note also leaves the kit's `voice.avoid`, unless another active brand-wide
 * avoid note has the same term.
 */
export async function archiveStandingNote(supabase: Supabase, brandId: string, noteId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: note, error } = await supabase
    .from("standing_notes")
    .update({ status: "archived" })
    .eq("id", noteId)
    .eq("brand_id", brandId)
    .select("kind, text, campaign_id")
    .maybeSingle();
  if (error || !note) {
    if (error) console.error("[notes] archive failed", error);
    return { ok: false, error: "Archiving the note failed. Try again." };
  }
  if (note.kind === "avoid" && note.campaign_id === null) {
    const { data: others } = await supabase
      .from("standing_notes")
      .select("text")
      .eq("brand_id", brandId)
      .eq("kind", "avoid")
      .eq("status", "active")
      .is("campaign_id", null);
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
  campaignId: string | null;
  campaignName: string | null;
  createdAt: string;
};

/** Every note of the brand, newest first, with its campaign's name. */
export async function listStandingNotes(supabase: Supabase, brandId: string): Promise<NoteRow[]> {
  const { data, error } = await supabase
    .from("standing_notes")
    .select("id, kind, text, status, campaign_id, created_at, campaigns(name)")
    .eq("brand_id", brandId)
    .order("created_at", { ascending: false });
  if (error) console.error("[notes] list failed", error);
  return (data ?? []).map((n) => ({
    id: n.id,
    kind: n.kind,
    text: n.text,
    status: n.status,
    campaignId: n.campaign_id,
    campaignName: n.campaigns?.name ?? null,
    createdAt: n.created_at,
  }));
}

async function loadCampaign(supabase: Supabase, brandId: string, id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const { data } = await supabase.from("campaigns").select("id, name").eq("id", id).eq("brand_id", brandId).maybeSingle();
  return data;
}

/**
 * The user's words, stored as feedback with route `standing_note` (spec
 * §2.2, §3.2): with the note's campaign, else the attached ad's, else the
 * open one; from a session (R10 D2), with the brand and the session's ad.
 */
async function recordNoteFeedback(
  supabase: Supabase,
  brandId: string,
  noteCampaignId: string | null,
  source: NoteSource,
): Promise<string | null> {
  const text = source.userText?.trim();
  if (!text) return null;
  let campaignId = noteCampaignId ?? source.adCampaignId;
  if (!campaignId && source.openCampaignId) campaignId = (await loadCampaign(supabase, brandId, source.openCampaignId))?.id ?? null;
  const adId = source.adId && (!campaignId || source.adCampaignId === campaignId) ? source.adId : null;
  const { data, error } = await supabase
    .from("feedback")
    .insert({ ad_id: adId, campaign_id: campaignId, brand_id: brandId, text: text.slice(0, 2000), route: "standing_note", source: "chat" })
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
