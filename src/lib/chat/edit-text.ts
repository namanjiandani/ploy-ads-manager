// `editAd`'s quoted-text guard (#89, spec §4.2). Pure, so `node --test` can
// load it (edit-text.test.ts).
//
// The edit job checks the new image's text against the edit's brief, and
// only `headline` / `cta` change that brief. An instruction that quotes a new
// headline ('Change only the headline to "Summer ready"') without
// `headline: "Summer ready"` keeps the old headline in the brief, so the
// text check calls the new image a miss and the retry puts the old words
// back: the edit undoes itself. This refuses that call with a message the
// agent can act on, before any job starts.

const QUOTED = /\b(headline|title|cta|button(?:\s+text)?)\b[^"“”\n]{0,40}?["“]([^"”\n]+)["”]/gi;

/** Each field the instruction quotes new text for, with that text. */
export function quotedFields(instruction: string): { field: "headline" | "cta"; text: string }[] {
  const found: { field: "headline" | "cta"; text: string }[] = [];
  for (const m of instruction.matchAll(QUOTED)) {
    const field = /^(headline|title)$/i.test(m[1]) ? "headline" : "cta";
    const text = m[2].trim();
    if (text && !found.some((f) => f.field === field)) found.push({ field, text });
  }
  return found;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Null when the call is consistent; otherwise the error for the agent. A
 * quoted text equal to the ad's current one is not new ("keep the headline
 * "X"") and needs no arg.
 */
export function quotedTextProblem(
  input: { instruction: string; headline?: string; cta?: string },
  current: { headline: string; cta: string },
): string | null {
  for (const { field, text } of quotedFields(input.instruction)) {
    const given = input[field]?.trim();
    if (given && same(given, text)) continue;
    if (!given && same(current[field], text)) continue;
    const name = field === "headline" ? "headline" : "cta";
    return given
      ? `The instruction quotes "${text}" but ${name} is "${given}". Pass ${name}: "${text}" copied exactly from the instruction, or fix the instruction.`
      : `The instruction quotes a new ${field === "headline" ? "headline" : "button text"}. Call editAd again and pass ${name}: "${text}" as well, copied exactly from the instruction.`;
  }
  return null;
}
