// Brief copy lint and rewrite checks (#226). No value imports, so the
// browser, the server and `pnpm test` (plain node) can all load it.
// `findProblems` (draft.ts) turns these into sentences for the one repair.
import type { Angle } from "./rules";

// ---------------------------------------------------------------- copy lint

/** Stock ad hype that says nothing about the product. Short and unambiguous on purpose. */
export const HYPE_WORDS = [
  "revolutionary",
  "game-changer",
  "game changer",
  "game-changing",
  "best ever",
  "life-changing",
  "life changing",
  "groundbreaking",
  "next-level",
  "next level",
  "must-have",
  "must have",
  "world-class",
  "cutting-edge",
  "mind-blowing",
  "unparalleled",
  "unmatched",
  "like never before",
  "elevate your",
  "unleash",
];

/**
 * AI copy clichés (briefs@3): the owner's blind labels picked plain, concrete
 * lines over these. Patterns, not words, so "Meet the maker" still passes.
 */
export const CLICHES: { re: RegExp; name: string }[] = [
  { re: /[\p{L}\p{N}]+,\s+meet\s/iu, name: "X, meet Y" },
  { re: /\bsay hello to\b/i, name: "say hello to" },
  { re: /\bsweet deal\b/i, name: "a sweet deal" },
  { re: /\bin shades of\b/i, name: "in shades of" },
];

const PRICE = /[$€£¥₹]\s?\d|\d\s?(?:usd|eur|gbp|dollars?|bucks)\b/i;
const DISCOUNT = /\d+\s?%\s*(?:off|discount|savings?)\b|\bsave\s+(?:up\s+to\s+)?\d+\s?%|\b(?:half|\d+\s?%)\s+off\b|\bbogo\b/i;
const CODE = /\b(?:promo\s*code|coupon|discount\s+code|use\s+code|code\s+[A-Z0-9]{3,})\b/i;

function norm(s: string) {
  return s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
}

/** The code in an offer line ("20% off, code MERRY20, ends …"), if any. */
export function offerCode(offer: string | null | undefined): string | null {
  return offer?.match(/\bcode ([A-Z0-9-]{3,})/i)?.[1] ?? null;
}

export type LintContext = {
  /** The kit's "Lines from the brand's site": voice reference, not copy. */
  sampleLines: string[];
  /** The run's offer line, for its code. */
  offer: string | null;
};

/** What's wrong with one brief's headline and CTA as copy, as short reasons. */
export function copyLint(b: { headline: string; cta: string }, ctx: LintContext): { field: "headline" | "cta"; reason: string }[] {
  const out: { field: "headline" | "cta"; reason: string }[] = [];
  const code = offerCode(ctx.offer)?.toLowerCase();
  const lines = ctx.sampleLines.map(norm).filter((l) => l.split(" ").length >= 3);
  for (const field of ["headline", "cta"] as const) {
    const text = b[field];
    if (PRICE.test(text)) out.push({ field, reason: "has a price or currency amount; the price line is drawn separately" });
    else if (DISCOUNT.test(text)) out.push({ field, reason: "has a discount; the offer is drawn separately" });
    if (CODE.test(text) || (code && text.toLowerCase().includes(code))) out.push({ field, reason: "has a promo code; leave codes out of the copy" });
    const hype = HYPE_WORDS.find((h) => new RegExp(`(?<![\\p{L}])${h}(?![\\p{L}])`, "iu").test(text));
    if (hype) out.push({ field, reason: `uses the stock phrase "${hype}"; say something specific to the product` });
    const cliche = CLICHES.find((c) => c.re.test(text));
    if (cliche) out.push({ field, reason: `uses the AI copy cliché "${cliche.name}"; say plainly what the shopper gets` });
    const n = norm(text);
    if (n && lines.some((l) => n === l || n.includes(l))) out.push({ field, reason: "copies a line from the brand's site word for word; write a new line in that voice" });
  }
  if (b.cta.trim() && !/[\p{L}\p{N}]/u.test(b.cta)) out.push({ field: "cta", reason: "has no words; write a short call to action" });
  return out;
}

// ---------------------------------------------------------------- scenes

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

// ---------------------------------------------------------------- rewrites

/**
 * - revise: the run chat's `reviseBriefs`, with the user's instruction.
 * - regenerate: the ad chat's `regenerateAd`, a new picture from feedback.
 * - fresh: the brief editor's Rewrite button, no words from the user.
 * - photo: the brief's photo changed (brief card or ad drawer, #267); only
 *   the scene is rewritten to fit the new photo, the rest stays as it is.
 */
export type RewriteMode = "revise" | "regenerate" | "fresh" | "photo";

export type Sibling = { angle: Angle; scene: string };

export type CurrentBrief = { angle: Angle; headline: string; cta: string; show_price: boolean; scene: string };

/**
 * Whether a revise instruction asks for a different message (so the angle
 * may change). Plain words for the angles and "lead with"-style asks; when
 * it says nothing like that, `reviseBriefs` locks the angle.
 */
export function asksForNewAngle(instruction: string): boolean {
  return /\b(angle|lead(?:s|ing)? with|open(?:s|ing)? with|focus(?:es|ing)? on|about the|make it (?:a|an|about)|pitch|position|gift|present|offer|sale|discount|deal|promo|review|social[- ]proof|testimonial|rating|stars|problem|pain|lifestyle|feature|benefit|ingredient|material|message)\b/i.test(
    instruction,
  );
}

/**
 * The angles a rewrite may use (the schema's enum):
 * - locked (fresh, or a revise that doesn't ask for a new message): the current one;
 * - otherwise the current one plus every allowed angle no sibling has.
 */
export function rewriteAngleChoices(allowed: Angle[], current: Angle, siblings: Sibling[], lock: boolean): Angle[] {
  if (lock) return [current];
  const taken = new Set(siblings.map((s) => s.angle));
  return [current, ...allowed.filter((a) => a !== current && !taken.has(a))];
}

/** The rewrite's checks against its siblings and current brief, as sentences for the repair. */
export function siblingProblems(
  draft: { angle: Angle; headline: string; scene: string },
  current: { angle: Angle; headline: string },
  siblings: Sibling[],
  mode: RewriteMode,
): string[] {
  const problems: string[] = [];
  for (const s of siblings) {
    if (scenesTooSimilar(draft.scene, s.scene)) {
      problems.push(`The scene is nearly the same as the ${s.angle} brief's scene; use a clearly different shot, setting and light.`);
    }
  }
  if (draft.angle !== current.angle && siblings.some((s) => s.angle === draft.angle)) {
    problems.push(`Another brief of this product already uses the ${draft.angle} angle; keep ${current.angle} or pick an angle none of them uses.`);
  }
  if (mode === "fresh" && draft.headline.trim().toLowerCase() === current.headline.trim().toLowerCase()) {
    problems.push("The headline is the current one; write a new one for the same angle.");
  }
  return problems;
}

/**
 * The angles a rewrite may use:
 * - fresh: the current one (the product's other briefs hold the other angles);
 * - photo: the current one (only the scene changes);
 * - revise: the current one, unless the instruction asks for a different
 *   message; then also every allowed angle no sibling has;
 * - regenerate: the current one or any allowed angle ("lead with the sale"
 *   can move a lifestyle ad to offer). A regenerated ad's siblings are
 *   already drawn, so a shared angle is the user's call.
 */
export function rewriteAngles(i: { allowed: Angle[]; current: { angle: Angle }; mode: RewriteMode; feedback: string; siblings?: Sibling[] }): Angle[] {
  const current = i.current.angle;
  if (i.mode === "fresh" || i.mode === "photo") return [current];
  if (i.mode === "revise") return rewriteAngleChoices(i.allowed, current, i.siblings ?? [], !asksForNewAngle(i.feedback));
  return i.allowed.includes(current) ? i.allowed : [current, ...i.allowed];
}

const MODE_TASK: Record<RewriteMode, string> = {
  revise:
    "Revise this one brief to do what the instruction asks, and nothing else. Change only the fields the instruction is about and copy every other field word for word. An instruction about the words or the message keeps the scene; change a scene detail only where it would contradict the new copy. Keep the angle unless the instruction asks for a different message; then use an angle none of the product's other briefs uses. New copy follows the headline rules above: half a second to read, concrete, no clichés.",
  regenerate:
    "The ad was drawn from this brief and the marketer wants a new picture. Rewrite the scene to fix what the feedback is about. Keep the setting, palette and light where the feedback doesn't touch them and they still fit; change them only if the feedback asks for a new look or a different picture. Keep the headline, CTA and angle word for word unless the feedback is about the words or asks for a different message.",
  fresh:
    "Write a new execution of this brief's angle: a new headline, CTA and scene that sell the same angle another way. Don't reuse the current headline; the new one follows the headline rules above. Make the scene clearly unlike the current one and the other briefs' scenes.",
  photo:
    "The marketer picked a different product photo for this brief, and the ad will be drawn from it. Rewrite only the scene so it fits that photo: the same people (or none, if it shows none), the same variant and colour of the product. Keep the current scene's setting, light and story wherever they still fit the photo. Copy the angle, headline, CTA and show price word for word.",
};

export function rewriteTask(c: CurrentBrief, mode: RewriteMode, feedback: string, siblings: Sibling[] = []): string {
  return [
    "CURRENT BRIEF",
    `Angle: ${c.angle}`,
    `Headline: ${c.headline}`,
    `CTA: ${c.cta}`,
    `Show price: ${c.show_price}`,
    `Scene: ${c.scene}`,
    "",
    ...(mode === "fresh" || mode === "photo" ? [] : [mode === "revise" ? "INSTRUCTION FROM THE MARKETER" : "FEEDBACK FROM THE MARKETER ON THE DRAWN AD", `"${feedback}"`, ""]),
    ...(siblings.length
      ? ["THE PRODUCT'S OTHER BRIEFS (don't repeat their angle or scene)", ...siblings.map((s) => `- ${s.angle}: ${s.scene}`), ""]
      : []),
    MODE_TASK[mode],
  ].join("\n");
}
