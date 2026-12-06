"use client";

import { AlertTriangle, Check, Download, Eye, EyeOff, HelpCircle, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  applyFieldEdit,
  approveAd,
  fixTextPlacement,
  loadAdDetail,
  restoreVersion,
  unapproveAd,
} from "@/app/brands/[brandId]/ad-detail-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ANGLE_LABELS, checkBriefFields } from "@/lib/briefs/rules";
import type { AdDetail, AdVersionItem } from "@/lib/jobs/detail-types";
import type { LibraryAd } from "@/lib/jobs/library-types";
import { cn } from "@/lib/utils";
import { isRunning } from "./ad-card";

type Result = { ok: true } | { ok: false; error: string };

/**
 * The ad drawer (spec §1.7): a side sheet on a wide screen, full screen on a
 * phone. `ad` is the library's live row (Realtime), so status, current
 * version and approval update here as they change; the rest is loaded and
 * reloaded whenever one of those moves.
 */
export function AdDrawer({
  ad,
  open,
  now,
  pending,
  busy,
  feedbackDraft,
  onClose,
  onRetry,
  onDismiss,
  onFeedback,
}: {
  ad: LibraryAd | null;
  open: boolean;
  now: number;
  /** A Retry or Dismiss for this ad is on its way. */
  pending: boolean;
  /** The agent is answering: the feedback box waits. */
  busy: boolean;
  /** Prefilled feedback, e.g. from Rewrite brief. */
  feedbackDraft: string;
  onClose: () => void;
  onRetry: () => void;
  onDismiss: () => void;
  /** Sends the Feedback box to the agent with this ad attached (spec §2.2). */
  onFeedback: (text: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className={cn(
          "top-0 right-0 left-auto h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 gap-0 overflow-y-auto rounded-none p-0",
          "sm:max-w-4xl sm:rounded-l-xl data-open:zoom-in-100 data-closed:zoom-out-100",
        )}
      >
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
          />
        )}
      </DialogContent>
    </Dialog>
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
}: {
  ad: LibraryAd;
  now: number;
  pending: boolean;
  busy: boolean;
  feedbackDraft: string;
  onRetry: () => void;
  onDismiss: () => void;
  /** Sends the Feedback box to the agent with this ad attached (spec §2.2). */
  onFeedback: (text: string) => void;
}) {
  const [detail, setDetail] = useState<AdDetail | null | undefined>(undefined);
  const [showBand, setShowBand] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(feedbackDraft);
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
  const locked = approved || running || !!acting;
  const elapsed = formatElapsed(now - Date.parse(ad.status_changed_at));
  const current = detail?.versions.find((v) => v.id === ad.current_version_id) ?? null;
  const imageUrl = ad.image_url ?? current?.image_url ?? null;
  const title = [detail?.productTitle, ad.angle && ANGLE_LABELS[ad.angle]].filter(Boolean).join(" · ") || "Ad";

  const act = async (key: string, fn: () => Promise<Result>) => {
    setActing(key);
    setError(null);
    const res = await fn();
    setActing(null);
    if (!res.ok) setError(res.error);
  };

  return (
    <div className="grid min-h-full gap-6 p-4 pt-12 sm:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] sm:p-6 sm:pt-12">
      {/* Image */}
      <div className="space-y-3">
        <div className="relative mx-auto aspect-[9/16] max-h-[78dvh] overflow-hidden rounded-lg border bg-muted">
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
          {showBand && detail && <SafeBand band={detail.safeBand} />}
          {imageUrl && running && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="rounded-full bg-background/90 px-3 py-1 text-sm font-medium">
                {ad.status === "checking_text" ? "Checking the text" : "Updating…"} {elapsed}
              </span>
            </div>
          )}
          {approved && (
            <span className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white">
              <Check className="size-3" aria-hidden /> Approved
            </span>
          )}
        </div>
        {/* A review aid, kept quiet; Download sits with Approve. */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm">
          <button
            type="button"
            aria-pressed={showBand}
            onClick={() => setShowBand((s) => !s)}
            disabled={!imageUrl}
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
          >
            {showBand ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
            {showBand ? "Hide safe area" : "Show safe area"}
          </button>
          {!(ad.status === "ready" && ad.warning) && <SafeAreaHelp />}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-5">
        <div className="space-y-1 pr-8">
          <DialogTitle className="text-base font-semibold">{title}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {detail === undefined
              ? "Loading…"
              : current
                ? `Version ${current.version_no} of ${detail?.versions.length ?? 1}`
                : "Not drawn yet"}
          </DialogDescription>
        </div>

        {/* Status banners */}
        {ad.status === "failed" && (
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
          <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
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
                  aria-pressed={showBand}
                  onClick={() => setShowBand((s) => !s)}
                  className="text-sm font-medium underline underline-offset-3 hover:no-underline"
                >
                  {showBand ? "Hide safe area" : "Show safe area"}
                </button>
              )}
              <SafeAreaHelp />
            </div>
          </div>
        )}
        {approved && (
          <p className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3 text-sm">
            <Lock className="size-4 shrink-0" aria-hidden /> Approved. Unapprove to make changes.
          </p>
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

        {/* Approve */}
        {current && (
          <div>
            <div className="flex flex-wrap gap-2">
              {approved ? (
                <Button variant="outline" disabled={!!acting} onClick={() => void act("unapprove", () => unapproveAd(ad.id))}>
                  Unapprove
                </Button>
              ) : (
                <Button disabled={locked || ad.status !== "ready"} onClick={() => void act("approve", () => approveAd(ad.id))}>
                  <Check aria-hidden /> Approve
                </Button>
              )}
              {/* The current version's file, approved or not (single-ad counterpart of the library's .zip). */}
              <Button variant="outline" asChild>
                <a href={downloadUrl(current.image_url, pngName(detail!, current))} download>
                  <Download aria-hidden /> Download PNG
                </a>
              </Button>
            </div>
            {running && <p className="mt-1 text-xs text-muted-foreground">Updating… Edits, Restore and Approve wait until it&apos;s done.</p>}
          </div>
        )}

        {/* Feedback to the agent */}
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const text = feedback.trim();
            if (!text) return;
            onFeedback(text);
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

        {/* Versions */}
        {detail && detail.versions.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Versions</h3>
            <ul className="flex gap-3 overflow-x-auto pb-2">
              {detail.versions.map((v) => (
                <VersionThumb
                  key={v.id}
                  v={v}
                  current={v.id === ad.current_version_id}
                  approved={v.id === ad.approved_version_id}
                  disabled={locked}
                  restoring={acting === `restore:${v.id}`}
                  onRestore={() => void act(`restore:${v.id}`, () => restoreVersion(ad.id, v.id))}
                />
              ))}
            </ul>
          </div>
        )}
        {detail === undefined && <div className="h-40 animate-pulse rounded-lg bg-muted" />}
      </div>
    </div>
  );
}

function FieldEdit({
  label,
  field,
  initial,
  detail,
  disabled,
  applying,
  onApply,
}: {
  label: string;
  field: "headline" | "cta";
  initial: string;
  detail: AdDetail;
  disabled: boolean;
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
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex gap-2">
        <Input id={id} value={value} onChange={(e) => setValue(e.target.value)} disabled={disabled} aria-invalid={!!problem} />
        <Button type="submit" size="sm" disabled={disabled || !changed || !!problem}>
          {applying ? "Starting…" : "Apply"}
        </Button>
      </div>
      {problem && <p className="text-xs text-destructive">{problem}</p>}
    </form>
  );
}

const KIND = { generate: "Generated", edit: "Edit", regenerate: "Regenerated" } as const;

function VersionThumb({
  v,
  current,
  approved,
  disabled,
  restoring,
  onRestore,
}: {
  v: AdVersionItem;
  current: boolean;
  approved: boolean;
  disabled: boolean;
  restoring: boolean;
  onRestore: () => void;
}) {
  const label = v.label ? `${KIND[v.kind]}: ${v.label.replace(/^Change only /, "")}` : KIND[v.kind];
  return (
    <li className="w-24 shrink-0 space-y-1">
      <div className={cn("relative aspect-[9/16] overflow-hidden rounded border", current && "ring-2 ring-foreground")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL */}
        <img src={v.image_url} alt={`Version ${v.version_no}`} className="size-full object-cover" loading="lazy" />
        {approved && (
          <span className="absolute top-1 right-1 rounded-full bg-emerald-600 p-0.5 text-white">
            <Check className="size-3" aria-label="Approved" />
          </span>
        )}
      </div>
      <p className="text-xs font-medium">v{v.version_no}</p>
      <p className="line-clamp-3 text-xs text-muted-foreground" title={label}>
        {label}
      </p>
      {current ? (
        <p className="text-xs">Current</p>
      ) : (
        <Button size="xs" variant="outline" disabled={disabled} onClick={onRestore}>
          {restoring ? "Restoring…" : "Restore"}
        </Button>
      )}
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
      <div
        className="absolute border-2 border-dashed border-white"
        style={{ top: pct(band.top), bottom: pct(band.bottom), left: pct(band.side), right: pct(band.side) }}
      />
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
