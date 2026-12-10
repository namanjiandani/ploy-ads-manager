"use client";

import { AlertTriangle, ArrowRight, Check, ChevronLeft, ChevronRight, Columns2, Download, Heart, HelpCircle, ImageIcon, Lock, MessageCircle, MoreHorizontal, PencilLine, RefreshCw, RotateCcw, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  applyFieldEdit,
  approveAd,
  changeAdPhoto,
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ANGLE_LABELS, checkBriefFields } from "@/lib/briefs/rules";
import { PhotoPicker } from "@/components/workspace/photo-picker";
import { NEW_PHOTO_LABEL, type AdDetail, type AdVersionItem } from "@/lib/jobs/detail-types";
import type { LibraryAd } from "@/lib/jobs/library-types";
import { cn } from "@/lib/utils";
import { isRunning } from "./ad-card";

type Result = { ok: true } | { ok: false; error: string };

/** R8 D3: deciding from the drawer, with keys across the grid it was opened from. */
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

/** What the drawer hands its chat (R10 D2): the versions to link edits to, and a way to show one. */
export type DrawerChat = {
  /** Undefined while loading. */
  versions: AdVersionItem[] | undefined;
  /** Shows a version in the big image (the current one: back to current). */
  onViewVersion: (versionId: string) => void;
  /** Bumped by Edit again: the chat's input takes the cursor once it unlocks. */
  focusKey: number;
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

/** Tailwind's `lg`: from here the drawer is the two-column studio. */
const WIDE = "(min-width: 64rem)";

function useWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

/**
 * The ad drawer (spec §1.7). From `lg` it is a ~920 px studio: the 9:16
 * preview pinned on the left with its overlays and versions, and on the
 * right the title bar, Headline and CTA, "Agent" and the decision
 * footer. Narrower it is one column (about 500 px from md, full screen on a
 * phone). Esc closes it. `ad` is the live row (Realtime), so status, current
 * version and approval update here as they change; the rest is loaded and
 * reloaded whenever one of those moves.
 */
export function AdDrawer({
  ad,
  open,
  now,
  pending,
  onClose,
  onRetry,
  onDismiss,
  review,
  session,
  onOpenProduct,
}: {
  ad: LibraryAd | null;
  open: boolean;
  now: number;
  /** A Retry or Dismiss for this ad is on its way. */
  pending: boolean;
  onClose: () => void;
  onRetry: () => void;
  onDismiss: () => void;
  review?: DrawerReview;
  /** R10 D2: "Agent". Rendered per ad. */
  session: (ad: LibraryAd, chat: DrawerChat) => React.ReactNode;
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
    <>
      {/* From md the page shows beside the drawer: a scrim keeps only the drawer in focus. */}
      <div
        aria-hidden
        onClick={onClose}
        className="fixed inset-0 z-40 hidden animate-in bg-foreground/25 backdrop-blur-[2px] duration-200 fade-in-0 md:block"
      />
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
          if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
          // E or /: into the chat's input, when there is one to type in.
          if (e.key === "/" || e.key.toLowerCase() === "e") {
            const input = ref.current?.querySelector<HTMLTextAreaElement>("textarea[data-chat-input]");
            if (input && !input.disabled) {
              e.preventDefault();
              input.focus();
            }
            return;
          }
          // R8 D3: A approves, X rejects, U undoes, ←/→ move. Shown beside the buttons.
          if (!review || !ad || pending) return;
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
          // About 500 px at the right from md, the 920 px studio from lg; full screen on a phone.
          "md:left-auto md:w-[500px] md:border-l md:shadow-[-8px_0_24px_-12px_rgb(33_33_33/0.18)] lg:w-[920px]",
        )}
      >
        {ad && (
          <DrawerBody
            key={ad.id}
            ad={ad}
            now={now}
            pending={pending}
            onClose={onClose}
            onRetry={onRetry}
            onDismiss={onDismiss}
            review={review}
            session={session}
            onOpenProduct={onOpenProduct}
          />
        )}
      </div>
    </>
  );
}

function DrawerBody({
  ad,
  now,
  pending,
  onClose,
  onRetry,
  onDismiss,
  review,
  session,
  onOpenProduct,
}: {
  ad: LibraryAd;
  now: number;
  pending: boolean;
  onClose: () => void;
  onRetry: () => void;
  onDismiss: () => void;
  review?: DrawerReview;
  session: (ad: LibraryAd, chat: DrawerChat) => React.ReactNode;
  onOpenProduct?: () => void;
}) {
  const wide = useWide();
  const [detail, setDetail] = useState<AdDetail | null | undefined>(undefined);
  // What's drawn over the image (R6 §3.5). A placement warning opens on the band.
  const [overlay, setOverlay] = useState<Overlay>(ad.status === "ready" && ad.warning ? "band" : "off");
  const [acting, setActing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A non-blocking note after an action that worked (a Change photo whose scene refit missed).
  const [note, setNote] = useState<string | null>(null);
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  // A version shown in the big image before restoring it (R6 §3.5).
  const [previewId, setPreviewId] = useState<string | null>(null);
  // The current version when the preview opened: a newer one landing meanwhile is called out.
  const [seenCurrentId, setSeenCurrentId] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState(0);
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
  // The version just before the one in the big image, for hold-to-compare.
  const shownNo = (preview ?? current)?.version_no;
  const previous =
    shownNo === undefined
      ? null
      : (detail?.versions.filter((v) => v.version_no < shownNo).sort((a, b) => b.version_no - a.version_no)[0] ?? null);
  const view = (id: string) => {
    setPreviewId(id === ad.current_version_id ? null : id);
    setSeenCurrentId(ad.current_version_id);
  };
  // A version landed while an older one was on show.
  const landed = preview && current && seenCurrentId !== ad.current_version_id ? current : null;
  const approvedNo = detail?.versions.find((v) => v.id === ad.approved_version_id)?.version_no;
  const title = [detail?.productTitle, ad.angle && ANGLE_LABELS[ad.angle]].filter(Boolean).join(" · ") || "Ad";

  const act = async (key: string, fn: () => Promise<Result & { note?: string }>) => {
    setActing(key);
    setError(null);
    setNote(null);
    const res = await fn();
    setActing(null);
    if (!res.ok) setError(res.error);
    else if (res.note) setNote(res.note);
  };

  // Opaque, with a border, so nothing scrolls under it.
  const topBar = (
    <div className="z-10 flex shrink-0 items-center gap-1 border-b bg-background py-2 pr-3 pl-4">
      <h2 id="ad-drawer-title" className="min-w-0 flex-1 truncate text-sm font-semibold">
        {detail === undefined ? "Loading…" : title}
      </h2>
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
      <Button size="icon-sm" variant="ghost" onClick={onClose} aria-label="Close" title="Close (Esc)">
        <X aria-hidden />
      </Button>
    </div>
  );

  const previewPane = (
    <div className={cn("flex flex-col gap-3", wide && "min-h-0 flex-1")}>
      {/* Wide: the image takes the column's height (a size container), capped by its width. */}
      <div className={cn(wide && "flex min-h-0 flex-1 items-center justify-center [container-type:size]")}>
        <div
          id="ad-drawer-image"
          className={cn(
            "relative overflow-hidden rounded-lg border bg-muted",
            wide ? "aspect-[9/16] h-[min(100cqh,calc(100cqw*16/9))]" : "mx-auto aspect-[9/16] max-h-[70dvh]",
          )}
        >
          <AdImage
            ad={ad}
            imageUrl={imageUrl}
            previous={previous}
            running={running}
            elapsed={elapsed}
            overlay={overlay}
            detail={detail}
          />
        </div>
      </div>
      {preview && (
        <div className="flex flex-wrap items-center justify-center gap-2 self-center rounded-full border bg-card px-3 py-1.5 text-sm shadow-card">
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
          {landed ? (
            <Button size="xs" variant="outline" onClick={() => setPreviewId(null)}>
              v{landed.version_no} is ready · View
            </Button>
          ) : (
            <Button size="xs" variant="ghost" onClick={() => setPreviewId(null)}>
              Back to current
            </Button>
          )}
        </div>
      )}
      {/* A review aid, kept quiet; Download sits with Approve. */}
      <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
        <OverlayPicker value={overlay} onChange={setOverlay} disabled={!imageUrl} instagram={detail?.placement === "instagram"} />
        {!(ad.status === "ready" && ad.warning) && detail?.placement === "instagram" && <SafeAreaHelp />}
      </div>
    </div>
  );

  // Versions: click one to look at it in the big image, then Restore (R6 §3.5).
  const versions =
    detail && detail.versions.length > 0 ? (
      <div className="shrink-0 space-y-2">
        <h3 className="text-sm font-medium">Versions</h3>
        <ScrollArea className="w-full">
          <ul className="flex gap-2 p-1 pb-3">
            {detail.versions.map((v) => (
              <VersionThumb
                key={v.id}
                v={v}
                current={v.id === ad.current_version_id}
                approved={v.id === ad.approved_version_id}
                viewing={v.id === (preview?.id ?? ad.current_version_id)}
                onView={() => view(v.id)}
              />
            ))}
          </ul>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    ) : detail === undefined ? (
      <div className="h-28 shrink-0 animate-pulse rounded-lg bg-muted" />
    ) : null;

  const info = (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        {approved && (
          <Badge variant="ok">
            <Check aria-hidden /> Approved{approvedNo ? ` v${approvedNo}` : ""}
          </Badge>
        )}
        {rejected && <Badge variant="outline">Rejected</Badge>}
        <span>
          {detail === undefined ? "Loading…" : current ? `Version ${current.version_no} of ${detail?.versions.length ?? 1}` : "Not drawn yet"}
        </span>
        {onOpenProduct && (
          <Button variant="link" size="sm" className="h-auto px-0" onClick={onOpenProduct}>
            Open product <ArrowRight aria-hidden />
          </Button>
        )}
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
            {detail?.placement === "instagram" && <SafeAreaHelp />}
          </div>
        </div>
      )}

      {/* Direct edits */}
      {detail && current && (
        <div className="space-y-2">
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
          {/* Change photo (#267): the scene is refit to the picked photo and a new version drawn from it. */}
          <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-2">
            <span className="flex items-center gap-1 text-sm font-medium">
              Photo
              {(approved || rejected) && <Lock className="size-3 text-muted-foreground" aria-label="Locked while approved" />}
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <div className="size-9 shrink-0 overflow-hidden rounded-md border bg-muted">
                {detail.photoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN
                  <img src={detail.photoUrl} alt="The product photo this ad is drawn from" className="size-full object-cover" />
                )}
              </div>
              <span className="truncate text-xs text-muted-foreground">
                {detail.photos.length > 1 ? "A new photo draws a new version (1 image)" : "The product has one photo"}
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={locked || detail.photos.length < 2}
              onClick={() => setChoosingPhoto(true)}
            >
              <ImageIcon aria-hidden /> {acting === "photo" ? "Starting…" : "Change photo"}
            </Button>
          </div>
          <PhotoPicker
            open={choosingPhoto}
            onOpenChange={setChoosingPhoto}
            images={detail.photos}
            current={detail.photoUrl}
            description="A new version is drawn from this photo, with the scene rewritten to fit it. It uses 1 image of today's limit; the current version stays in the history."
            onPick={(url) => void act("photo", () => changeAdPhoto(ad.id, url))}
          />
        </div>
      )}

      {note && <p className="text-sm text-status-check-foreground">{note}</p>}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {rejected && <p className="text-sm text-muted-foreground">Rejected. Restore it to make changes.</p>}
    </>
  );

  // Approve sits in a footer that never scrolls away (R6 §2.4).
  // A failed first draw has no file, but can still be rejected from here.
  const footer = (current || (review && (can.reject || can.restore))) && (
    // One row at any width: the note gives way (two lines at most), the buttons never wrap under it.
    // In the ~500 px drawer the note takes its own line; wider, it sits left of the buttons.
    <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-card px-4 py-3 sm:px-5">
      {(running || approved || review) && (
        <p className={cn("line-clamp-2 min-w-0 basis-full text-xs text-muted-foreground @xl:basis-0 @xl:flex-1", !running && !approved && "hidden @xl:block")}>
          {running ? (
            "Updating… Approve waits until it's done."
          ) : approved ? (
            "Ready to run."
          ) : (
            <>
              <Kbd>←</Kbd> <Kbd>→</Kbd> move · <Kbd>U</Kbd> undo · <Kbd>E</Kbd> chat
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
        <Button
          variant="outline"
          className="shrink-0"
          disabled={!!acting}
          title="Unapproves it, then puts the cursor in the chat"
          onClick={() =>
            void act("unapprove", async () => {
              const res = await unapproveAd(ad.id);
              if (res.ok) setFocusKey((k) => k + 1);
              return res;
            })
          }
        >
          <PencilLine aria-hidden /> Edit again
        </Button>
      ) : (
        <Button size="pill" className="shrink-0" disabled={locked || ad.status !== "ready"} onClick={() => void act("approve", () => approveAd(ad.id))}>
          <Check aria-hidden /> Approve
        </Button>
      )}
    </footer>
  );

  const chat = session(ad, {
    versions: detail?.versions,
    onViewVersion: (id) => {
      view(id);
      // One column: the image may be scrolled away above the chat.
      if (!wide) document.getElementById("ad-drawer-image")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    },
    focusKey,
  });
  // Approved or rejected, the chat folds to its header: no space held for it.
  const chatBox = approved || rejected ? "flex flex-col" : "flex min-h-[280px] flex-1 flex-col";

  if (wide) {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-[400px_minmax(0,1fr)]">
        {/* Pinned: the preview stays in view while editing or chatting. */}
        <aside aria-label="Preview" className="flex min-h-0 flex-col gap-4 border-r bg-muted/40 p-5">
          {previewPane}
          {versions}
        </aside>
        {/* Its own container: the footer's note fits by this column's width, not the drawer's. */}
        <div className="@container flex min-h-0 flex-col">
          {topBar}
          {/* Only the chat scrolls when everything fits; the rest scrolls only if it must. */}
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
            {info}
            <div className={chatBox}>{chat}</div>
          </div>
          {footer}
        </div>
      </div>
    );
  }
  return (
    <>
      {topBar}
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
        {previewPane}
        {info}
        {versions}
        {chat}
      </div>
      {footer}
    </>
  );
}

/**
 * The big image with its overlays. With an earlier version, "Hold to
 * compare" shows that version while pressed (pointer, or Space / Enter on
 * the focused button), to check an edit before approving.
 */
function AdImage({
  ad,
  imageUrl,
  previous,
  running,
  elapsed,
  overlay,
  detail,
}: {
  ad: LibraryAd;
  imageUrl: string | null;
  previous: AdVersionItem | null;
  running: boolean;
  elapsed: string;
  overlay: Overlay;
  detail: AdDetail | null | undefined;
}) {
  const [comparing, setComparing] = useState(false);
  const shown = comparing && previous ? previous.image_url : imageUrl;
  const hold = (on: boolean) => () => setComparing(on);
  return (
    <>
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL, full size
        <img src={shown} alt={ad.headline ?? ""} className="size-full object-cover" />
      ) : (
        <div className={cn("flex size-full items-center justify-center p-6 text-center text-sm text-muted-foreground", running && "sweep")}>
          {running ? (
            <span className="rounded-full bg-card/95 px-3 py-1 font-medium text-foreground tabular-nums shadow-card">Drawing the ad · {elapsed}</span>
          ) : (
            (ad.error ?? "No image yet.")
          )}
        </div>
      )}
      {!comparing && overlay === "band" && detail && <SafeBand band={detail.safeBand} />}
      {!comparing && overlay === "story" && detail?.placement === "instagram" && <StoryPreview brand={detail.brand} />}
      {imageUrl && running && !comparing && (
        // Same as the card's: a sweep while drawing, a light veil while checking the text.
        <div className={cn("absolute inset-0 flex items-center justify-center", ad.status === "checking_text" ? "bg-background/30" : "sweep bg-background/50")}>
          <span className="rounded-full bg-card/95 px-3 py-1 text-sm font-medium tabular-nums shadow-card">
            {ad.status === "checking_text" ? "Checking the text" : "Updating…"} {elapsed}
          </span>
        </div>
      )}
      {comparing && previous && (
        <span className="absolute top-2 left-2 rounded-full bg-black/65 px-2 py-0.5 text-xs font-semibold text-white">v{previous.version_no} · before</span>
      )}
      {previous && imageUrl && (
        <button
          type="button"
          aria-pressed={comparing}
          aria-label={`Hold to compare with v${previous.version_no}`}
          title={`Hold to see v${previous.version_no}`}
          onPointerDown={hold(true)}
          onPointerUp={hold(false)}
          onPointerLeave={hold(false)}
          onPointerCancel={hold(false)}
          onBlur={hold(false)}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              setComparing(true);
            }
          }}
          onKeyUp={(e) => (e.key === " " || e.key === "Enter") && setComparing(false)}
          className="absolute right-2 bottom-2 inline-flex touch-none items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs font-medium shadow-card select-none hover:bg-background aria-pressed:bg-foreground aria-pressed:text-background"
        >
          <Columns2 className="size-3.5" aria-hidden /> Hold to compare
        </button>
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
  // One compact row: label, field, Apply.
  return (
    <form
      className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && !problem) onApply(value);
      }}
    >
      <label htmlFor={id} className="flex items-center gap-1 text-sm font-medium">
        {label}
        {readOnly && <Lock className="size-3 text-muted-foreground" aria-label="Locked while approved" />}
      </label>
      <Input
        id={id}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        readOnly={readOnly}
        disabled={disabled && !readOnly}
        className={cn("h-8", readOnly && "bg-muted text-muted-foreground")}
        aria-invalid={!!problem}
      />
      {readOnly ? (
        <span />
      ) : (
        <Button type="submit" size="sm" variant={changed && !problem ? "default" : "outline"} disabled={disabled || !changed || !!problem}>
          {applying ? "Starting…" : "Apply"}
        </Button>
      )}
      {problem && <p className="col-span-2 col-start-2 text-xs text-destructive">{problem}</p>}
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
  const photo = v.kind === "regenerate" && v.label === NEW_PHOTO_LABEL;
  const { label: kind, Icon } = photo ? { label: NEW_PHOTO_LABEL, Icon: ImageIcon } : KIND[v.kind];
  const label = v.label && !photo ? `${kind}: ${v.label.replace(/^Change only /, "")}` : kind;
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

/**
 * Shades what the ad's placement keeps text out of (spec §6.3): for a
 * website ad a clean 6% margin on every side; for an Instagram ad the top
 * bar, the bottom buttons, the side margins and the Reels button rail.
 */
function SafeBand({ band }: { band: AdDetail["safeBand"] }) {
  const pct = (n: number) => `${n * 100}%`;
  const rail = band.rail;
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div className="absolute inset-x-0 top-0 bg-black/45" style={{ height: pct(band.top) }} />
      <div className="absolute inset-x-0 bottom-0 bg-black/45" style={{ height: pct(band.bottom) }} />
      <div className="absolute left-0 bg-black/45" style={{ top: pct(band.top), bottom: pct(band.bottom), width: pct(band.side) }} />
      <div className="absolute right-0 bg-black/45" style={{ top: pct(band.top), bottom: pct(band.bottom), width: pct(band.side) }} />
      {rail ? (
        <>
          {/* The Reels side buttons cover the low right corner of the band too (spec §6.3). */}
          <div className="absolute bg-black/45" style={{ top: pct(rail.y), bottom: pct(band.bottom), left: pct(rail.x), right: pct(band.side) }} />
          <div
            className="absolute border-2 border-dashed border-white"
            style={{ top: pct(band.top), height: pct(rail.y - band.top), left: pct(band.side), right: pct(band.side), borderBottom: 0 }}
          />
          <div
            className="absolute border-2 border-t-0 border-dashed border-white"
            style={{ top: pct(rail.y), bottom: pct(band.bottom), left: pct(band.side), right: pct(1 - rail.x) }}
          />
        </>
      ) : (
        <div
          className="absolute border-2 border-dashed border-white"
          style={{ top: pct(band.top), bottom: pct(band.bottom), left: pct(band.side), right: pct(band.side) }}
        />
      )}
    </div>
  );
}

type Overlay = "off" | "band" | "story";

/** Off · Safe area (· Story preview, Instagram ads only): quiet text options under the image. */
function OverlayPicker({ value, onChange, disabled, instagram }: { value: Overlay; onChange: (v: Overlay) => void; disabled: boolean; instagram: boolean }) {
  const options: { key: Overlay; label: string }[] = [
    { key: "off", label: "Off" },
    { key: "band", label: instagram ? "Safe area" : "Margins" },
    ...(instagram ? [{ key: "story" as const, label: "Story preview" }] : []),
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
