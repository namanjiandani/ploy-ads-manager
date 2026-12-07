"use server";

// Server actions for saved artifacts (spec §1.8, §4.2, R10 D5): create, edit,
// archive and list. They run as the visitor, so RLS applies.
import { z } from "zod";
import { artifactInputSchema, type Artifact, type ArtifactInput } from "@/lib/artifacts/schema";
import { archiveArtifact, createArtifact, listArtifacts, updateArtifact, type ArtifactResult } from "@/lib/artifacts/store";
import { createClient } from "@/lib/supabase/server";

const id = z.string().uuid();

function parse(input: ArtifactInput) {
  const parsed = artifactInputSchema.safeParse(input);
  return parsed.success ? { ok: true as const, data: parsed.data } : { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the fields." };
}

export async function listBrandArtifacts(brandId: string): Promise<Artifact[]> {
  if (!id.safeParse(brandId).success) return [];
  return listArtifacts(await createClient(), brandId);
}

export async function createBrandArtifact(brandId: string, input: ArtifactInput): Promise<ArtifactResult> {
  if (!id.safeParse(brandId).success) return { ok: false, error: "Brand not found." };
  const p = parse(input);
  if (!p.ok) return p;
  return createArtifact(await createClient(), brandId, p.data);
}

export async function updateBrandArtifact(brandId: string, artifactId: string, input: ArtifactInput): Promise<ArtifactResult> {
  if (!id.safeParse(brandId).success || !id.safeParse(artifactId).success) return { ok: false, error: "Artifact not found." };
  const p = parse(input);
  if (!p.ok) return p;
  return updateArtifact(await createClient(), brandId, artifactId, p.data);
}

export async function archiveBrandArtifact(brandId: string, artifactId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!id.safeParse(brandId).success || !id.safeParse(artifactId).success) return { ok: false, error: "Artifact not found." };
  return archiveArtifact(await createClient(), brandId, artifactId);
}
