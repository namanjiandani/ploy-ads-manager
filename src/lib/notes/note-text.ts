// The `avoid` note's text guard (spec §2.3, §4.2). An avoid note is matched
// word by word against new copy (`findAvoidTerm`) and added to the kit's
// avoid list, so it must be the bare word or short phrase ("grip"), not the
// user's sentence ("Never say grip in any ad."), which would never match.
// Pure, so `node --test` can load it (note-text.test.ts).

export const AVOID_MAX_WORDS = 4;

/** Null when `text` can be an avoid term; otherwise the error for the agent. */
export function avoidTextProblem(text: string): string | null {
  const t = text.trim();
  const words = t.split(/\s+/).filter(Boolean).length;
  // A list ("cheap or budget", "cheap, budget") never matches copy either: one term per note.
  if (words <= AVOID_MAX_WORDS && !/[!?;:,]|\.(\s|$)|\s(or|and)\s/i.test(t)) return null;
  return `An "avoid" note is only the word or short phrase never to use (at most ${AVOID_MAX_WORDS} words, no sentence, one term per note), e.g. "grip". Pass just that term (one note per term), or use kind "rule" for a sentence.`;
}
