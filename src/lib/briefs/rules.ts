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

/** What decides which angles are allowed: the campaign's offer and the kit's proof points. */
export type AngleContext = { hasOffer: boolean; hasProofPoints: boolean };

/** `offer` only with a campaign offer, `social-proof` only with proof points (spec §4.3). */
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

/** Totals bar (spec §1.5): about 30 s whatever the count, since ads render in parallel [D1.6, S2]. */
export const TYPICAL_AD_SECONDS = 30;

const SCENE_STOPWORDS = new Set(
  "the a an and or of in on at with to for from by its it is are as this that their they them into onto over under near while".split(" "),
);
/**
 * Share of the shorter scene's words that the other one also has (overlap
 * coefficient). Jaccard missed paraphrases, since long scenes dilute it: on
 * Fiadh's headband briefs a reworded copy scored 0.40 Jaccard but 0.86 here,
 * while two really different scenes scored 0.49. Both under 5 words: no call.
 */
const SCENE_OVERLAP = 0.65;
const SCENE_MIN_WORDS = 5;

export function scenesTooSimilar(a: string, b: string): boolean {
  const words = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((w) => w.length > 2 && !SCENE_STOPWORDS.has(w)),
    );
  const wa = words(a);
  const wb = words(b);
  if (Math.min(wa.size, wb.size) < SCENE_MIN_WORDS) return false;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared / Math.min(wa.size, wb.size) >= SCENE_OVERLAP;
}
