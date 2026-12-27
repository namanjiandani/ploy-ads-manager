"use client";

import { Spinner } from "@/components/ui/spinner";
import { LoopingText } from "../loading-line";

export type DriftPhase = "writing" | "drawing" | "checking" | "updating";

/** What each phase does, in turn. Only things it really does; the order is for show. */
export const LINES: Record<DriftPhase, string[]> = {
  writing: ["Writing your headline", "Planning the shot", "Choosing the button"],
  drawing: ["Setting the scene", "Placing your product", "Getting the light right", "Framing the shot"],
  checking: ["Checking the details"],
  updating: ["Updating the picture", "Blending in the change", "Getting the light right"],
};
const NAMES: Record<DriftPhase, string> = { writing: "Writing", drawing: "Drawing", checking: "Checking", updating: "Updating" };

/**
 * The line on a frame being made. Counted on the clock, so a frame that is
 * replaced carries on, and neighbours change at different moments. Give its
 * box a fixed width, so only the words move.
 */
export function DriftLine({ phase, slot }: { phase: DriftPhase; slot: number }) {
  return (
    <>
      <Spinner aria-hidden role="presentation" className="size-3.5 shrink-0" />
      <LoopingText lines={LINES[phase]} name={NAMES[phase]} start={slot * -800} />
    </>
  );
}

/** That line as a pill at the foot of an ad's frame. */
export function DriftLabel(props: { phase: DriftPhase; slot: number }) {
  return (
    <span className="absolute bottom-3.5 left-1/2 flex h-7 w-46 max-w-[calc(100%-1rem)] -translate-x-1/2 items-center justify-center gap-1.5 overflow-hidden rounded-full bg-card text-xs font-medium whitespace-nowrap text-card-foreground shadow-card">
      <DriftLine {...props} />
    </span>
  );
}
