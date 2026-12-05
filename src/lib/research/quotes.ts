// The S3 quote check (spec §4.3 step 4): every proof point and voice sample
// line must quote its source, and code drops any whose quote isn't in the
// source text. Pure functions.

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

/**
 * Is `quote` in `source` once both are normalized? Quotes shorter than 8
 * characters don't count: they match almost anything.
 */
export function quoteIsIn(quote: string, normalizedSource: string): boolean {
  const q = trimEdges(normalizeForQuote(quote));
  return q.length >= 8 && normalizedSource.includes(q);
}
