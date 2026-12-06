"use client";

import { AlertTriangle, Check } from "lucide-react";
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
}) {
  const approved = !!ad.approved_version_id;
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
          aria-label={`Open ${[angle, ad.headline].filter(Boolean).join(": ") || "ad"}`}
        />
        {hasImage && (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL, full size
          <img
            src={ad.image_url!}
            alt={ad.headline ?? ""}
            className={cn("size-full object-cover transition-opacity", ad.status === "checking_text" && "opacity-50")}
          />
        )}

        {/* No image yet: queued, drawing, checking (first draw), or a failed first draw. */}
        {!hasImage && ad.status === "queued" && (
          <Overlay>
            <span className="text-sm text-muted-foreground">Waiting…</span>
          </Overlay>
        )}
        {!hasImage && (ad.status === "generating" || ad.status === "checking_text") && (
          <div className="absolute inset-0 animate-pulse bg-gradient-to-b from-muted via-muted-foreground/10 to-muted">
            <Overlay>
              <span className="text-sm font-medium">
                {ad.status === "generating" ? "Drawing the ad" : "Checking the text"} · {elapsed}
              </span>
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
            <span className="rounded-full bg-background/90 px-3 py-1 text-sm font-medium">Checking the text · {elapsed}</span>
          </Overlay>
        )}
        {hasImage && (ad.status === "generating" || ad.status === "queued") && (
          <Overlay className="bg-background/50">
            <span className="rounded-full bg-background/90 px-3 py-1 text-sm font-medium">Updating… {elapsed}</span>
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

        {approved && (
          <Badge variant="ok" className="pointer-events-none absolute top-2 right-2 z-[2]">
            <Check aria-hidden /> Approved
          </Badge>
        )}
        {ad.status === "ready" && ad.warning && (
          <span
            className="pointer-events-none absolute top-2 left-2 z-[2] flex max-w-[85%] items-center gap-1 rounded-full bg-status-check px-2 py-0.5 text-xs font-semibold text-status-check-foreground"
            title={ad.warning}
          >
            <AlertTriangle className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{ad.warning}</span>
          </span>
        )}
      </div>

      <div className="space-y-1">
        {angle && <Badge variant="quiet">{angle}</Badge>}
        {ad.headline && <p className="line-clamp-2 text-sm">{ad.headline}</p>}
      </div>
    </article>
  );
}

function Overlay({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("pointer-events-none absolute inset-0 flex flex-col items-center justify-center [&_button]:pointer-events-auto", className)}>{children}</div>;
}

function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
