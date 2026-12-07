"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { EditorStatus } from "./brief-editor";

const ads = (n: number) => `${n} ad${n === 1 ? "" : "s"}`;
const briefs = (n: number) => `${n} brief${n === 1 ? "" : "s"}`;

/**
 * Generate's confirm step (spec §1.5, R9 D4): above `confirmAdsAbove` ads it
 * states the count, cost and what it uses of today's limit. Over the limit
 * it offers the ones that fit; the rest stay waiting.
 */
/** What the confirm needs from a run's pause two (R10). */
export type ConfirmState = {
  status: EditorStatus | null;
  confirming: boolean;
  closeConfirm: () => void;
  /** Everything, or only the briefs that fit today's limit. */
  confirmGenerate: (onlyFit: boolean) => void;
};

export function GenerateConfirm({ pauseTwo }: { pauseTwo: ConfirmState }) {
  const s = pauseTwo.status;
  if (!s) return null;
  const over = s.count > s.left;
  const rest = s.count - s.left;
  const cost = `about $${s.cost.toFixed(2)}`;
  const fitCost = `about $${((s.cost / Math.max(1, s.count)) * s.left).toFixed(2)}`;
  return (
    <Dialog open={pauseTwo.confirming} onOpenChange={(open) => !open && pauseTwo.closeConfirm()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{over ? "Over today's limit" : `Generate ${ads(s.count)}?`}</DialogTitle>
          <DialogDescription>
            {over
              ? `This makes ${ads(s.count)}, but only ${s.left} of today's ${s.dailyLimit} ${s.left === 1 ? "is" : "are"} left. Generate the ${s.left} that fit (${fitCost}); the other ${briefs(rest)} ${rest === 1 ? "stays" : "stay"} waiting for tomorrow.`
              : `This makes ${ads(s.count)}, ${cost}, and uses ${s.count} of the ${s.left} left today.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={pauseTwo.closeConfirm}>
            Back to briefs
          </Button>
          <Button onClick={() => pauseTwo.confirmGenerate(over)} autoFocus>
            {over ? `Generate ${s.left} that ${s.left === 1 ? "fits" : "fit"}` : `Generate ${ads(s.count)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
