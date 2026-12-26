"use client";

import { AlertTriangle, Check, PencilIcon, RotateCcw, X } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { BrandAd } from "@/lib/brand-live/types";
import { ANGLE_PLAIN } from "@/lib/briefs/rules";
import type { LibraryAd } from "@/lib/jobs/library-types";
import { cn } from "@/lib/utils";
import { AdCanvas } from "./ad-canvas";
import { AdDrift } from "./ad-drift";
import type { Decide } from "./use-decide";
import { useFindTemplate } from "../product-ads/template-thumb";

/** Running states: a job is drawing or checking this ad. */
export function isRunning(ad: Pick<LibraryAd, "status">): boolean {
  return ad.status === "queued" || ad.status === "generating" || ad.status === "checking_text";
}

export const TAG = "rounded-full px-2.5 py-0.5 text-xs font-medium shadow-card";

/** How far a card leans toward the pointer, at its edges. */
const TILT_DEG = 5;

/** One ad in a grid (spec §1.6 table). A click opens the editor; ✓ and ✕ decide in place. */
export function AdCard({ ad, slot, decide, onOpen }: { ad: BrandAd; /** Place in the grid. */ slot: number; decide: Decide; onOpen: () => void }) {
  const findTemplate = useFindTemplate();
  const running = isRunning(ad);
  const failed = ad.status === "failed";
  const pending = !!decide.pending[ad.id];
  // A new picture stays covered until it has loaded, then the cover fades.
  const [loadedUrl, setLoadedUrl] = useState(ad.image_url);
  const loaded = loadedUrl === ad.image_url;
  /** There's an earlier picture to see through the cover. */
  const had = loadedUrl !== null;
  // A product ad is known by its template, a campaign ad by its angle.
  const angle = findTemplate(ad.template)?.name ?? (ad.angle ? ANGLE_PLAIN[ad.angle] : null);
  const label = [angle, ad.headline].filter(Boolean).join(": ") || "ad";

  // Where the pointer is goes straight to CSS (`tilt` in globals.css), so moving it never re-renders.
  const frame = useRef<HTMLDivElement>(null);
  const lean = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || !frame.current) return;
    // Measured on the article, which stays put while the frame leans.
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, (e.clientX - box.left) / box.width);
    const y = Math.min(1, (e.clientY - box.top) / frame.current.offsetHeight);
    const set = (name: string, value: string) => frame.current?.style.setProperty(name, value);
    set("--tilt-x", `${((0.5 - y) * 2 * TILT_DEG).toFixed(2)}deg`);
    set("--tilt-y", `${((x - 0.5) * 2 * TILT_DEG).toFixed(2)}deg`);
    set("--light-x", `${(x * 100).toFixed(1)}%`);
    set("--light-y", `${(y * 100).toFixed(1)}%`);
  };

  return (
    <article className="group relative" aria-label={label} aria-busy={running} onPointerMove={ad.image_url ? lean : undefined}>
      <div ref={frame} className={cn("relative aspect-[9/16] overflow-hidden rounded-2xl bg-muted shadow-card", ad.image_url && "tilt")}>
        {ad.image_url && (
          <>
            <div className={cn("absolute inset-0 transition-[opacity,scale] duration-500 ease-snap motion-reduce:transition-none", !had && "scale-104", ad.rejected_at && "opacity-50")}>
              <AdCanvas ad={ad} sizes="(min-width: 1024px) 280px, 50vw" onLoad={() => setLoadedUrl(ad.image_url)} />
            </div>
            <button
              type="button"
              onClick={onOpen}
              className="absolute inset-0 z-[1] cursor-pointer rounded-2xl focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none focus-visible:ring-inset"
              aria-label={`Open: ${label}`}
            />
          </>
        )}

        <AdDrift
          show={!failed && (running || !loaded)}
          veil={had}
          slot={slot}
          phase={had ? "updating" : ad.status === "checking_text" ? "checking" : "drawing"}
        />

        {failed && !ad.image_url && (
          <Cover className="gap-3 p-4 text-center text-sm">
            <AlertTriangle className="size-5 text-destructive" aria-hidden />
            <p>{ad.error ?? "Something went wrong."}</p>
            {!ad.rejected_at && (
              <div className="flex flex-wrap justify-center gap-2">
                <Button size="sm" onClick={() => void decide.retry(ad)} disabled={pending}>
                  Retry
                </Button>
                <Button size="sm" variant="outline" onClick={() => void decide.newPicture(ad)} disabled={pending}>
                  Try a different picture
                </Button>
              </div>
            )}
          </Cover>
        )}
        {failed && ad.image_url && (
          <div className="absolute inset-x-0 bottom-0 z-[2] space-y-2 bg-card/95 p-3 text-sm">
            <p className="font-medium">That change didn&apos;t work</p>
            <p className="line-clamp-3 text-muted-foreground">{ad.error}</p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => void decide.retry(ad)} disabled={pending}>
                Retry
              </Button>
              <Button size="sm" variant="outline" onClick={() => void decide.dismiss(ad)} disabled={pending}>
                Dismiss
              </Button>
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute top-2.5 left-2.5 z-[2] flex items-center gap-1.5">
          {ad.approved_version_id ? (
            <span className={cn(TAG, "bg-status-ok text-status-ok-foreground")}>Approved</span>
          ) : ad.text_updating_at ? (
            <span className={cn(TAG, "bg-status-info text-status-info-foreground")}>Updating text</span>
          ) : null}
          {ad.warning && ad.status === "ready" && !ad.rejected_at && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" aria-label={`Check this: ${ad.warning}`} className="pointer-events-auto rounded-full bg-status-check p-1.5 text-status-check-foreground shadow-card">
                  <AlertTriangle className="size-3.5" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-60">{ad.warning}</TooltipContent>
            </Tooltip>
          )}
          {/* What a click does. The button under it already says so to screen readers. */}
          {ad.image_url && !failed && !ad.rejected_at && (
            <span
              aria-hidden
              className="hidden h-10 -translate-x-2 items-center gap-1.5 rounded-full bg-card px-3.5 text-sm font-semibold text-foreground opacity-0 shadow-card transition-[opacity,translate] duration-200 ease-snap group-hover:translate-x-0 group-hover:opacity-100 group-has-focus-visible:translate-x-0 group-has-focus-visible:opacity-100 motion-reduce:translate-x-0 pointer-fine:flex"
            >
              <PencilIcon className="size-3.5" /> {ad.approved_version_id || running ? "Open" : "Edit"}
            </span>
          )}
        </div>
      </div>
      {(ad.image_url || failed) && <Actions ad={ad} decide={decide} label={label} />}
      <p className="mt-2 text-[13px] text-muted-foreground pointer-coarse:flex pointer-coarse:min-h-10 pointer-coarse:items-center pointer-coarse:pr-23">{angle}</p>
    </article>
  );
}

// On a touch screen they're always there, so they sit under the ad, off its headline.
const PLACE = "absolute top-2.5 right-2.5 z-[2] pointer-coarse:top-auto pointer-coarse:right-0 pointer-coarse:bottom-0";

function Actions({ ad, decide, label }: { ad: BrandAd; decide: Decide; label: string }) {
  const pending = !!decide.pending[ad.id];
  const round = "size-10 rounded-full bg-card text-foreground shadow-card hover:bg-foreground hover:text-background";
  if (ad.rejected_at) {
    return (
      <Button size="icon" className={cn(round, PLACE)} disabled={pending} onClick={() => void decide.restore(ad)} aria-label={`Restore ${label}`} title="Restore">
        <RotateCcw aria-hidden />
      </Button>
    );
  }
  if (ad.approved_version_id || isRunning(ad)) return null;
  return (
    <div
      className={cn(
        PLACE,
        "flex gap-1.5 transition-opacity",
        ad.status === "ready" && "pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100",
      )}
    >
      <Button size="icon" className={round} disabled={pending} onClick={() => void decide.reject(ad)} aria-label={`Reject ${label}`} title="Reject">
        <X aria-hidden />
      </Button>
      {ad.status === "ready" && (
        <Button size="icon" className={round} disabled={pending || !!ad.text_updating_at} onClick={() => void decide.approve(ad)} aria-label={`Approve ${label}`} title="Approve">
          <Check aria-hidden />
        </Button>
      )}
    </div>
  );
}

function Cover({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 z-[2] flex flex-col items-center justify-center [&_button]:pointer-events-auto", className)}>{children}</div>
  );
}
