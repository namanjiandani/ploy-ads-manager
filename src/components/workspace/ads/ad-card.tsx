"use client";

import { AlertTriangle, Check, Eye, Pencil, RotateCcw, X } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ANGLE_LABELS } from "@/lib/briefs/rules";
import type { LibraryAd } from "@/lib/jobs/library-types";
import { cn } from "@/lib/utils";

/** Running states: a job is drawing or checking this ad. */
export function isRunning(ad: LibraryAd): boolean {
  return ad.status === "queued" || ad.status === "generating" || ad.status === "checking_text";
}

/**
 * One 9:16 card, one per `ads.status` (spec §1.6 table). `now` ticks every
 * second while any card is running, for the elapsed time.
 */
export function AdCard({
  ad,
  now,
  pending,
  onRetry,
  onRewrite,
  onDismiss,
  onOpen,
  attached = false,
  olderKit = false,
  review,
  openHint = true,
}: {
  ad: LibraryAd;
  now: number;
  /** A Retry or Dismiss for this card is on its way to the server. */
  pending: boolean;
  onRetry: () => void;
  onRewrite: () => void;
  onDismiss: () => void;
  /** Opens the drawer (spec §1.7). */
  onOpen: () => void;
  /** Attached to the next chat message (spec §2.2): an ink ring. */
  attached?: boolean;
  /** R7 D4: ready, not approved, and made before the kit's last edit. */
  olderKit?: boolean;
  /**
   * R8 D1, D3: decide from the card. Approve on a ready ad, Reject on a ready
   * or failed one, Restore on a rejected one. Left out where the card is
   * read-only (the Approved tab).
   */
  review?: { onApprove: () => void; onReject: () => void; onRestore: () => void; busy: boolean };
  /** Show the "Edit" pill that says a click opens the drawer. Off while selecting. */
  openHint?: boolean;
}) {
  const running = isRunning(ad);
  const hasImage = !!ad.image_url;
  const elapsed = formatElapsed(now - Date.parse(ad.status_changed_at));
  const angle = ad.angle ? ANGLE_LABELS[ad.angle] : null;

  return (
    <article
      className="group relative flex flex-col gap-2"
      aria-label={[angle, ad.headline].filter(Boolean).join(": ") || "Ad"}
      aria-busy={running}
    >
      <div
        className={cn(
          "relative aspect-[9/16] overflow-hidden rounded-lg border bg-muted",
          attached && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
        )}
      >
        {/* Opens the drawer. Under the failed overlays, whose buttons stay clickable. */}
        <button
          type="button"
          onClick={onOpen}
          className="absolute inset-0 z-[1] cursor-pointer rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label={`Open to edit: ${[angle, ad.headline].filter(Boolean).join(": ") || "ad"}`}
        />
        {hasImage && (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL, full size
          <img
            src={ad.image_url!}
            alt={ad.headline ?? ""}
            className={cn(
              "size-full object-cover transition-[opacity,filter] pointer-fine:group-hover:brightness-95",
              (ad.status === "checking_text" || ad.rejected_at) && "opacity-50",
            )}
          />
        )}

        {/* No image yet: queued, drawing, checking (first draw), or a failed first draw. */}
        {!hasImage && ad.status === "queued" && (
          <Skeleton className="absolute inset-0 rounded-none">
            <Overlay>
              <StatePill>Waiting to start</StatePill>
            </Overlay>
          </Skeleton>
        )}
        {!hasImage && (ad.status === "generating" || ad.status === "checking_text") && (
          <div className="sweep absolute inset-0">
            <Overlay className="gap-1.5">
              <StatePill>
                {ad.status === "generating" ? "Drawing" : "Checking text"} · {elapsed}
              </StatePill>
              <span className="text-xs whitespace-nowrap text-muted-foreground">usually about 30 s</span>
            </Overlay>
          </div>
        )}
        {!hasImage && ad.status === "failed" && (
          <Overlay className="z-[2] gap-3 p-4 text-center">
            <AlertTriangle className="size-5 text-destructive" aria-hidden />
            <p className="text-sm">{ad.error ?? "Something went wrong."}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={onRetry} disabled={pending}>
                Retry
              </Button>
              <Button size="sm" variant="outline" onClick={onRewrite} disabled={pending}>
                Rewrite brief
              </Button>
            </div>
          </Overlay>
        )}

        {/* Has an image: a job running on it, or a failed edit. */}
        {hasImage && ad.status === "checking_text" && (
          <Overlay className="bg-background/30">
            <StatePill>Checking text · {elapsed}</StatePill>
          </Overlay>
        )}
        {hasImage && (ad.status === "generating" || ad.status === "queued") && (
          <Overlay className="sweep bg-background/50">
            <StatePill>Updating · {elapsed}</StatePill>
          </Overlay>
        )}
        {hasImage && ad.status === "failed" && (
          <div className="absolute inset-x-0 bottom-0 z-[2] space-y-2 bg-background/95 p-3 text-sm">
            <p>
              <span className="font-medium">Edit didn&apos;t work:</span> {ad.error ?? "something went wrong."}
            </p>
            <div className="flex gap-2">
              <Button size="sm" onClick={onRetry} disabled={pending}>
                Retry
              </Button>
              <Button size="sm" variant="outline" onClick={onDismiss} disabled={pending}>
                Dismiss
              </Button>
            </div>
          </div>
        )}

        {ad.status === "ready" && ad.warning && (
          <span
            className="pointer-events-none absolute top-2 left-2 z-[2] flex max-w-[calc(100%-5.5rem)] items-center gap-1 rounded-full bg-status-check px-2 py-0.5 text-xs font-semibold text-status-check-foreground"
            title={ad.warning}
          >
            <AlertTriangle className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{ad.warning}</span>
          </span>
        )}

        {openHint && hasImage && !running && ad.status !== "failed" && (
          <OpenHint locked={!!ad.approved_version_id} />
        )}

        {review && <ReviewButtons ad={ad} review={review} label={[angle, ad.headline].filter(Boolean).join(": ") || "ad"} />}
      </div>

      {/* The headline is on the image; screen readers get it from the article's label. */}
      <div className="flex flex-wrap items-center gap-1">
        {angle && <Badge variant="quiet">{angle}</Badge>}
        <StatusBadge ad={ad} />
        {olderKit && (
          <Badge variant="outline" title="Made before the brand kit's last edit">
            Older kit
          </Badge>
        )}
      </div>
    </article>
  );
}

/**
 * ✓ and ✕ over the card's bottom corner (R8 D3): always shown on touch
 * screens, on hover or keyboard focus with a mouse. A rejected card shows
 * Restore instead.
 */
function ReviewButtons({
  ad,
  review,
  label,
}: {
  ad: LibraryAd;
  review: NonNullable<Parameters<typeof AdCard>[0]["review"]>;
  label: string;
}) {
  const base = "size-9 rounded-full shadow-card";
  if (ad.rejected_at) {
    return (
      <div className="absolute right-2 bottom-2 z-[2]">
        <Button size="sm" variant="secondary" className="rounded-full shadow-card" disabled={review.busy} onClick={review.onRestore}>
          <RotateCcw aria-hidden /> Restore
        </Button>
      </div>
    );
  }
  if (ad.approved_version_id || isRunning(ad)) return null;
  // A failed ad has Retry along the bottom, so its Reject sits top right.
  const failed = ad.status === "failed";
  return (
    <div
      className={cn(
        "absolute right-2 z-[2] flex gap-1.5 transition-opacity",
        failed ? "top-2" : "bottom-2 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100",
      )}
    >
      <Button
        size="icon"
        variant="secondary"
        className={base}
        disabled={review.busy}
        onClick={review.onReject}
        aria-label={`Reject ${label}`}
        title="Reject"
      >
        <X aria-hidden />
      </Button>
      {!failed && (
        <Button size="icon" className={base} disabled={review.busy} onClick={review.onApprove} aria-label={`Approve ${label}`} title="Approve">
          <Check aria-hidden />
        </Button>
      )}
    </div>
  );
}

/**
 * One line over a grid with ads still to edit: what a click on a card does.
 * Shown while any ready ad in the grid isn't approved.
 */
export function EditHint({ ads }: { ads: LibraryAd[] }) {
  if (!ads.some((a) => a.status === "ready" && !a.approved_version_id && !a.rejected_at)) return null;
  return (
    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <Pencil className="size-3.5 shrink-0" aria-hidden />
      Open any ad to refine it: edit the headline or CTA, or tell the agent what to change.
    </p>
  );
}

/**
 * Top-right pill saying a click opens the drawer to edit; cards didn't read
 * as clickable without it. Always shown on touch, on hover or focus with a mouse,
 * like the review buttons. An approved ad's edits are locked, so it says View.
 */
function OpenHint({ locked }: { locked: boolean }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-2 right-2 z-[2] flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-xs font-semibold shadow-card transition-opacity pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-within:opacity-100"
    >
      {locked ? <Eye className="size-3.5" /> : <Pencil className="size-3.5" />}
      {locked ? "View" : "Edit"}
    </span>
  );
}

/** One status pill per card, under the image (R6 §3.4); none while a job runs. */
function StatusBadge({ ad }: { ad: LibraryAd }) {
  if (ad.approved_version_id) {
    return (
      <Badge variant="ok">
        <Check aria-hidden /> Approved
      </Badge>
    );
  }
  if (ad.rejected_at) return <Badge variant="outline">Rejected</Badge>;
  // A running job already has its own pill over the image; don't repeat it here.
  if (isRunning(ad)) return null;
  if (ad.status === "failed") return <Badge variant="missing">Failed</Badge>;
  return <Badge variant="quiet">To review</Badge>;
}

/**
 * A centred status over the card's image; never wraps on a narrow card. The
 * page renders it on the server too, where its clock is a moment behind.
 */
function StatePill({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-card/95 px-3 py-1 text-xs font-semibold whitespace-nowrap tabular-nums shadow-card" suppressHydrationWarning>
      {children}
    </span>
  );
}

function Overlay({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("pointer-events-none absolute inset-0 flex flex-col items-center justify-center [&_button]:pointer-events-auto", className)}>{children}</div>;
}

function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
