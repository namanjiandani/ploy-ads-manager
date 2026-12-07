// Saved artifacts (spec §1.8, §3.2, R10 D5): a reusable, product-agnostic
// Create ad setup. This schema is shared by the Brand kit form, the composer
// and the agent's `saveArtifact` tool. No server-only imports.
import { z } from "zod";
import { ANGLES, ANGLE_LABELS, type Angle } from "@/lib/briefs/rules";
import { LIMITS } from "@/lib/limits";
import { GOAL_PRESET_INFO, GOAL_PRESETS, type GoalPreset } from "@/lib/setup/goal-presets";

export const ARTIFACT_NAME_MAX = 60;
export const ARTIFACT_RULES_MAX = 10;
export const ARTIFACT_RULE_MAX_CHARS = 200;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => s || null);

/** The offer: `ends_at` is a date (YYYY-MM-DD) or empty. */
export const offerSchema = z
  .object({
    text: z.string().trim().max(300),
    code: z.string().trim().max(60).optional().default(""),
    ends_at: z
      .string()
      .trim()
      .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a date")
      .optional()
      .default(""),
  })
  .transform((o) =>
    o.text ? { text: o.text, ...(o.code ? { code: o.code } : {}), ...(o.ends_at ? { ends_at: o.ends_at } : {}) } : null,
  );
export type Offer = { text: string; code?: string; ends_at?: string };

/** The settings a run (`ad_runs`) and an artifact share (spec §3.2). */
export const runSettingsSchema = z.object({
  goalPreset: z.enum(GOAL_PRESETS).nullable().default(null),
  goal: text(300).nullable().default(null),
  offer: offerSchema.nullable().default(null),
  ideasCount: z.number().int().min(LIMITS.briefsPerProduct.min).max(LIMITS.briefsPerProduct.max).default(LIMITS.briefsPerProduct.default),
  preferredAngles: z
    .array(z.enum(ANGLES as [Angle, ...Angle[]]))
    .max(ANGLES.length)
    .default([])
    .transform((a) => [...new Set(a)]),
  rules: z
    .array(z.string().trim().max(ARTIFACT_RULE_MAX_CHARS))
    .max(ARTIFACT_RULES_MAX)
    .default([])
    .transform((r) => r.filter(Boolean)),
});
export type RunSettings = z.output<typeof runSettingsSchema>;

export const artifactInputSchema = runSettingsSchema.extend({
  name: z.string().trim().min(1, "Give it a name").max(ARTIFACT_NAME_MAX),
});
export type ArtifactInput = z.input<typeof artifactInputSchema>;
export type ArtifactSettings = z.output<typeof artifactInputSchema>;

/** One active artifact, as the Brand kit list and the composer chips show it. */
export type Artifact = ArtifactSettings & {
  id: string;
  /** Distinct products of the runs that used it. */
  usedOn: number;
};

/** The defaults a composer starts from; anything else is worth saving. */
export const DEFAULT_SETTINGS: RunSettings = {
  goalPreset: null,
  goal: null,
  offer: null,
  ideasCount: LIMITS.briefsPerProduct.default,
  preferredAngles: [],
  rules: [],
};

export function differsFromDefaults(s: RunSettings): boolean {
  return (
    s.goalPreset !== null ||
    !!s.goal ||
    !!s.offer?.text ||
    s.ideasCount !== DEFAULT_SETTINGS.ideasCount ||
    s.preferredAngles.length > 0 ||
    s.rules.length > 0
  );
}

/** "Dec 24" from "2026-12-24". */
export function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** The summary pills (spec §1.8): preset, offer, variations, angles, rules. */
export function artifactPills(a: RunSettings): string[] {
  const pills: string[] = [];
  if (a.goalPreset) pills.push(GOAL_PRESET_INFO[a.goalPreset as GoalPreset].label);
  if (a.offer?.text) {
    const tail = [a.offer.code, a.offer.ends_at && `ends ${shortDate(a.offer.ends_at)}`].filter(Boolean).join(" · ");
    pills.push(tail ? `${a.offer.text} · ${tail}` : a.offer.text);
  }
  pills.push(`${a.ideasCount} variation${a.ideasCount === 1 ? "" : "s"}`);
  if (a.preferredAngles.length) pills.push(a.preferredAngles.map((x) => ANGLE_LABELS[x]).join(", "));
  if (a.rules.length) pills.push(`${a.rules.length} rule${a.rules.length === 1 ? "" : "s"}`);
  return pills;
}

export function usedOnLabel(n: number): string {
  return n === 0 ? "Not used yet" : `Used on ${n} product${n === 1 ? "" : "s"}`;
}
