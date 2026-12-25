// How a campaign's ads are shared out (spec §2.4, R11 D9): one product per
// ad, spread evenly in the order picked, and a different selling angle per
// ad until the allowed ones run out. Pure, so it has unit tests.
import type { Angle } from "../briefs/rules";

export type AdPlan = {
  /** Index into the campaign's products. */
  product: number;
  count: number;
  /** What this product's call may use; no other call of this set has them. */
  angles: Angle[];
  /** Must be used (the offer, when there is one). */
  required: Angle[];
};

export function planAds(i: { products: number; count: number; allowed: Angle[]; used: Angle[] }): AdPlan[] {
  if (i.products < 1 || i.count < 1 || !i.allowed.length) return [];
  const plans: AdPlan[] = [];
  let left = i.count;
  let fresh = i.allowed.filter((a) => !i.used.includes(a));
  // One product can hold at most one ad per angle, so more ads than angles take another round.
  while (left > 0) {
    if (fresh.length < Math.min(left, i.products)) fresh = [...fresh, ...i.allowed.filter((a) => !fresh.includes(a))];
    const round = Math.min(left, fresh.length);
    const share = Array.from({ length: i.products }, (_, p) => Math.floor(round / i.products) + (p < round % i.products ? 1 : 0));
    const made = share.flatMap((count, product) => (count ? [{ product, count, angles: [] as Angle[], required: [] as Angle[] }] : []));
    // Deal the angles out: everyone gets their count, then the spares, so the model has a choice.
    const deck = [...fresh];
    for (const p of made) p.angles.push(...deck.splice(0, p.count));
    deck.forEach((a, k) => made[k % made.length].angles.push(a));
    for (const p of made) if (p.angles.includes("offer")) p.required.push("offer");
    plans.push(...made);
    left -= round;
    fresh = [...i.allowed];
  }
  return plans;
}

/** Images left today, dealt one at a time: every campaign gets a first ad before any gets a second (spec §5.5). */
export function shareImages(left: number, campaigns: number, each: number): number[] {
  const out = Array<number>(campaigns).fill(0);
  for (let n = 0; n < each; n++) for (let c = 0; c < campaigns && left > 0; c++, left--) out[c]++;
  return out;
}
