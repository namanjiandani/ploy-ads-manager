// Which of a product's photos makes the best Store photo ad (spec §4.4). Pure,
// so it has unit tests: the vision model says what each photo shows, the
// pixels say whether its backdrop is plain, and this puts them in order.

/** What the vision model saw in one photo. */
export type PhotoRead = {
  shows: "product" | "product_with_person_or_animal" | "place" | "close_up" | "graphic";
  addedText: boolean;
  wholeProduct: boolean;
  /** `other_version`: another colour or size, where the title doesn't say which. */
  matches: "yes" | "other_version" | "no";
  looseExtras: boolean;
};

export type PhotoCandidate = {
  url: string;
  plain: boolean;
  /** Already on another Store photo ad of this product. */
  used: boolean;
  /** Null when the model didn't answer for it. */
  read: PhotoRead | null;
};

export function photoScore(c: PhotoCandidate): number {
  // Without a plain backdrop the photo is cropped, and the headline may land on something busy.
  let score = (c.plain ? 45 : 0) - (c.used ? 25 : 0);
  const r = c.read;
  if (!r) return score;
  if (r.addedText || r.shows === "graphic") score -= 100;
  if (r.matches === "no") score -= 80;
  if (r.matches === "other_version") score -= 25;
  if (!r.wholeProduct || r.shows === "close_up") score -= 40;
  if (r.looseExtras) score -= 20;
  if (r.shows === "product_with_person_or_animal") score += 10;
  return score;
}

/** Best first. The store's own order breaks a tie. */
export function rankPhotos(list: PhotoCandidate[]): PhotoCandidate[] {
  return list.map((c, i) => ({ c, i, s: photoScore(c) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.c);
}

/**
 * The photos worth looking at, at most `max`: the main one, then the ones after
 * it (stores keep a colour's photos together), then the ones before.
 */
export function photosToConsider(images: unknown, main: string | null, max: number): string[] {
  const urls = Array.isArray(images) ? [...new Set((images as { url?: unknown }[]).map((i) => i?.url).filter((u): u is string => typeof u === "string"))] : [];
  const at = Math.max(0, main ? urls.indexOf(main) : 0);
  return [...urls.slice(at), ...urls.slice(0, at)].slice(0, max);
}
