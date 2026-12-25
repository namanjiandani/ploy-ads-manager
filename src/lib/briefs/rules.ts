// Brief rules shared by the brief writer (server) and the brief editor
// (browser): angles, which angles a product may use, and the field checks
// (spec §1.5, §4.3). Pure functions, no server-only imports.
import { LIMITS } from "@/lib/limits";
import type { Database } from "@/lib/supabase/database.types";

export type Angle = Database["public"]["Enums"]["ad_angle"];

/** In the order the editor's Add angle menu lists them [D1.7]. */
export const ANGLES: Angle[] = ["offer", "problem-solution", "social-proof", "lifestyle", "gift", "feature"];

export const ANGLE_LABELS: Record<Angle, string> = {
  offer: "Offer",
  "problem-solution": "Problem → solution",
  "social-proof": "Social proof",
  lifestyle: "Lifestyle",
  gift: "Gift",
  feature: "Feature",
};

/** Under each ad (spec §1.6): the angle in plain words. */
export const ANGLE_PLAIN: Record<Angle, string> = {
  offer: "On offer",
  "problem-solution": "Solves a problem",
  "social-proof": "Proof",
  lifestyle: "In everyday use",
  gift: "As a gift",
  feature: "Shows a feature",
};

/** What decides which angles are allowed: the run's offer and the kit's proof points. */
export type AngleContext = { hasOffer: boolean; hasProofPoints: boolean };

/** `offer` only with an offer, `social-proof` only with proof points (spec §4.3). */
export function allowedAngles(ctx: AngleContext): Angle[] {
  return ANGLES.filter(
    (a) => (a !== "offer" || ctx.hasOffer) && (a !== "social-proof" || ctx.hasProofPoints),
  );
}

export type BriefFields = { headline: string; cta: string; scene: string };
export type BriefField = keyof BriefFields;
export type FieldErrors = Partial<Record<BriefField, string>>;

/**
 * Length limits and avoid terms (spec §1.5, §2.3). Returns a plain reason per
 * field; empty means the brief can be generated.
 */
export function checkBriefFields(b: BriefFields, avoid: string[]): FieldErrors {
  const errors: FieldErrors = {};
  const headline = b.headline.trim();
  const cta = b.cta.trim();
  const scene = b.scene.trim();

  if (!headline) errors.headline = "Write a headline.";
  else if (headline.length > LIMITS.headlineMaxChars) errors.headline = `Over ${LIMITS.headlineMaxChars} characters.`;
  else {
    const hit = findAvoidTerm(headline, avoid);
    if (hit) errors.headline = `Uses "${hit}", which is on your avoid list.`;
  }

  if (!cta) errors.cta = "Write a CTA.";
  else if (cta.length > LIMITS.ctaMaxChars) errors.cta = `Over ${LIMITS.ctaMaxChars} characters.`;
  else if (wordCount(cta) > LIMITS.ctaMaxWords) errors.cta = `Over ${LIMITS.ctaMaxWords} words.`;
  else {
    const hit = findAvoidTerm(cta, avoid);
    if (hit) errors.cta = `Uses "${hit}", which is on your avoid list.`;
  }

  if (!scene) errors.scene = "Describe the scene.";
  else if (scene.length > LIMITS.sceneMaxChars) errors.scene = `Over ${LIMITS.sceneMaxChars} characters.`;

  return errors;
}

export function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * The first avoid term found in `text`, case-insensitive and as a whole word
 * or phrase (spec §2.3), or null. "grip" matches "Grip it" but not "gripping".
 */
export function findAvoidTerm(text: string, avoid: string[]): string | null {
  for (const raw of avoid) {
    const term = raw.trim();
    if (!term) continue;
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{N}])`, "iu");
    if (pattern.test(text)) return term;
  }
  return null;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Moved to lint.ts (no value imports, so `pnpm test` can load it); re-exported for the editor.
export { scenesTooSimilar } from "./lint";
