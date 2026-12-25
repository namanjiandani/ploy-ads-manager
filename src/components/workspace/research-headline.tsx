"use client";

import { useEffect, useRef, useState } from "react";
import type { ResearchStep } from "@/lib/research/steps";

/** What each step does, in turn. Only things the step really does (lib/research/run.ts). */
const LINES: Record<ResearchStep, string[]> = {
  detect: ["Opening your store"],
  catalog: ["Reading your products", "Checking prices and sales"],
  branding: ["Reading your homepage", "Picking out your colours", "Matching your fonts", "Looking for your logo"],
  inferring: [
    "Learning how you sound",
    "Working out who you sell to",
    "Finding lines worth quoting",
    "Looking for facts your ads can use",
    "Leaving out sales that will end",
  ],
  suggesting: ["Choosing products for your first ads"],
  done: ["Your brand is ready"],
};

const LINE_MS = 2600;
/** A quick step's line still stays this long, so it doesn't flicker. */
const LINE_MIN_MS = 1000;

/**
 * The research page's headline (spec §1.3): what the running step is doing,
 * line by line, looping until the step ends.
 */
export function ResearchHeadline({ step }: { step: ResearchStep }) {
  const [shown, setShown] = useState<{ n: number; text: string; before: string | null }>({ n: 0, text: LINES[step][0], before: null });
  const shownAt = useRef(0);

  useEffect(() => {
    const lines = LINES[step];
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const show = () => {
      const text = lines[i % lines.length];
      i++;
      setShown((s) => (s.text === text ? s : { n: s.n + 1, text, before: s.text }));
      shownAt.current = Date.now();
      if (lines.length > 1) timer = setTimeout(show, LINE_MS);
    };
    timer = setTimeout(show, Math.max(0, LINE_MIN_MS - (Date.now() - shownAt.current)));
    return () => clearTimeout(timer);
  }, [step]);

  return (
    <h1 className="relative text-xl font-semibold tracking-tight">
      {/* Screen readers hear each step once, not every line. */}
      <span className="sr-only" aria-live="polite">
        {LINES[step][0]}
      </span>
      {shown.before && (
        <span key={shown.n - 1} aria-hidden className="absolute inset-x-0 top-0 animate-out fill-mode-forwards duration-250 ease-snap fade-out-0 slide-out-to-top-3 motion-reduce:[--tw-exit-translate-y:0]">
          {shown.before}
        </span>
      )}
      <span key={shown.n} aria-hidden className={shown.n ? "block animate-in duration-250 ease-snap fade-in-0 slide-in-from-bottom-3 motion-reduce:[--tw-enter-translate-y:0]" : "block"}>
        {shown.text}
      </span>
    </h1>
  );
}
