"use client";

import { AlertTriangle, ArrowRight, Check, ChevronLeft, ChevronRight, Download, Heart, HelpCircle, Lock, MessageCircle, MoreHorizontal, PencilLine, RefreshCw, RotateCcw, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  applyFieldEdit,
  approveAd,
  fixTextPlacement,
  loadAdDetail,
  restoreVersion,
  unapproveAd,
} from "@/app/brands/[brandId]/ad-detail-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ANGLE_LABELS, checkBriefFields } from "@/lib/briefs/rules";
import type { AdDetail, AdVersionItem } from "@/lib/jobs/detail-types";
import type { LibraryAd } from "@/lib/jobs/library-types";
import { cn } from "@/lib/utils";
import { isRunning } from "./ad-card";

type Result = { ok: true } | { ok: false; error: string };

/**
 * R8 D3: deciding from the drawer. The campaign library passes it; the
 * Approved tab doesn't, so its drawer keeps its own Approve and Unapprove.
 */
export type DrawerReview = {
  onApprove: () => void;
  onReject: () => void;
  onRestore: () => void;
  /** Takes back the last decision made here and reopens that ad. */
  onUndo: () => void;
  /** Null at the ends of the current filter. */
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
  /** "3 of 9" within the current filter. */
  position: string | null;
};

/** What a key may decide for this ad right now. */
function decisions(ad: LibraryAd) {
  const open = !ad.approved_version_id && !ad.rejected_at;
  return {
    approve: open && ad.status === "ready",
    reject: open && (ad.status === "ready" || ad.status === "failed"),
    restore: !!ad.rejected_at,
  };
}

/** Keys typed into a field are text, not shortcuts. */
function isTyping(target: EventTarget): boolean {
  return target instanceof HTMLElement && !!target.closest("input, textarea, select, [contenteditable=true]");
}

/**
 * The ad drawer (spec §1.7): covers the work panel only, full screen on a
 * phone. It is non-modal (R6 §2.4): the chat stays live beside it, so the
 * reply to "Send to the agent" shows while the ad is open. Esc closes it. `ad` is the library's live row (Realtime), so status, current
 * version and approval update here as they change; the rest is loaded and
 * reloaded whenever one of those moves.
 */
export function AdDrawer({
  ad,
  open,
  now,
  pending,
  busy = false,
  feedbackDraft = "",
  onClose,
  onRetry,
  onDismiss,
  onFeedback,
  onIterate,
  review,
  session,
  onOpenProduct,
}: {
  ad: LibraryAd | null;
  open: boolean;
  now: number;
  /** A Retry or Dismiss for this ad is on its way. */
  pending: boolean;
  /** The agent is answering: the feedback box waits. */
  busy?: boolean;
  /** Prefilled feedback, e.g. from Rewrite brief. */
  feedbackDraft?: string;
  onClose: () => void;
  onRetry: () => void;
  onDismiss: () => void;
  /** Sends the Feedback box to the agent with this ad attached (spec §2.2). */
  onFeedback?: (text: string) => void;
  /**
   * The Approved tab (spec §1.9): instead of the Feedback box, "Iterate in
   * chat" opens the ad's campaign with the ad attached.
   */
  onIterate?: () => void;
  review?: DrawerReview;
  /** R10 D2: "Agent · this ad", in place of the feedback box. Rendered per ad. */
  session?: (ad: LibraryAd) => React.ReactNode;
  /** Opened from the Ads tab: goes to the ad's product page. */
  onOpenProduct?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = open && !!ad;
  const adId = ad?.id;
  // Focus moves into the drawer when it opens or shows another ad.
  useEffect(() => {
    if (shown) ref.current?.focus();
  }, [shown, adId]);
  if (!shown) return null;
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-labelledby="ad-drawer-title"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
          return;
        }
        // R8 D3: A approves, X rejects, U undoes, ←/→ move. Shown beside the buttons.
        if (!review || !ad || pending || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
        const can = decisions(ad);
        const run = (fn: (() => void) | null, allowed = true) => {
          if (!fn || !allowed) return;
          e.preventDefault();
          fn();
        };
        if (e.key === "ArrowLeft") run(review.onPrev);
        else if (e.key === "ArrowRight") run(review.onNext);
        else if (e.key.toLowerCase() === "a") run(review.onApprove, can.approve);
        else if (e.key.toLowerCase() === "x") run(review.onReject, can.reject);
        else if (e.key.toLowerCase() === "u") run(review.onUndo);
      }}
      className={cn(
        "@container fixed inset-0 z-40 flex flex-col bg-background outline-none",
        "animate-in duration-200 fade-in-0 slide-in-from-right-8",
        // R10 (spec §1.7): about 500 px at the right from md; full screen on a phone.
        "md:left-auto md:w-[500px] md:border-l md:shadow-[-8px_0_24px_-12px_rgb(33_33_33/0.18)]",
      )}
    >
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-full bg-background/90 pl-1 backdrop-blur">
        {review && (
          <>
            {review.position && <span className="px-1 text-xs text-muted-foreground tabular-nums">{review.position}</span>}
            <Button size="icon-sm" variant="ghost" disabled={!review.onPrev} onClick={() => review.onPrev?.()} aria-label="Previous ad" title="Previous ad (←)">
              <ChevronLeft aria-hidden />
            </Button>
            <Button size="icon-sm" variant="ghost" disabled={!review.onNext} onClick={() => review.onNext?.()} aria-label="Next ad" title="Next ad (→)">
              <ChevronRight aria-hidden />
            </Button>
          </>
        )}
        <Button size="icon-sm" variant="ghost" onClick={onClose} aria-label="Close">
          <X aria-hidden />
        </Button>
      </div>
      {ad && (
        <DrawerBody
          key={ad.id}
          ad={ad}
          now={now}
          pending={pending}
          busy={busy}
          feedbackDraft={feedbackDraft}
          onRetry={onRetry}
          onDismiss={onDismiss}
          onFeedback={onFeedback}
          onIterate={onIterate}
          review={review}
          session={session}
          onOpenProduct={onOpenProduct}
        />
      )}
    </div>
  );
}

function DrawerBody({
  ad,
  now,
  pending,
  busy,
  feedbackDraft,
  onRetry,
  onDismiss,
  onFeedback,
  onIterate,
  review,
  session,
  onOpenProduct,
}: {
  ad: LibraryAd;
  now: number;
  pending: boolean;
  busy: boolean;
  feedbackDraft: string;
  onRetry: () => void;
  onDismiss: () => void;
  /** Sends the Feedback box to the agent with this ad attached (spec §2.2). */
  onFeedback?: (text: string) => void;
  onIterate?: () => void;
  review?: DrawerReview;
  session?: (ad: LibraryAd) => React.ReactNode;
  onOpenProduct?: () => void;
}) {
  const [detail, setDetail] = useState<AdDetail | null | undefined>(undefined);
  // What's drawn over the image (R6 §3.5). A placement warning opens on the band.
  const [overlay, setOverlay] = useState<Overlay>(ad.status === "ready" && ad.warning ? "band" : "off");
  const [acting, setActing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(feedbackDraft);
  // A version shown in the big image before restoring it (R6 §3.5).
  const [previewId, setPreviewId] = useState<string | null>(null);
  const seq = useRef(0);

  // Reload when the live row moves: a new version, a status change, approval.
  useEffect(() => {
    const n = ++seq.current;
    void loadAdDetail(ad.id).then((d) => {
      if (n === seq.current) setDetail(d);
    });
  }, [ad.id, ad.current_version_id, ad.status, ad.approved_version_id]);

  const running = isRunning(ad);
  const approved = !!ad.approved_version_id;
  const rejected = !!ad.rejected_at;
  const can = decisions(ad);
  const locked = approved || rejected || running || !!acting;
  const elapsed = formatElapsed(now - Date.parse(ad.status_changed_at));
  const current = detail?.versions.find((v) => v.id === ad.current_version_id) ?? null;
  const preview = previewId && previewId !== ad.current_version_id ? (detail?.versions.find((v) => v.id === previewId) ?? null) : null;
  const imageUrl = preview?.image_url ?? ad.image_url ?? current?.image_url ?? null;
  const approvedNo = detail?.versions.find((v) => v.id === ad.approved_version_id)?.version_no;
  const title = [detail?.productTitle, ad.angle && ANGLE_LABELS[ad.angle]].filter(Boolean).join(" · ") || "Ad";

  const act = async (key: string, fn: () => Promise<Result>) => {
    setActing(key);
    setError(null);
    const res = await fn();
    setActing(null);
    if (!res.ok) setError(res.error);
  };

  return (
    <>
      <div className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto p-4 pt-12 sm:p-6 sm:pt-12 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        {/* Image */}
        <div className="space-y-3">
          <div className="relative mx-auto aspect-[9/16] max-h-[70dvh] overflow-hidden rounded-lg border bg-muted">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL, full size
              <img
                src={imageUrl}
                alt={ad.headline ?? ""}
                className={cn("size-full object-cover transition-opacity", running && "opacity-50")}
              />
            ) : (
              <div className="flex size-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
                {running ? `Drawing the ad · ${elapsed}` : (ad.error ?? "No image yet.")}
              </div>
            )}
            {overlay === "band" && detail && <SafeBand band={detail.safeBand} />}
            {overlay === "story" && detail && <StoryPreview brand={detail.brand} />}
            {imageUrl && running && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="rounded-full bg-background/90 px-3 py-1 text-sm font-medium">
                  {ad.status === "checking_text" ? "Checking the text" : "Updating…"} {elapsed}
                </span>
              </div>
            )}
          </div>
          {preview && (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm shadow-card">
              <span className="font-medium">Viewing v{preview.version_no}</span>
              <Button
                size="xs"
                disabled={locked}
                onClick={() =>
                  void act(`restore:${preview.id}`, async () => {
                    const res = await restoreVersion(ad.id, preview.id);
                    if (res.ok) setPreviewId(null);
                    return res;
                  })
                }
              >
                {acting === `restore:${preview.id}` ? "Restoring…" : "Restore"}
              </Button>
              <Button size="xs" variant="ghost" onClick={() => setPreviewId(null)}>
                Back to current
              </Button>
            </div>
          )}
          {/* A review aid, kept quiet; Download sits with Approve. */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
            <OverlayPicker value={overlay} onChange={setOverlay} disabled={!imageUrl} />
            {!(ad.status === "ready" && ad.warning) && <SafeAreaHelp />}
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-5">
          <div className="space-y-1 pr-8">
            <h2 id="ad-drawer-title" className="text-base font-semibold">
              {title}
            </h2>
            {approved && (
              <Badge variant="ok">
                <Check aria-hidden /> Approved{approvedNo ? ` v${approvedNo}` : ""}
              </Badge>
            )}
            {rejected && <Badge variant="outline">Rejected</Badge>}
            {onOpenProduct && (
              <Button variant="link" size="sm" className="h-auto px-0" onClick={onOpenProduct}>
                Open product <ArrowRight aria-hidden />
              </Button>
            )}
            <p className="text-sm text-muted-foreground">
              {detail === undefined
                ? "Loading…"
                : current
                  ? `Version ${current.version_no} of ${detail?.versions.length ?? 1}`
                  : "Not drawn yet"}
            </p>
          </div>

          {/* Status banners */}
          {ad.status === "failed" && !rejected && (
            <div role="alert" className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <p>
                {imageUrl ? <span className="font-medium">Edit didn&apos;t work: </span> : null}
                {ad.error ?? "Something went wrong."}
                {imageUrl ? " The current image is unchanged." : ""}
              </p>
              <div className="flex gap-2">
                <Button size="sm" onClick={onRetry} disabled={pending}>
                  Retry
                </Button>
                {imageUrl && (
                  <Button size="sm" variant="outline" onClick={onDismiss} disabled={pending}>
                    Dismiss
                  </Button>
                )}
              </div>
            </div>
          )}
          {ad.status === "ready" && ad.warning && (
            <div className="space-y-2 rounded-lg bg-status-check/60 p-3 text-sm text-status-check-foreground">
              <p className="flex gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{ad.warning}</span>
              </p>
              {/* The problem, the fix and the check sit together (the image's own toggle stays for any ad). */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-6">
                {detail?.canFixText && (
                  <Button size="sm" variant="outline" disabled={locked} onClick={() => void act("fix", () => fixTextPlacement(ad.id))}>
                    Fix text placement
                  </Button>
                )}
                {imageUrl && (
                  <button
                    type="button"
                    aria-pressed={overlay === "band"}
                    onClick={() => setOverlay((o) => (o === "band" ? "off" : "band"))}
                    className="text-sm font-medium underline underline-offset-3 hover:no-underline"
                  >
                    {overlay === "band" ? "Hide safe area" : "Show safe area"}
                  </button>
                )}
                <SafeAreaHelp />
              </div>
            </div>
          )}

          {/* Direct edits */}
          {detail && current && (
            <div className="space-y-4">
              <FieldEdit
                key={`headline:${detail.headline}`}
                label="Headline"
                field="headline"
                initial={detail.headline}
                detail={detail}
                disabled={locked}
                readOnly={approved || rejected}
                applying={acting === "headline"}
                onApply={(v) => void act("headline", () => applyFieldEdit(ad.id, "headline", v))}
              />
              <FieldEdit
                key={`cta:${detail.cta}`}
                label="CTA"
                field="cta"
                initial={detail.cta}
                detail={detail}
                disabled={locked}
                readOnly={approved || rejected}
                applying={acting === "cta"}
                onApply={(v) => void act("cta", () => applyFieldEdit(ad.id, "cta", v))}
              />
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          {rejected ? (
            <p className="text-sm text-muted-foreground">Rejected. Restore it to make changes.</p>
          ) : session ? null : onIterate ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Opens this ad&apos;s campaign with the ad attached to the chat. Ask for a variation, or unapprove it first to
                change this one.
              </p>
              <Button size="sm" variant="outline" disabled={busy} onClick={onIterate}>
                <MessageCircle aria-hidden /> Iterate in chat
              </Button>
            </div>
          ) : (
          /* Feedback to the agent */
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const text = feedback.trim();
              if (!text) return;
              onFeedback?.(text);
              setFeedback("");
            }}
          >
            <label htmlFor="ad-feedback" className="text-sm font-medium">
              Feedback
            </label>
            <Textarea
              id="ad-feedback"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Tell the agent what to change"
              rows={3}
            />
            <Button type="submit" size="sm" variant="outline" disabled={busy || !feedback.trim()}>
              Send to the agent
            </Button>
          </form>
          )}

          {/* Versions: click one to look at it in the big image, then Restore (R6 §3.5). */}
        {detail && detail.versions.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Versions</h3>
            <ScrollArea className="w-full">
              <ul className="flex gap-2 pb-3">
                {detail.versions.map((v) => (
                  <VersionThumb
                    key={v.id}
                    v={v}
                    current={v.id === ad.current_version_id}
                    approved={v.id === ad.approved_version_id}
                    viewing={v.id === (preview?.id ?? ad.current_version_id)}
                    onView={() => setPreviewId(v.id === ad.current_version_id ? null : v.id)}
                  />
                ))}
              </ul>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
          </div>
        )}
        {detail === undefined && <div className="h-40 animate-pulse rounded-lg bg-muted" />}
        {session?.(ad)}
        </div>
      </div>

      {/* Approve sits in a footer that never scrolls away (R6 §2.4). */}
      {/* A failed first draw has no file, but can still be rejected from here. */}
      {(current || (review && (can.reject || can.restore))) && (
        // One row at any width: the note gives way (two lines at most), the buttons never wrap under it.
        // In the ~500 px drawer the note takes its own line; wider, it sits left of the buttons.
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-card/95 px-4 py-3 sm:px-6">
          {(running || approved || review) && (
            <p className={cn("line-clamp-2 min-w-0 basis-full text-xs text-muted-foreground @xl:basis-0 @xl:flex-1", !running && !approved && "hidden @xl:block")}>
              {running ? (
                "Updating… Approve waits until it's done."
              ) : approved ? (
                "Ready to run. Unapprove to change it."
              ) : (
                <>
                  <Kbd>←</Kbd> <Kbd>→</Kbd> move · <Kbd>U</Kbd> undo
                </>
              )}
            </p>
          )}
          {/* The current version's file, approved or not (single-ad counterpart of the library's .zip). */}
          {current && detail && (
            <Button variant="outline" className="shrink-0" asChild>
              <a href={downloadUrl(current.image_url, pngName(detail, current))} download>
                <Download aria-hidden /> <span className="sr-only sm:not-sr-only">Download </span>PNG
              </a>
            </Button>
          )}
          {review && rejected ? (
            <Button variant="outline" className="shrink-0" disabled={pending} onClick={review.onRestore}>
              <RotateCcw aria-hidden /> Restore
            </Button>
          ) : review && !approved ? (
            <>
              <Button variant="outline" className="shrink-0" disabled={pending || !can.reject} onClick={review.onReject}>
                <X aria-hidden /> Reject <Kbd className="hidden sm:inline-flex">X</Kbd>
              </Button>
              <Button size="pill" className="shrink-0" disabled={pending || locked || !can.approve} onClick={review.onApprove}>
                <Check aria-hidden /> Approve <Kbd className="hidden bg-background/20 text-background sm:inline-flex">A</Kbd>
              </Button>
            </>
          ) : approved ? (
            <Button variant="outline" className="shrink-0" disabled={!!acting} onClick={() => void act("unapprove", () => unapproveAd(ad.id))}>
              <Lock aria-hidden /> Unapprove to edit
            </Button>
          ) : (
            <Button size="pill" className="shrink-0" disabled={locked || ad.status !== "ready"} onClick={() => void act("approve", () => approveAd(ad.id))}>
              <Check aria-hidden /> Approve
            </Button>
          )}
        </footer>
      )}
    </>
  );
}

function FieldEdit({
  label,
  field,
  initial,
  detail,
  disabled,
  readOnly,
  applying,
  onApply,
}: {
  label: string;
  field: "headline" | "cta";
  initial: string;
  detail: AdDetail;
  disabled: boolean;
  /** Approved: shown with a lock, not editable (R6 §2.4). */
  readOnly: boolean;
  applying: boolean;
  onApply: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const changed = value.trim() !== initial;
  const problem = changed ? checkBriefFields({ headline: detail.headline, cta: detail.cta, scene: "-", [field]: value }, detail.avoid)[field] : undefined;
  const id = `ad-${field}`;
  return (
    <form
      className="space-y-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && !problem) onApply(value);
      }}
    >
      <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium">
        {label}
        {readOnly && <Lock className="size-3 text-muted-foreground" aria-label="Locked while approved" />}
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          readOnly={readOnly}
          disabled={disabled && !readOnly}
          className={cn(readOnly && "bg-muted text-muted-foreground")}
          aria-invalid={!!problem}
        />
        {!readOnly && (
          <Button type="submit" size="sm" disabled={disabled || !changed || !!problem}>
            {applying ? "Starting…" : "Apply"}
          </Button>
        )}
      </div>
      {problem && <p className="text-xs text-destructive">{problem}</p>}
    </form>
  );
}

const KIND = {
  generate: { label: "Generated", Icon: Sparkles },
  edit: { label: "Edit", Icon: PencilLine },
  regenerate: { label: "Regenerated", Icon: RefreshCw },
} as const;

/** A 56×100 thumbnail; the tooltip says what changed (the feedback behind it). */
function VersionThumb({
  v,
  current,
  approved,
  viewing,
  onView,
}: {
  v: AdVersionItem;
  current: boolean;
  approved: boolean;
  /** Shown in the big image right now. */
  viewing: boolean;
  onView: () => void;
}) {
  const { label: kind, Icon } = KIND[v.kind];
  const label = v.label ? `${kind}: ${v.label.replace(/^Change only /, "")}` : kind;
  return (
    <li className="shrink-0">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onView}
            aria-pressed={viewing}
            aria-label={`v${v.version_no}${current ? " (current)" : ""}${approved ? " (approved)" : ""}. ${label}`}
            className={cn(
              "relative block h-[100px] w-14 overflow-hidden rounded-md border outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              viewing && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL */}
            <img src={v.image_url} alt="" className="size-full object-cover" loading="lazy" />
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/55 px-1 py-0.5 text-[10px] font-semibold text-white">
              v{v.version_no}
              <Icon className="size-2.5" aria-hidden />
            </span>
            {approved && (
              <span className="absolute top-1 right-1 rounded-full bg-status-ok p-0.5 text-status-ok-foreground">
                <Check className="size-2.5" aria-hidden />
              </span>
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-60">
          {current ? "Current · " : ""}
          {label}
        </TooltipContent>
      </Tooltip>
    </li>
  );
}

/** Shades what Instagram's top bar, bottom buttons and side margins cover (spec §6.3). */
function SafeBand({ band }: { band: AdDetail["safeBand"] }) {
  const pct = (n: number) => `${n * 100}%`;
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div className="absolute inset-x-0 top-0 bg-black/45" style={{ height: pct(band.top) }} />
      <div className="absolute inset-x-0 bottom-0 bg-black/45" style={{ height: pct(band.bottom) }} />
      <div className="absolute left-0 bg-black/45" style={{ top: pct(band.top), bottom: pct(band.bottom), width: pct(band.side) }} />
      <div className="absolute right-0 bg-black/45" style={{ top: pct(band.top), bottom: pct(band.bottom), width: pct(band.side) }} />
      {/* The Reels side buttons cover the low right corner of the band too (spec §6.3). */}
      <div
        className="absolute bg-black/45"
        style={{ top: pct(band.rail.y), bottom: pct(band.bottom), left: pct(band.rail.x), right: pct(band.side) }}
      />
      <div
        className="absolute border-2 border-dashed border-white"
        style={{ top: pct(band.top), height: pct(band.rail.y - band.top), left: pct(band.side), right: pct(band.side), borderBottom: 0 }}
      />
      <div
        className="absolute border-2 border-t-0 border-dashed border-white"
        style={{ top: pct(band.rail.y), bottom: pct(band.bottom), left: pct(band.side), right: pct(1 - band.rail.x) }}
      />
    </div>
  );
}

type Overlay = "off" | "band" | "story";

/** Off · Safe area · Story preview: quiet text options under the image. */
function OverlayPicker({ value, onChange, disabled }: { value: Overlay; onChange: (v: Overlay) => void; disabled: boolean }) {
  const options: { key: Overlay; label: string }[] = [
    { key: "off", label: "Off" },
    { key: "band", label: "Safe area" },
    { key: "story", label: "Story preview" },
  ];
  return (
    <span role="group" aria-label="Show over the ad" className="inline-flex items-center gap-1 text-muted-foreground">
      {options.map((o, i) => (
        <span key={o.key} className="inline-flex items-center gap-1">
          {i > 0 && <span aria-hidden>·</span>}
          <button
            type="button"
            aria-pressed={value === o.key}
            disabled={disabled}
            onClick={() => onChange(o.key)}
            className="rounded px-1 hover:text-foreground disabled:pointer-events-none disabled:opacity-50 aria-pressed:font-semibold aria-pressed:text-foreground"
          >
            {o.label}
          </button>
        </span>
      ))}
    </span>
  );
}

/**
 * A schematic of a Stories ad's chrome (R6 §3.5): progress bars, the brand
 * with "Sponsored", the side buttons and a CTA pill. Divs and lucide icons,
 * no platform marks: it shows roughly what covers the ad, not a copy of
 * Instagram.
 */
function StoryPreview({ brand }: { brand: AdDetail["brand"] }) {
  return (
    <div className="pointer-events-none absolute inset-0 text-white" aria-hidden>
      <div className="absolute inset-x-0 top-0 h-[16%] bg-gradient-to-b from-black/55 to-transparent" />
      <div className="absolute inset-x-[3%] top-[1.2%] flex gap-1">
        {[1, 0.4, 0].map((fill, i) => (
          <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/40">
            <span className="block h-full rounded-full bg-white" style={{ width: `${fill * 100}%` }} />
          </span>
        ))}
      </div>
      <div className="absolute inset-x-[3%] top-[3%] flex items-center gap-2 text-[11px] leading-tight">
        <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/70 bg-white text-[11px] font-bold text-neutral-900">
          {brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote store image
            <img src={brand.logoUrl} alt="" className="size-full object-contain" />
          ) : (
            brand.name.slice(0, 1).toUpperCase()
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold">{brand.name}</span>
          <span className="block text-[10px] opacity-80">Sponsored</span>
        </span>
        <MoreHorizontal className="ml-auto size-4 shrink-0" />
        <X className="size-4 shrink-0" />
      </div>

      <div className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-black/60 to-transparent" />
      {/* The side buttons, where the safe area's rail keeps text clear (spec §6.3). */}
      <div className="absolute right-[5%] bottom-[16%] flex flex-col items-center gap-4 [&_svg]:size-5">
        <Heart />
        <MessageCircle />
        <Send />
      </div>
      <div className="absolute inset-x-[6%] bottom-[5%] flex justify-center">
        <span className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-neutral-900 shadow">
          {brand.defaultCta || "Learn more"}
        </span>
      </div>
    </div>
  );
}


/** Supabase Storage sends `Content-Disposition: attachment` with `?download=`. */
function downloadUrl(url: string, name: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}download=${encodeURIComponent(name)}`;
}

function pngName(d: AdDetail, v: AdVersionItem): string {
  return [d.productHandle, d.angle, `v${v.version_no}`].filter(Boolean).join("-") + ".png";
}

function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Opens the safe-area explainer (/safe-area) in a new tab, so the drawer keeps its state. */
function SafeAreaHelp() {
  return (
    <a
      href="/safe-area"
      target="_blank"
      rel="noopener"
      className="inline-flex items-center gap-1 text-sm text-muted-foreground underline underline-offset-3 hover:text-foreground"
    >
      <HelpCircle className="size-3.5" aria-hidden /> What&apos;s the safe area?
    </a>
  );
}
