"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** What each wait does, in turn. Only things it really does; the first line is what screen readers hear. */
export const WAITS = {
  brief: ["Reading your idea", "Matching it to your brand", "Writing the brief"],
  ideas: ["Thinking up your first campaigns", "Looking through your products", "Writing up the ideas"],
  refresh: ["Reading your homepage", "Checking your colours and fonts", "Looking for your logo", "Learning how you sound", "Comparing it with your brand kit"],
  style: ["Looking at your picture", "Reading its colours and light", "Putting the style into words"],
  photo: ["Looking at the photo", "Fitting the scene to it", "Drawing the new picture"],
  thinking: ["Reading your message", "Thinking it through", "Working out what to change"],
  newPicture: ["Thinking of a new picture", "Planning the scene", "Checking it fits your brand"],
} satisfies Record<string, string[]>;

const LINE_MS = 2400;

/**
 * A line of text that says what is happening and loops (spec §1.1, Motion).
 * It starts at the first line, or counts from `start` (ms) when several
 * places should share one clock.
 */
export function LoopingText({ lines, name = lines[0], start }: { lines: string[]; /** What screen readers hear, once. */ name?: string; start?: number }) {
  const [shownAt] = useState(() => Date.now());
  const from = start ?? shownAt;
  const loops = lines.length > 1;
  const subscribe = useCallback(
    (changed: () => void) => {
      if (!loops) return () => {};
      const timer = setInterval(changed, 200);
      return () => clearInterval(timer);
    },
    [loops],
  );
  const n = useSyncExternalStore(subscribe, () => Math.floor(Math.max(0, Date.now() - from) / LINE_MS) % lines.length, () => 0);
  return (
    <>
      <span className="sr-only">{name}</span>
      <span key={lines[n]} aria-hidden className="inline-block animate-in duration-250 ease-snap fade-in-0 slide-in-from-bottom-2 motion-reduce:[--tw-enter-translate-y:0]">
        {lines[n]}
      </span>
    </>
  );
}

/** The app's loader for a wait on a model: the spinner and that line. */
export function LoadingLine({ lines, className }: { lines: string[]; className?: string }) {
  return (
    <span role="status" className={cn("relative flex items-center gap-2 overflow-hidden text-sm whitespace-nowrap text-muted-foreground", className)}>
      <Spinner aria-hidden role="presentation" className="size-3.5 shrink-0" />
      <LoopingText lines={lines} />
    </span>
  );
}
