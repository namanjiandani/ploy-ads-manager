// Saved artifacts in the database (spec §1.8, §3.2, R10 D5). Runs as the
// visitor, so RLS applies. Runs snapshot an artifact's settings, so editing
// or archiving one never changes past runs, briefs or ads.
import "server-only";
import type { Json } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";
import type { Angle } from "@/lib/briefs/rules";
import type { GoalPreset } from "@/lib/setup/goal-presets";
import type { Artifact, ArtifactSettings, Offer } from "./schema";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type ArtifactResult = { ok: true; artifact: Artifact } | { ok: false; error: string };

const COLUMNS = "id, name, goal_preset, goal, offer, ideas_count, preferred_angles, rules";

type Row = {
  id: string;
  name: string;
  goal_preset: string | null;
  goal: string | null;
  offer: Json | null;
  ideas_count: number;
  preferred_angles: Angle[];
  rules: string[];
};

function toArtifact(r: Row, usedOn = 0): Artifact {
  const offer = r.offer as Offer | null;
  return {
    id: r.id,
    name: r.name,
    goalPreset: (r.goal_preset as GoalPreset | null) ?? null,
    goal: r.goal,
    offer: offer?.text ? offer : null,
    ideasCount: r.ideas_count,
    preferredAngles: r.preferred_angles ?? [],
    rules: r.rules ?? [],
    usedOn,
  };
}

function toRow(s: ArtifactSettings) {
  return {
    name: s.name,
    goal_preset: s.goalPreset,
    goal: s.goal,
    offer: (s.offer ?? null) as Json,
    ideas_count: s.ideasCount,
    preferred_angles: s.preferredAngles,
    rules: s.rules,
  };
}

/** Active artifacts, newest first, with "Used on N products". */
export async function listArtifacts(supabase: Supabase, brandId: string): Promise<Artifact[]> {
  const [{ data, error }, { data: runs }] = await Promise.all([
    supabase.from("ad_artifacts").select(COLUMNS).eq("brand_id", brandId).is("archived_at", null).order("created_at", { ascending: false }),
    supabase.from("ad_runs").select("artifact_id, product_id").eq("brand_id", brandId).not("artifact_id", "is", null).range(0, 9999),
  ]);
  if (error) throw new Error(`listArtifacts: ${error.message}`);
  const used = new Map<string, Set<string>>();
  for (const r of runs ?? []) {
    if (!r.artifact_id) continue;
    if (!used.has(r.artifact_id)) used.set(r.artifact_id, new Set());
    used.get(r.artifact_id)!.add(r.product_id);
  }
  return (data ?? []).map((r) => toArtifact(r as Row, used.get(r.id)?.size ?? 0));
}

/** One artifact, active or archived (a run's label and the zip still name archived ones). */
export async function getArtifact(supabase: Supabase, brandId: string, id: string): Promise<Artifact | null> {
  const { data } = await supabase.from("ad_artifacts").select(COLUMNS).eq("brand_id", brandId).eq("id", id).maybeSingle();
  return data ? toArtifact(data as Row) : null;
}

const duplicate = (name: string) => `There's already a saved artifact called "${name}". Pick another name.`;

export async function createArtifact(supabase: Supabase, brandId: string, s: ArtifactSettings): Promise<ArtifactResult> {
  const { data, error } = await supabase
    .from("ad_artifacts")
    .insert({ brand_id: brandId, ...toRow(s) })
    .select(COLUMNS)
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: duplicate(s.name) };
    console.error("[artifacts] create failed", error);
    return { ok: false, error: "We couldn't save the artifact. Try again." };
  }
  return { ok: true, artifact: toArtifact(data as Row) };
}

export async function updateArtifact(supabase: Supabase, brandId: string, id: string, s: ArtifactSettings): Promise<ArtifactResult> {
  const { data, error } = await supabase
    .from("ad_artifacts")
    .update(toRow(s))
    .eq("brand_id", brandId)
    .eq("id", id)
    .is("archived_at", null)
    .select(COLUMNS)
    .maybeSingle();
  if (error) {
    if (error.code === "23505") return { ok: false, error: duplicate(s.name) };
    console.error("[artifacts] update failed", error);
    return { ok: false, error: "We couldn't save the artifact. Try again." };
  }
  if (!data) return { ok: false, error: "That artifact was archived or doesn't exist." };
  return { ok: true, artifact: toArtifact(data as Row) };
}

export async function archiveArtifact(supabase: Supabase, brandId: string, id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("ad_artifacts")
    .update({ archived_at: new Date().toISOString() })
    .eq("brand_id", brandId)
    .eq("id", id)
    .is("archived_at", null);
  if (error) {
    console.error("[artifacts] archive failed", error);
    return { ok: false, error: "We couldn't archive it. Try again." };
  }
  return { ok: true };
}
