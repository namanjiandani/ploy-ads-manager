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
  /** The campaign's offer line, for its code. */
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

/** Headlines of one set that say the same thing, or lead with the same number ("70,000+ reviews" twice). */
export function repeatedHooks(ads: { headline: string }[]): string[] {
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const { headline } of ads) {
    const keys = [norm(headline), ...(headline.match(/\d[\d,.]*/g) ?? []).map((n) => `#${n.replace(/[,.]/g, "")}`)];
    for (const key of new Set(keys)) {
      const other = seen.get(key);
      if (other) problems.push(`"${headline}" repeats ${key[0] === "#" ? "the number in" : ""} "${other}"; lead with a different fact or idea.`);
      else seen.set(key, headline);
    }
  }
  return problems;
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
 * Only the scene is ever rewritten; the angle and the words stay (spec §4.3):
 * - regenerate: a new picture from the user's feedback.
 * - photo: another product photo (#267); the scene is refit to it.
 */
export type RewriteMode = "regenerate" | "photo";

export type Sibling = { angle: Angle; scene: string };

export type CurrentBrief = { angle: Angle; headline: string; cta: string; show_price: boolean; scene: string };

/** The new scene must differ from the campaign's other ads. */
export function siblingProblems(draft: { scene: string }, siblings: Sibling[]): string[] {
  return siblings
    .filter((s) => scenesTooSimilar(draft.scene, s.scene))
    .map((s) => `The scene is nearly the same as the ${s.angle} ad's scene; use a clearly different shot, setting and light.`);
}

const MODE_TASK: Record<RewriteMode, string> = {
  regenerate:
    "The ad's picture was made from this brief and the marketer wants a new one. Rewrite only the scene to do what the feedback asks. Keep the setting, palette and light where the feedback doesn't touch them and they still fit; change them if the feedback asks for a new look or a different picture. Copy the angle, headline, CTA and show price word for word.",
  photo:
    "The marketer picked a different product photo for this brief, and the picture will be made from it. Rewrite only the scene so it fits that photo: the same people (or none, if it shows none), the same variant and colour of the product. Keep the current scene's setting, light and story wherever they still fit the photo. Copy the angle, headline, CTA and show price word for word.",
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
    ...(mode === "photo" ? [] : ["FEEDBACK FROM THE MARKETER ON THE PICTURE", `"${feedback}"`, ""]),
    ...(siblings.length ? ["THE CAMPAIGN'S OTHER ADS (don't repeat their scenes)", ...siblings.map((s) => `- ${s.angle}: ${s.scene}`), ""] : []),
    MODE_TASK[mode],
  ].join("\n");
}
