// Product labels shared by research's ranking (server) and the picker's
// badges and filter chips (browser), so both agree on what "bestseller" and
// "new" mean (spec §1.4b, §4.3).

const BESTSELLER = /best.?sell|top.?sell|popular|fan.?fav/i;
const NEW = /^new\b|new.?arrival|new.?release|just.?dropped/i;
const NEW_FOR_MS = 30 * 24 * 60 * 60 * 1000;

export function isBestseller(p: { tags: string[] }): boolean {
  return p.tags.some((t) => BESTSELLER.test(t));
}

/** Tagged new, or published in the last 30 days (when `now` is given). */
export function isNewProduct(p: { tags: string[]; published_at?: string | null }, now?: number): boolean {
  if (p.tags.some((t) => NEW.test(t))) return true;
  return now !== undefined && !!p.published_at && now - Date.parse(p.published_at) < NEW_FOR_MS;
}
