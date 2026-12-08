// The S3 quote check (spec §4.3 step 4): every proof point and voice sample
// line must quote its source, and code drops any whose quote isn't in the
// source text. Pure functions (unit tests in quotes.test.ts).

/**
 * Lowercase, drop ®/™/©, straighten curly quotes and dashes, strip markdown
 * emphasis and links, collapse whitespace. S3 normalized the same way and
 * matched 100% of real quotes.
 */
export function normalizeForQuote(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[®™©]/g, "")
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”‟″]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // [text](url) -> text
    .replace(/[*_`#>]+/g, " ")
    .replace(/\\/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Ignore trailing punctuation the model may add or drop. */
function trimEdges(s: string): string {
  return s.replace(/^[\s"'.,!?;:-]+|[\s"'.,!?;:-]+$/g, "");
}

/** Shorter quotes match too much by chance ("Shop now", "Have Mercy"). */
export const MIN_QUOTE_CHARS = 16;
export const MIN_QUOTE_WORDS = 3;

const WORD_CHAR = /[\p{L}\p{N}]/u;

/**
 * Is `quote` in `source` once both are normalized? It must be at least 16
 * characters or 3 words, and match whole words: a quote that starts or
 * ends inside a word ("ree shipping", "100% cotto") doesn't count (#223).
 */
export function quoteIsIn(quote: string, normalizedSource: string): boolean {
  const q = trimEdges(normalizeForQuote(quote));
  if (q.length < MIN_QUOTE_CHARS && q.split(" ").length < MIN_QUOTE_WORDS) return false;
  for (let i = normalizedSource.indexOf(q); i >= 0; i = normalizedSource.indexOf(q, i + 1)) {
    // An edge only needs a boundary when the quote's own edge is a letter or
    // digit: "4.7 (1320 reviews)" may sit right before "average".
    const before = normalizedSource[i - 1];
    const after = normalizedSource[i + q.length];
    const startOk = !WORD_CHAR.test(q[0]) || !before || !WORD_CHAR.test(before);
    const endOk = !WORD_CHAR.test(q[q.length - 1]) || !after || !WORD_CHAR.test(after);
    if (startOk && endOk) return true;
  }
  return false;
}
