// Light, dark or whatever the device uses (spec §1.1, Theme). The choice is kept
// in this browser; no choice means the device's. No imports, safe anywhere.
export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/** What was saved, or "system" for nothing or something we don't know. */
export function parseTheme(saved: string | null): ThemeChoice {
  return saved === "light" || saved === "dark" ? saved : "system";
}

export function isDark(choice: ThemeChoice, deviceIsDark: boolean): boolean {
  return choice === "system" ? deviceIsDark : choice === "dark";
}

/**
 * Runs in <head> before the first paint, so a dark page never flashes white.
 * It can't import, so it repeats the two rules above (theme.test.ts checks they agree).
 */
export const THEME_SCRIPT = `(function(){var t=null;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}if(t==="dark"||(t!=="light"&&matchMedia("${DARK_QUERY}").matches))document.documentElement.classList.add("dark")})()`;
