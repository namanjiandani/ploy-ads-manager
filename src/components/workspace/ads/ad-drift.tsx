"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { driftColors } from "@/lib/ads/drift-colors";
import { cn } from "@/lib/utils";
import { useBrandLive } from "../use-brand-live";
import { DriftLabel, type DriftPhase } from "./drift-label";

const FADE_MS = 400;

/**
 * The brand's colours circling over an ad's frame while its picture is drawn
 * (spec §1.1, Motion). Fills its positioned parent. When `show` turns off it
 * fades, so the picture under it appears softly, and then it's removed.
 */
export function AdDrift({
  show,
  veil = false,
  slot = 0,
  phase,
  children,
}: {
  show: boolean;
  /** There's an older picture under it: let it show through. */
  veil?: boolean;
  /** Place in the grid, so neighbours differ. */
  slot?: number;
  /** Says what is happening, in a line that changes. */
  phase?: DriftPhase;
  /** Instead of that line. */
  children?: React.ReactNode;
}) {
  const [gone, setGone] = useState(!show);
  if (show && gone) setGone(false);
  useEffect(() => {
    if (show || gone) return;
    const t = setTimeout(() => setGone(true), FADE_MS);
    return () => clearTimeout(t);
  }, [show, gone]);
  if (!show && gone) return null;
  return (
    <div className={cn("pointer-events-none absolute inset-0 transition-opacity duration-400 ease-snap motion-reduce:transition-none", !show && "opacity-0")} role="status">
      <Blobs slot={slot} className={veil ? "opacity-60" : undefined} />
      {children ??
        (phase && <DriftLabel phase={phase} slot={slot} />)}
    </div>
  );
}

function Blobs({ slot, className }: { slot: number; className?: string }) {
  const { colors } = useBrandLive();
  const ref = useRef<HTMLDivElement>(null);
  // Count every frame's motion from page load, not from when it appeared. An ad being
  // written and one being drawn are different elements, and this way the second carries on where the first was.
  useLayoutEffect(() => {
    for (const a of ref.current?.getAnimations({ subtree: true }) ?? []) a.startTime = 0;
  }, []);
  const c = driftColors(colors, slot);
  const style = { "--drift-delay": `${slot * -1.7}s`, ...(c && { "--drift-1": c[0], "--drift-2": c[1], "--drift-3": c[2] }) } as React.CSSProperties;
  return (
    <div ref={ref} aria-hidden className={cn("drift absolute inset-0", className)} style={style}>
      <i />
      <i />
      <i />
    </div>
  );
}

/** An empty 9:16 frame for an ad that has no row yet. */
export function AdPlaceholder({ phase, slot, className }: { phase?: DriftPhase; slot?: number; className?: string }) {
  return (
    <div className={cn("relative aspect-[9/16] overflow-hidden rounded-2xl bg-muted shadow-card", className)}>
      <AdDrift show phase={phase} slot={slot} />
    </div>
  );
}
