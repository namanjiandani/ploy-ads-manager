// `editAd`'s guard about words (#89, spec §4.2). Pure, so `node --test` can
// load it (edit-text.test.ts). The headline and button are set over the
// picture in code, so an image edit that names them would paint a second
// copy into the photo. It is refused, and the agent uses `setText`.

const QUOTED = /\b(headline|title|cta|button(?:\s+text)?)\b[^"“”\n]{0,40}?["“]([^"”\n]+)["”]/gi;
const WORDS = "(?:headline|tagline|caption|cta|call[- ]to[- ]action|button|price)";
/** The words are what the edit changes ("Change only the headline…"), not a place it mentions ("the light behind the headline"). */
const SUBJECT = new RegExp(`\\b(?:change|edit|update|replace|rewrite|reword|make|move|turn|set|add|write|put|remove|delete)\\s+(?:only\\s+)?(?:(?:the|a|an|its|this|new)\\s+){0,2}${WORDS}\\b(?!\\s+area)`, "i");

/** For a layered ad: the instruction changes the words, or adds some. */
export function aboutWords(instruction: string): boolean {
  return SUBJECT.test(instruction) || /\b(add|write|put)\b[^.]{0,30}["“][^"”]+["”]/i.test(instruction);
}

/** For an ad with its text drawn in: the instruction quotes a new headline or button. Its look may still be edited. */
export function newWords(instruction: string, current: { headline: string | null; cta: string | null }): boolean {
  return [...instruction.matchAll(QUOTED)].some((m) => {
    const now = /^(headline|title)$/i.test(m[1]) ? current.headline : current.cta;
    return m[2].trim().toLowerCase() !== (now ?? "").trim().toLowerCase();
  });
}
