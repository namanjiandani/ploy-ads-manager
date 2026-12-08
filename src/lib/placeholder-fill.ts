import type { KeyboardEvent } from "react";

/** The example inside a placeholder: "Optional, e.g. holiday gifting" -> "holiday gifting". */
export function placeholderExample(placeholder: string): string {
  return placeholder.replace(/^optional,\s*/i, "").replace(/^e\.g\.\s*/i, "").trim();
}

/**
 * onKeyDown for agent-prompt fields: Tab in an empty field types the
 * placeholder's example in, like accepting an autocomplete. Shift+Tab, a
 * field that already has text, or one without a placeholder keep normal focus
 * movement.
 */
export function tabFillsPlaceholder(set: (value: string) => void) {
  return (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key !== "Tab" || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.currentTarget;
    if (el.value !== "" || !el.placeholder) return;
    const example = placeholderExample(el.placeholder);
    if (!example) return;
    e.preventDefault();
    set(example);
  };
}
