// Reading a font family out of a theme's CSS (spec §4.4). Pure, so it has unit tests.

/** "Exo_2" and "'Exo 2', sans-serif" both mean Exo 2; a generic or system family means none. */
export function cleanFamily(raw: string | null | undefined): string | null {
  const name = raw?.split(",")[0].replace(/["']/g, "").replace(/_/g, " ").trim();
  if (!name || !/^[\p{L}\p{N} ]{2,50}$/u.test(name)) return null;
  return /^(system ui|sans serif|serif|monospace|arial|helvetica( neue)?|inherit|initial)$/i.test(name) ? null : name;
}

/** Themes often drop the spaces: "Exo2" is Exo 2, "OpenSans" is Open Sans. */
export function spaced(family: string): string {
  return family.replace(/(\p{Ll})(\p{Lu}|\p{N})/gu, "$1 $2");
}
