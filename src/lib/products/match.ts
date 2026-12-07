// Product names said in chat, matched to the catalog (R9 D10, spec §4.2).
// The agent passes what the user typed ("the silky scarf", "merino band");
// the screen preselects what matched and puts what didn't in the search, so
// the user always confirms the result.

const SMALL = new Set(["the", "a", "an", "my", "our", "for", "and", "of", "with", "new", "please"]);

function words(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !SMALL.has(w));
}

/** "scarves" finds "scarf", "bands" finds "band": a crude singular. */
function stem(w: string): string {
  if (w.endsWith("ves")) return `${w.slice(0, -3)}f`;
  if (w.endsWith("ies")) return `${w.slice(0, -3)}y`;
  if (w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

/** "band" finds "headband" and "merino" finds "merinos": part of a word counts from 4 letters. */
function hasWord(title: Set<string>, w: string): boolean {
  if (title.has(w)) return true;
  if (w.length < 4) return false;
  for (const t of title) if (t.startsWith(w) || t.endsWith(w)) return true;
  return false;
}

/**
 * Each name goes to the product whose title holds the most of its words
 * (all of them, or all but one for names of 3+ words), shortest title on a
 * tie, so "silky scarf" picks "Silky Scarf" over "Silky Scarf Gift Set".
 * A product is matched once. Names with no such product come back unmatched.
 */
export function matchProductNames(
  names: string[],
  products: { id: string; title: string }[],
): { ids: string[]; unmatched: string[] } {
  const indexed = products.map((p) => ({ id: p.id, title: p.title, words: new Set(words(p.title).map(stem)) }));
  const ids: string[] = [];
  const unmatched: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    const want = [...new Set(words(name).map(stem))];
    if (!want.length) {
      unmatched.push(name);
      continue;
    }
    const exact = indexed.find((p) => p.title.trim().toLowerCase() === name.toLowerCase() && !ids.includes(p.id));
    if (exact) {
      ids.push(exact.id);
      continue;
    }
    const needed = want.length >= 3 ? want.length - 1 : want.length;
    let best: { id: string; hits: number; len: number } | null = null;
    for (const p of indexed) {
      if (ids.includes(p.id)) continue;
      const hits = want.filter((w) => hasWord(p.words, w)).length;
      if (hits < needed) continue;
      if (!best || hits > best.hits || (hits === best.hits && p.title.length < best.len)) {
        best = { id: p.id, hits, len: p.title.length };
      }
    }
    if (best) ids.push(best.id);
    else unmatched.push(name);
  }
  return { ids, unmatched };
}
