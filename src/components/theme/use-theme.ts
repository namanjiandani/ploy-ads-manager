"use client";

import { useSyncExternalStore } from "react";
import { DARK_QUERY, isDark, parseTheme, THEME_KEY, type ThemeChoice } from "@/lib/theme";

const listeners = new Set<() => void>();

// Set when the browser won't store the choice: it then lasts until the page is reloaded.
let unsaved: ThemeChoice | null = null;

function choice(): ThemeChoice {
  if (unsaved) return unsaved;
  try {
    return parseTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}
const dark = () => isDark(choice(), window.matchMedia(DARK_QUERY).matches);

/** Puts the theme on <html>, as the head script does on load, and tells whoever shows it. */
function apply() {
  document.documentElement.classList.toggle("dark", dark());
  listeners.forEach((l) => l());
}

export function setTheme(next: ThemeChoice) {
  try {
    if (next === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, next);
    unsaved = null;
  } catch {
    unsaved = next;
  }
  apply();
}

// The device can change (at sunset), and so can the choice, in another tab.
function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.matchMedia(DARK_QUERY).addEventListener("change", apply);
    window.addEventListener("storage", apply);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.matchMedia(DARK_QUERY).removeEventListener("change", apply);
    window.removeEventListener("storage", apply);
  };
}

export const useThemeChoice = () => useSyncExternalStore(subscribe, choice, () => "system" as const);
export const useIsDark = () => useSyncExternalStore(subscribe, dark, () => false);
