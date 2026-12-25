// Reading the owner's idea in code (spec §4.3 "The campaign brief"): which of
// the store's products the model may pick from, and whether an offer it read
// in the idea was really there. Pure, so it has unit tests.
import { LIMITS } from "../limits.ts";
import { isBestseller, isNewProduct } from "../products/labels.ts";
import { unpickableReason } from "../products/suitability.ts";
import type { CampaignOffer } from "./types.ts";

export type IdeaProduct = {
  id: string;
  title: string;
  product_type: string | null;
  tags: string[];
  available: boolean | null;
  images: unknown;
  compare_at_price: number | null;
  published_at: string | null;
};

/** Rows a store keeps for itself: only offered when the idea names them. */
const NOT_FOR_ADS = /^internal$|replacement|spare part|sample|packaging|package.?protection|shipping|warranty/i;

const STOPWORDS = new Set("the and for our new you your who with that this from are our all can not but was has have had its his her their them they campaign campaigns ads ad make promote push launch sale off code".split(" "));

/** Lower-case words, without plurals, so "grinders" finds "Grinder". */
export function ideaWords(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words.filter((w) => w.length > 2 && !STOPWORDS.has(w)).map((w) => (w.length > 3 ? w.replace(/(?<=[^s])s$/, "") : w)))];
}

export type Found<P> = {
  /** What the model may pick from, best match first. */
  products: P[];
  /** Products the idea seems to name that can't be used, with the reason. */
  unusable: { title: string; reason: string }[];
};

/**
 * Every product with a photo and stock counts, not only the first few: the
 * ones the idea names come first, then bestsellers and new ones, sale items
 * and the newest. A rare word weighs more, so "Gardenia case" finds Gardenia
 * in a store where everything is a case.
 */
export function findProducts<P extends IdeaProduct>(idea: string, all: P[], max: number): Found<P> {
  const words = ideaWords(idea);
  const known = all.map((p) => {
    const title = new Set(ideaWords(p.title));
    return { p, title, rest: new Set(ideaWords(`${p.product_type ?? ""} ${p.tags.join(" ")}`)), why: unpickableReason({ ...p, available: !!p.available }) };
  });
  const weight = new Map(
    words.map((w) => {
      const n = known.filter((k) => k.title.has(w) || k.rest.has(w)).length;
      return [w, Math.log((known.length + 1) / (n + 1)) + 0.1];
    }),
  );
  const match = (k: (typeof known)[number]) => words.reduce((sum, w) => sum + (k.title.has(w) ? 3 : k.rest.has(w) ? 1 : 0) * weight.get(w)!, 0);
  const rank = (p: P) => (isBestseller(p) || isNewProduct(p) ? 2 : 0) + (p.compare_at_price !== null ? 1 : 0);
  const date = (p: P) => (p.published_at ? Date.parse(p.published_at) : 0);

  const scored = known.map((k) => ({ ...k, score: match(k) }));
  const products = scored
    .filter((k) => !k.why && (k.score > 0 || !NOT_FOR_ADS.test(k.p.product_type ?? "")))
    .sort((a, b) => b.score - a.score || rank(b.p) - rank(a.p) || date(b.p) - date(a.p))
    .slice(0, max)
    .map((k) => k.p);
  const unusable = scored
    .filter((k) => k.why && k.why !== "hidden" && words.some((w) => k.title.has(w)))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((k) => ({ title: k.p.title, reason: k.why as string }));
  return { products, unusable };
}

/** "Gardenia | $35.99 (was $39.99) | cases | last call": short, since there can be 150 of them. */
export function productLine(p: IdeaProduct, price: string | null): string {
  // Tags like "allbirds::hue => red" are the store's own bookkeeping.
  const tags = p.tags.filter((t) => t.length <= 30 && !/::|=>|_/.test(t)).slice(0, 4).join(", ");
  return [p.title, price ?? "no price", p.product_type, tags].filter(Boolean).join(" | ");
}

const numbers = (s: string): string[] => s.match(/\d+(?:[.,]\d+)?/g) ?? [];

/**
 * The offer the model read in the owner's words, or null. Every number must
 * be the owner's own, and a code must be there letter for letter, so an
 * offer is never made up. The user still checks it in the brief.
 */
export function typedOffer(raw: { text: string; code: string | null; ends_at: string | null } | null, idea: string, today: string): CampaignOffer | null {
  const text = raw?.text.trim();
  if (!raw || !text || text.length > LIMITS.offerMaxChars) return null;
  const said = numbers(idea);
  if (!numbers(text).every((n) => said.includes(n))) return null;
  // Without a number to check, most of its words must be theirs, "free" above all.
  const theirs = ideaWords(idea);
  const words = ideaWords(text);
  if (words.includes("free") && !theirs.includes("free")) return null;
  if (!numbers(text).length && words.filter((w) => theirs.includes(w)).length * 2 < words.length) return null;
  const code = raw.code?.trim();
  const ends = raw.ends_at?.trim();
  return {
    text,
    ...(code && code.length <= LIMITS.offerCodeMaxChars && idea.toLowerCase().includes(code.toLowerCase()) ? { code } : {}),
    ...(ends && /^\d{4}-\d{2}-\d{2}$/.test(ends) && !Number.isNaN(Date.parse(ends)) && ends >= today ? { ends_at: ends } : {}),
  };
}
