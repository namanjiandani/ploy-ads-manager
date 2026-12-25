// `editAd`'s guard about words (#89, spec §4.2). Pure, so `node --test` can
// load it (edit-text.test.ts). The headline and button are set over the
// picture in code, so an image edit that names them would paint a second
// copy into the photo. It is refused, and the agent uses `setText`.

const QUOTED = /\b(headline|title|cta|button(?:\s+text)?)\b[^"“”\n]{0,40}?["“]([^"”\n]+)["”]/gi;
const WORDS = /\b(headline|tagline|caption|cta|call[- ]to[- ]action|button|price)\b/i;

/** For a layered ad: the instruction changes the words, or adds some. "Keep the headline readable" doesn't. */
export function aboutWords(instruction: string): boolean {
  const changed = instruction
    .split(/[.;\n]|,\s*(?=keep|leave|don't|do not)/i)
    .filter((part) => !/^\s*(keep|leave|don't|do not|without)\b/i.test(part))
    .join(". ");
  return WORDS.test(changed) || /\b(add|write|put)\b[^.]{0,30}["“][^"”]+["”]/i.test(changed);
}

/** For an ad with its text drawn in: the instruction quotes a new headline or button. Its look may still be edited. */
export function newWords(instruction: string, current: { headline: string | null; cta: string | null }): boolean {
  return [...instruction.matchAll(QUOTED)].some((m) => {
    const now = /^(headline|title)$/i.test(m[1]) ? current.headline : current.cta;
    return m[2].trim().toLowerCase() !== (now ?? "").trim().toLowerCase();
  });
}
