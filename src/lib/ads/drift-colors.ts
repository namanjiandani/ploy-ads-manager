// The colours an ad's frame drifts through while its picture is drawn
// (spec §1.1, Motion). No imports from the server, safe in the browser.
import { hexToRgb, luminance } from "./text-layer.ts";

/** Below this, a colour is nearly black and would swallow the card at full strength. */
const DARK = 0.05;

/**
 * Three colours from the kit's (primary first), repeated when there are fewer.
 * `slot` is the frame's place in its grid: it turns the order round, so frames
 * next to each other differ. None usable: null, and the CSS falls back to greys.
 */
export function driftColors(colors: string[], slot = 0): [string, string, string] | null {
  const usable = colors.map(hexToRgb).filter((c) => c !== null).slice(0, 3);
  if (usable.length === 0) return null;
  const at = (i: number) => {
    const rgb = usable[(i + slot) % usable.length];
    return `rgb(${rgb.join(" ")} / ${luminance(...rgb) < DARK ? 0.4 : 0.9})`;
  };
  return [at(0), at(1), at(2)];
}
