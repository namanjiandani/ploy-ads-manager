"use client";

// The ad drawer over any screen (`?ad=<id>`, spec §1.7, R10 D2, D12): the
// v1 drawer's controls with deciding, keys across the grid it was opened
// from, Open product from the Ads tab, and "Agent · this ad" in place of the
// feedback box.
import type { UIMessage } from "ai";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { loadAdSession } from "@/app/brands/[brandId]/session-actions";
import { Skeleton } from "@/components/ui/skeleton";
import { isToReview, type BrandAd } from "@/lib/brand-live/types";
import type { LibraryAd } from "@/lib/jobs/library-types";
import { startNextRun } from "../products/next-run";
import { SessionPanel, useSession } from "../session/session-panel";
import { useBrandLive } from "../use-brand-live";
import { useNow } from "../use-now";
import { isRunning } from "./ad-card";
import { AdDrawer } from "./ad-drawer";
import { useDecide } from "./use-decide";

export function AdDrawerHost({
  brandId,
  adId,
  list,
  onMove,
  onClose,
  onOpenProduct,
  onRunStarted,
}: {
  brandId: string;
  adId: string;
  /** The grid's order when it opened the drawer; null (a pasted link): every ad, newest first. */
  list: string[] | null;
  onMove: (adId: string) => void;
  onClose: () => void;
  /** Set when opened from the Ads tab. */
  onOpenProduct?: (productId: string) => void;
  /** Make another started a run: its run view. */
  onRunStarted: (runId: string) => void;
}) {
  const live = useBrandLive();
  const ads = live.ads ?? [];
  const ad = ads.find((a) => a.id === adId) ?? null;
  const [last, setLast] = useState<{ id: string; kind: "approve" | "reject" } | null>(null);
  const now = useNow(!!ad && isRunning(ad));

  const makeAnother = async (a: BrandAd) => {
    const res = await startNextRun({ brandId, productId: a.product_id, parentRunId: a.run_id, ads, ideasCount: 1 });
    if (!res.ok) return void toast.error(res.error);
    await live.reload();
    onRunStarted(res.runId);
  };
  const decide = useDecide(live.reload, (a) => void makeAnother(a));

  const known = new Set(ads.map((a) => a.id));
  const order = list?.filter((id) => known.has(id)) ?? [...ads].reverse().map((a) => a.id);
  const i = order.indexOf(adId);
  const at = (j: number) => (j >= 0 && j < order.length ? order[j] : null);
  // After a decision: the next ready ad still to review, in grid order and
  // wrapping around (running and failed ads have nothing to decide yet).
  // None left: null, and the drawer closes.
  const nextToReview = () => {
    for (let k = 1; k < order.length; k++) {
      const a = ads.find((x) => x.id === order[(Math.max(i, 0) + k) % order.length]);
      if (a && a.id !== adId && isToReview(a) && a.status === "ready") return a.id;
    }
    return null;
  };
  const advance = (next: string | null) => (next ? onMove(next) : onClose());

  return (
    <AdDrawer
      ad={ad}
      open={!!ad}
      now={now}
      pending={!!decide.pending[adId]}
      onClose={onClose}
      onRetry={() => ad && void decide.retry(ad)}
      onDismiss={() => ad && void decide.dismiss(ad)}
      onOpenProduct={onOpenProduct && ad ? () => onOpenProduct(ad.product_id) : undefined}
      session={(a) => <AdSession key={a.id} ad={a} />}
      review={
        ad
          ? {
              position: i >= 0 ? `${i + 1} of ${order.length}` : null,
              onPrev: at(i - 1) ? () => onMove(at(i - 1)!) : null,
              onNext: at(i + 1) ? () => onMove(at(i + 1)!) : null,
              onApprove: () => {
                const next = nextToReview();
                void decide.approve(ad).then((ok) => {
                  if (!ok) return;
                  setLast({ id: ad.id, kind: "approve" });
                  advance(next);
                });
              },
              onReject: () => {
                const next = nextToReview();
                void decide.reject(ad).then((ok) => {
                  if (!ok) return;
                  setLast({ id: ad.id, kind: "reject" });
                  advance(next);
                });
              },
              onRestore: () => void decide.restore(ad),
              onUndo: () => {
                if (!last) return;
                const target = ads.find((a) => a.id === last.id);
                if (!target) return;
                setLast(null);
                void (last.kind === "approve" ? decide.unapprove(target) : decide.restore(target)).then((ok) => ok && onMove(target.id));
              },
            }
          : undefined
      }
    />
  );
}

/** Quick prompts over "Agent · this ad" (spec §1.7). */
const AD_PROMPTS = ["Warmer light", "Cleaner background", "Make the product larger"];

/** "Agent · this ad" (spec §1.7, §2.2): the ad's saved chat, if it has one, then the session. */
function AdSession({ ad }: { ad: LibraryAd }) {
  const [initial, setInitial] = useState<UIMessage[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadAdSession(ad.id).then((s) => !cancelled && setInitial(s.messages));
    return () => {
      cancelled = true;
    };
  }, [ad.id]);
  if (!initial) return <Skeleton className="h-64 rounded-xl lg:h-auto lg:flex-1" />;
  return <AdSessionPanel ad={ad} initial={initial} />;
}

function AdSessionPanel({ ad, initial }: { ad: LibraryAd; initial: UIMessage[] }) {
  // The route finds or creates the ad's chat from `adId` (spec §4.1).
  const session = useSession(`ad-${ad.id}`, { adId: ad.id }, initial);
  return (
    <SessionPanel
      session={session}
      title="Agent · this ad"
      placeholder="Tell the agent what to change"
      empty="Ask for a change to this ad, e.g. “warmer light” or “show it on a beach”."
      locked={ad.rejected_at ? "" : ad.approved_version_id ? "Unapprove to change this ad." : undefined}
      paused={ad.status === "queued" || ad.status === "generating" ? "Wait for the ad to finish drawing" : undefined}
      suggestions={AD_PROMPTS.concat(ad.status === "ready" && ad.warning ? ["Fix text placement"] : [])}
      // One column: a fixed height in the scrolling drawer. The studio (lg): fills the right column.
      className="h-[460px] shrink-0 lg:h-auto lg:min-h-0 lg:flex-1"
    />
  );
}
