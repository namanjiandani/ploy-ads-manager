"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Spinner } from "@/components/ui/spinner";

export type DriftPhase = "writing" | "drawing" | "checking" | "updating";

/** What each phase does, in turn. Only things it really does; the order is for show. */
const LINES: Record<DriftPhase, string[]> = {
  writing: ["Writing your headline", "Planning the shot", "Choosing the button"],
  drawing: ["Setting the scene", "Placing your product", "Getting the light right", "Framing the shot"],
  checking: ["Checking the details"],
  updating: ["Updating the picture"],
};
const NAMES: Record<DriftPhase, string> = { writing: "Writing", drawing: "Drawing", checking: "Checking", updating: "Updating" };

const LINE_MS = 2400;

/**
 * The line on a frame being made (spec §1.1, Motion). It reads the clock, so
 * a frame that is replaced carries on, and neighbours change at different
 * moments. Its width is fixed, so only the words move.
 */
export function DriftLabel({ phase, slot }: { phase: DriftPhase; slot: number }) {
  const lines = LINES[phase];
  const subscribe = useCallback(
    (changed: () => void) => {
      if (lines.length < 2) return () => {};
      const timer = setInterval(changed, 200);
      return () => clearInterval(timer);
    },
    [lines],
  );
  const n = useSyncExternalStore(subscribe, () => Math.floor((Date.now() + slot * 800) / LINE_MS) % lines.length, () => 0);
  return (
    <span className="absolute bottom-3.5 left-1/2 flex h-7 w-46 max-w-[calc(100%-1rem)] -translate-x-1/2 items-center justify-center gap-1.5 overflow-hidden rounded-full bg-card text-xs font-medium whitespace-nowrap text-card-foreground shadow-card">
      {/* Screen readers hear the phase, not every line. */}
      <span className="sr-only">{NAMES[phase]}</span>
      <Spinner aria-hidden role="presentation" className="size-3.5 shrink-0" />
      <span key={lines[n]} aria-hidden className="animate-in duration-250 ease-snap fade-in-0 slide-in-from-bottom-2 motion-reduce:[--tw-enter-translate-y:0]">
        {lines[n]}
      </span>
    </span>
  );
}
