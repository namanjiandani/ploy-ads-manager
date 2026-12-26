// Reading a font family out of a theme's CSS (spec §4.4). Pure, so it has unit tests.

/** "Exo_2", "Exo-2" and "'Exo 2', sans-serif" all mean Exo 2; a generic or system family means none. */
export function cleanFamily(raw: string | null | undefined): string | null {
  const name = raw?.split(",")[0].replace(/["']/g, "").replace(/[_-]+/g, " ").trim();
  if (!name || !/^[\p{L}\p{N} ]{2,50}$/u.test(name)) return null;
  return /^((ui |apple )?(system( ui)?|sans serif|serif|monospace)|blinkmacsystemfont|arial|helvetica( neue)?|inherit|initial)$/i.test(name) ? null : name;
}

/** Themes often drop the spaces: "Exo2" is Exo 2, "OpenSans" is Open Sans. */
export function spaced(family: string): string {
  return family.replace(/(\p{Ll})(\p{Lu}|\p{N})/gu, "$1 $2");
}

/** Is the store's font a serif? Its CSS says so in the last, generic name of the font stack (["Domaine Display", "serif"]). Null when it doesn't. */
export function isSerif(stack: unknown): boolean | null {
  const generic = Array.isArray(stack) ? stack.at(-1) : null;
  return generic === "serif" || generic === "ui-serif" ? true : generic === "sans-serif" || generic === "ui-sans-serif" ? false : null;
}
