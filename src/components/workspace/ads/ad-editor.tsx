"use client";

// The ad editor (spec §1.7, R11 D4, D7), over the page, beside the
// rail (`?ad=<id>`): the ad on the left, everything that changes it on the right.
// Words show on every keystroke and are saved once typing pauses; the
// picture is changed by the ad's agent or by picking another photo.
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Columns2, Download, PencilLine, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { changeAdPhoto, fixTextPlacement, loadAdDetail, restoreVersion, saveAdText } from "@/app/brands/[brandId]/ad-detail-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import type { BrandAd } from "@/lib/brand-live/types";
import { ANGLE_PLAIN, checkBriefFields } from "@/lib/briefs/rules";
import { NEW_PHOTO_LABEL, type AdDetail, type AdVersionItem } from "@/lib/jobs/detail-types";
import { LIMITS } from "@/lib/limits";
import { cn } from "@/lib/utils";
import { LoadingLine, WAITS } from "../loading-line";
import { PhotoPicker } from "../photo-picker";
import { Counter } from "../setup/fields";
import { useBrandLive } from "../use-brand-live";
import { useNow } from "../use-now";
import { AdAgent } from "./ad-agent";
import { AdCanvas, type AdWords } from "./ad-canvas";
import { isRunning, TAG } from "./ad-card";
import { AdDrift } from "./ad-drift";
import { DriftLine } from "./drift-label";
import { useDecide } from "./use-decide";
import { FontMenu } from "./font-menu";
import { useFindTemplate } from "../product-ads/template-thumb";
import { STORE_PHOTO } from "@/lib/product-ads/templates";

type Result = { ok: true; note?: string } | { ok: false; error: string };
const UNREACHABLE = { ok: false as const, error: "We couldn't reach the server. Try again." };

/** What each ad's editor last loaded, so moving to it shows its versions and photos at once. Always loaded again on opening. */
const details = new Map<string, AdDetail>();
const PREFETCH_AFTER_MS = 400;
/** An ad that is slow to load stops waiting behind the one before it. */
const HOLD_MAX_MS = 1200;

export function AdEditor({
  adId,
  list,
  backLabel,
  onMove,
  onClose,
}: {
  adId: string;
  /** The grid's order when it opened the editor; null (a pasted link): the ad's campaign. */
  list: string[] | null;
  backLabel: string;
  onMove: (adId: string) => void;
  onClose: () => void;
}) {
  const { data } = useBrandLive();
  const ads = data?.ads ?? [];
  const ad = ads.find((a) => a.id === adId);
  const known = new Set(ads.map((a) => a.id));
  const order = list?.filter((id) => known.has(id)) ?? ads.filter((a) => a.campaign_id === ad?.campaign_id).map((a) => a.id);
  const i = order.indexOf(adId);
  const beside = i < 0 ? [] : [order[i + 1], order[i - 1]].filter(Boolean);

  // The ad this one was reached from: its picture stays up until the new one is ready.
  const [trail, setTrail] = useState<{ id: string; from: string | null }>({ id: adId, from: null });
  if (trail.id !== adId) setTrail({ id: adId, from: trail.id });

  // Once the user has settled on an ad, get the ones beside it ready.
  const besideKey = beside.join();
  useEffect(() => {
    const t = setTimeout(() => {
      for (const id of besideKey.split(",")) {
        if (id && !details.has(id)) void loadAdDetail(id).then((d) => d && details.set(id, d)).catch(() => {});
      }
    }, PREFETCH_AFTER_MS);
    return () => clearTimeout(t);
  }, [besideKey]);

  if (!ad) return null;
  return (
    // Outside the key, so moving between ads never fades the page itself.
    <div className="fixed inset-0 z-40 animate-in bg-background duration-150 ease-snap fade-in-0 sm:left-20">
      <Editor
        key={ad.id}
        ad={ad}
        from={ads.find((a) => a.id === trail.from) ?? null}
        backLabel={backLabel}
        position={i >= 0 && order.length > 1 ? `${i + 1} of ${order.length}` : null}
        prev={i > 0 ? () => onMove(order[i - 1]) : null}
        next={i >= 0 && i < order.length - 1 ? () => onMove(order[i + 1]) : null}
        onClose={onClose}
      />
      {/* The same `sizes` as the editor's, so the browser already has the file. */}
      <div aria-hidden className="pointer-events-none invisible absolute top-0 left-0 size-px overflow-hidden">
        {beside.map((id) => {
          const near = ads.find((a) => a.id === id);
          return near && <AdCanvas key={id} ad={near} sizes="520px" eager />;
        })}
      </div>
    </div>
  );
}

/**
 * The ad's words while they're edited: what's typed shows at once, and is
 * saved 600 ms after the last change if it passes the checks. `flush` saves
 * what's pending now (before Approve, on leaving) and says if all is saved.
 */
function useWords(ad: BrandAd, avoid: string[]) {
  const { patchAd } = useBrandLive();
  const [draft, setDraft] = useState<{ headline?: string; cta?: string; font?: string | null }>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const pending = useRef<{ headline?: string; cta?: string; font?: string | null }>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inFlight = useRef<Promise<boolean>>(Promise.resolve(true));
  const id = ad.id;

  const headline = draft.headline ?? ad.headline ?? "";
  const cta = draft.cta ?? ad.cta ?? "";
  const font = draft.font !== undefined ? draft.font : ad.text_font;
  const problems = checkBriefFields({ headline, cta, scene: "-" }, avoid);

  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    const patch = pending.current;
    pending.current = {};
    if (!Object.keys(patch).length) return inFlight.current;
    inFlight.current = inFlight.current.then(async () => {
      setSaving(true);
      const res = await saveAdText(id, patch).catch(() => UNREACHABLE);
      setSaving(false);
      setError(res.ok ? null : res.error);
      if (res.ok) {
        const { font: saved, ...text } = patch;
        patchAd(id, { ...text, ...(saved === undefined ? {} : { text_font: saved }) });
        // Follow the ad again, unless another font was picked meanwhile.
        if (saved !== undefined) setDraft((d) => (d.font === saved ? { ...d, font: undefined } : d));
      }
      // Kept for the next try, under anything typed since.
      else pending.current = { ...patch, ...pending.current };
      return res.ok;
    });
    return inFlight.current;
  }, [id, patchAd]);

  const type = (field: "headline" | "cta", value: string) => {
    setDraft((d) => ({ ...d, [field]: value }));
    clearTimeout(timer.current);
    if (checkBriefFields({ headline, cta, scene: "-", [field]: value }, avoid)[field]) {
      delete pending.current[field];
      return;
    }
    pending.current = { ...pending.current, [field]: value.trim() };
    timer.current = setTimeout(() => void flush(), LIMITS.textSaveDelayMs);
  };
  // A pick is one click, so it's saved at once.
  const pickFont = (value: string | null) => {
    setDraft((d) => ({ ...d, font: value }));
    pending.current = { ...pending.current, font: value };
    void flush();
  };
  // Left the field: once saved, follow the ad again (the agent may change the words next).
  const settle = (field: "headline" | "cta") => {
    if (problems[field]) return;
    void flush().then((ok) => ok && setDraft((d) => (pending.current[field] === undefined ? { ...d, [field]: undefined } : d)));
  };
  useEffect(() => () => void flush(), [flush]);

  return { headline, cta, font, problems, error, saving, type, pickFont, settle, flush };
}

/** The ad just left, over the new one until that has loaded, then fading off it. */
function Leaving({ ad, ready }: { ad: BrandAd; ready: boolean }) {
  const [waited, setWaited] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), HOLD_MAX_MS);
    return () => clearTimeout(t);
  }, []);
  if (gone) return null;
  return (
    <div
      aria-hidden
      onAnimationEnd={() => setGone(true)}
      className={cn("pointer-events-none absolute inset-0", (ready || waited) && "animate-out duration-200 ease-snap fill-mode-forwards fade-out-0 motion-reduce:hidden")}
    >
      <AdCanvas ad={ad} sizes="520px" eager />
    </div>
  );
}

function Editor({
  ad,
  from,
  backLabel,
  position,
  prev,
  next,
  onClose,
}: {
  ad: BrandAd;
  /** The ad the user moved here from, if any. */
  from: BrandAd | null;
  backLabel: string;
  position: string | null;
  prev: (() => void) | null;
  next: (() => void) | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const live = useBrandLive();
  const findTemplate = useFindTemplate();
  const isStorePhoto = ad.template === STORE_PHOTO;
  const decide = useDecide();
  const [detail, setDetail] = useState<AdDetail | null | undefined>(() => details.get(ad.id));
  const [loaded, setLoaded] = useState(false);
  // Pictures the browser has. A new one stays covered until it's here.
  const [seen, setSeen] = useState<(string | null)[]>([ad.image_url]);
  /** The photo just picked, until the picture drawn from it lands. */
  const [picked, setPicked] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const seq = useRef(0);
  const words = useWords(ad, detail?.avoid ?? []);

  useEffect(() => ref.current?.focus(), []);
  // Reload when the live row moves: a new version, a status change, approval.
  useEffect(() => {
    const n = ++seq.current;
    void loadAdDetail(ad.id)
      .then((d) => {
        if (n !== seq.current) return;
        if (d) details.set(ad.id, d);
        setDetail(d);
        if (!isRunning(ad)) setPicked(null);
      })
      .catch(() => n === seq.current && setDetail((d) => d ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only these fields of the ad matter
  }, [ad.id, ad.current_version_id, ad.status, ad.approved_version_id]);

  const running = isRunning(ad);
  const landing = !running && !!ad.image_url && !seen.includes(ad.image_url);
  const hadPicture = seen.some(Boolean);
  const now = useNow(running);
  const approved = !!ad.approved_version_id;
  const rejected = !!ad.rejected_at;
  const closed = approved || rejected;
  const busy = running || !!acting || !!decide.pending[ad.id];
  const versions = detail?.versions ?? [];
  const current = versions.find((v) => v.id === ad.current_version_id) ?? null;
  const preview = previewId && previewId !== ad.current_version_id ? (versions.find((v) => v.id === previewId) ?? null) : null;
  const shown = preview ?? current;
  const before = shown ? (versions.filter((v) => v.version_no < shown.version_no).sort((a, b) => b.version_no - a.version_no)[0] ?? null) : null;
  const onScreen = preview?.image_url ?? ad.image_url;
  const typed = useMemo<AdWords>(
    () => ({ headline: words.headline, cta: words.cta, price: ad.show_price ? ad.price : null, font: words.font }),
    [words.headline, words.cta, words.font, ad.show_price, ad.price],
  );
  const canApprove = !closed && !busy && !landing && ad.status === "ready" && !ad.text_updating_at && !words.problems.headline && !words.problems.cta;
  const canReject = !closed && !busy && (ad.status === "ready" || ad.status === "failed");

  const act = async (key: string, fn: () => Promise<Result>) => {
    setActing(key);
    setError(null);
    setNote(null);
    const res = await fn().catch(() => UNREACHABLE);
    setActing(null);
    if (!res.ok) setError(res.error);
    else if (res.note) setNote(res.note);
    return res.ok;
  };
  /** An action that ends in a new picture: the ad says so from the click, in front of any older version being looked at. */
  const redraw = (key: string, label: string, fn: () => Promise<Result>) => {
    setPreviewId(null);
    return act(key, () => live.startAd(ad.id, label, fn));
  };
  const approve = async () => {
    // What's on screen is what gets approved: save the last keystrokes first.
    if (!(await words.flush())) return toast.error("The text isn't saved yet. Try again.");
    await decide.approve(ad);
  };
  const reject = async () => {
    if (await decide.reject(ad)) onClose();
  };
  const undo = () => void (approved ? decide.unapprove(ad) : rejected ? decide.restore(ad) : null);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    // On the page, not the editor: a button that was just clicked and went
    // away (Approve) drops focus to the body. A dialog opened from here is in
    // a portal, and its keys are its own.
    const target = e.target as HTMLElement;
    if (e.defaultPrevented || (target !== document.body && !ref.current?.contains(target))) return;
    if (e.key === "Escape") return onClose();
    if (e.metaKey || e.ctrlKey || e.altKey || target.closest("input, textarea, [contenteditable=true]")) return;
    const key = e.key.toLowerCase();
    if (key === "arrowleft") prev?.();
    else if (key === "arrowright") next?.();
    else if (key === "a" && canApprove) void approve();
    else if (key === "x" && canReject) void reject();
    else if (key === "u" && closed && !busy) undo();
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  return (
    <div
      ref={ref}
      role="region"
      aria-label={`Edit ad: ${ad.headline ?? ""}`}
      tabIndex={-1}
      className="flex h-full flex-col overflow-y-auto outline-none lg:overflow-hidden"
    >
      <header className="sticky top-0 z-10 flex shrink-0 flex-wrap items-center gap-2 bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
        <Button variant="outline" size="pill" className="bg-card" onClick={onClose}>
          <ArrowLeft aria-hidden /> <span className="max-w-[40vw] truncate">Back to {backLabel}</span>
        </Button>
        {position && (
          <span className="hidden items-center gap-1 text-sm text-muted-foreground tabular-nums sm:flex">
            <Button size="icon-sm" variant="ghost" disabled={!prev} onClick={() => prev?.()} aria-label="Previous ad" title="Previous ad (←)">
              <ChevronLeft aria-hidden />
            </Button>
            {position}
            <Button size="icon-sm" variant="ghost" disabled={!next} onClick={() => next?.()} aria-label="Next ad" title="Next ad (→)">
              <ChevronRight aria-hidden />
            </Button>
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <DownloadButton ad={ad} flush={words.flush} disabled={!ad.image_url || running || !!words.problems.headline || !!words.problems.cta} />
          {rejected ? (
            <Button size="pill" disabled={busy} onClick={() => void decide.restore(ad)}>
              <RotateCcw aria-hidden /> Restore
            </Button>
          ) : approved ? (
            <Button size="pill" variant="outline" disabled={busy} onClick={() => void decide.unapprove(ad).then((ok) => ok && setFocusKey((k) => k + 1))}>
              <PencilLine aria-hidden /> Edit again
            </Button>
          ) : (
            <>
              <Button size="pill" variant="outline" disabled={!canReject} onClick={() => void reject()} aria-label="Reject">
                <X aria-hidden /> <span className="hidden sm:inline">Reject</span> <Kbd className="hidden lg:inline-flex">X</Kbd>
              </Button>
              <Button size="pill" disabled={!canApprove} onClick={() => void approve()}>
                {decide.pending[ad.id] ? <Spinner /> : <Check aria-hidden />} Approve <Kbd className="hidden bg-background/20 text-background lg:inline-flex">A</Kbd>
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 pb-6 sm:px-6 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-12">
        <div className="flex min-h-0 flex-col items-center gap-3">
          {/* As tall as the column allows on a wide screen; capped by the viewport on a phone. */}
          <div className="flex min-h-0 w-full flex-1 items-center justify-center lg:[container-type:size]">
            <div className="relative aspect-[9/16] h-[62dvh] overflow-hidden rounded-2xl bg-muted shadow-card lg:h-[min(100cqh,calc(100cqw*16/9))]">
              {comparing && before ? (
                <AdCanvas ad={ad} words={typed} version={before} sizes="520px" eager />
              ) : (
                <AdCanvas
                  ad={ad}
                  words={typed}
                  version={preview}
                  sizes="520px"
                  eager
                  onLoad={() => {
                    setLoaded(true);
                    setSeen((s) => (s.includes(onScreen) ? s : [...s, onScreen]));
                  }}
                />
              )}
              {/* Fetched ahead, so holding shows it at once. */}
              {before && !comparing && <div className="invisible absolute inset-0"><AdCanvas ad={ad} words={typed} version={before} sizes="520px" eager /></div>}
              {/* Out at once while comparing, so the older version isn't seen through it. */}
              {!comparing && (
                <AdDrift key={ad.id} show={(running || landing) && !preview} veil={hadPicture}>
                  <div className="absolute top-1/2 left-1/2 w-max max-w-[calc(100%-1.5rem)] -translate-1/2 rounded-2xl bg-card px-4 py-2.5 text-center text-sm font-medium shadow-card">
                    {/* As wide as the longest changing line, so only the words move. */}
                    <p className="flex min-w-48 items-center justify-center gap-2 overflow-hidden whitespace-nowrap">
                      {landing || ad.starting ? (
                        <>
                          <Spinner aria-hidden role="presentation" className="size-3.5 shrink-0" /> {landing ? "Loading the new picture" : ad.starting}
                        </>
                      ) : (
                        <DriftLine phase={ad.status === "checking_text" ? "checking" : ad.image_url ? "updating" : "drawing"} slot={0} />
                      )}
                    </p>
                    <p className={cn("text-xs font-normal text-muted-foreground", landing && "hidden")}>{!ad.starting && now - Date.parse(ad.status_changed_at) > 60_000 ? "Taking a little longer than usual" : "Usually less than a minute"}</p>
                  </div>
                </AdDrift>
              )}
              {!ad.image_url && !running && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">{ad.error ?? "No picture yet."}</p>}
              {from?.image_url && <Leaving ad={from} ready={loaded || !ad.image_url} />}
              <div className="absolute top-3 left-3 flex gap-1.5">
                {comparing && before && <span className={cn(TAG, "bg-card")}>v{before.version_no}, before</span>}
                {approved && !comparing && <span className={cn(TAG, "bg-status-ok text-status-ok-foreground")}>Approved</span>}
                {rejected && <span className={cn(TAG, "bg-card")}>Rejected</span>}
                {ad.text_updating_at && !closed && <span className={cn(TAG, "bg-status-info text-status-info-foreground")}>Updating text</span>}
              </div>
            </div>
          </div>
          {/* Keeps its height with nothing in it, so the ad is one size for every ad. */}
          <div className="min-h-8 shrink-0">
            <Versions
              versions={versions}
              current={ad.current_version_id}
              shown={shown?.id ?? null}
              drawing={running}
              onView={(v) => setPreviewId(v === ad.current_version_id ? null : v)}
              compare={before ? { no: before.version_no, on: comparing, set: setComparing } : null}
            />
          </div>
          {preview && (
            <div className="flex items-center gap-2 text-sm">
              <span>Looking at v{preview.version_no}</span>
              {!closed && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void act("restore", async () => {
                      await words.flush();
                      const res = await restoreVersion(ad.id, preview.id);
                      if (res.ok) {
                        await live.reload();
                        setPreviewId(null);
                      }
                      return res;
                    })
                  }
                >
                  {acting === "restore" && <Spinner />} Use this one
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setPreviewId(null)}>
                Back to v{current?.version_no}
              </Button>
            </div>
          )}
        </div>

        <div className="flex min-h-0 flex-col gap-4 lg:overflow-y-auto lg:p-1">
          <p className="shrink-0 text-sm text-muted-foreground">{[ad.product_title, findTemplate(ad.template)?.name ?? (ad.angle && ANGLE_PLAIN[ad.angle])].filter(Boolean).join(" · ")}</p>

          {ad.status === "failed" && !rejected && (
            <Notice bad text={ad.image_url ? `That change didn't work. ${ad.error ?? ""} The picture you had is still here.` : (ad.error ?? "Something went wrong.")}>
              <Button size="sm" disabled={busy} onClick={() => void decide.retry(ad)}>
                Retry
              </Button>
              {ad.image_url ? (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void decide.dismiss(ad)}>
                  Dismiss
                </Button>
              ) : (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void decide.newPicture(ad)}>
                  Try a different picture
                </Button>
              )}
            </Notice>
          )}
          {ad.status === "ready" && ad.warning && !closed && (
            <Notice text={ad.warning}>
              {detail?.canFixText && !ad.layered && (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void redraw("fix", "Getting started", () => fixTextPlacement(ad.id))}>
                  Fix text placement
                </Button>
              )}
            </Notice>
          )}
          {closed && <p className="shrink-0 text-sm text-muted-foreground">{approved ? "Approved, so it can't change. Edit again unlocks it." : "Rejected. Restore it to make changes."}</p>}

          <section className="shrink-0 space-y-4 rounded-2xl bg-card p-4 shadow-card sm:p-5" aria-label="Words">
            {ad.layered ? (
              <>
                <LiveField label="Headline" value={words.headline} max={LIMITS.headlineMaxChars} problem={words.problems.headline} disabled={closed} onType={(v) => words.type("headline", v)} onLeave={() => words.settle("headline")} />
                <LiveField label="Button" value={words.cta} max={LIMITS.ctaMaxChars} problem={words.problems.cta} disabled={closed} onType={(v) => words.type("cta", v)} onLeave={() => words.settle("cta")} />
                <FontMenu value={words.font} brandFont={live.data?.font ?? null} disabled={closed} onPick={words.pickFont} />
                <div className="flex items-center justify-between gap-3 text-sm">
                  <label htmlFor="show-price" className="font-medium">
                    Show price {ad.price && <span className="font-normal text-muted-foreground">{ad.price}</span>}
                  </label>
                  <Switch
                    id="show-price"
                    checked={ad.show_price}
                    disabled={closed || !ad.price}
                    onCheckedChange={(on) => {
                      live.patchAd(ad.id, { show_price: on });
                      void saveAdText(ad.id, { showPrice: on })
                        .catch(() => UNREACHABLE)
                        .then((res) => {
                          if (res.ok) return;
                          live.patchAd(ad.id, { show_price: !on });
                          setError(res.error);
                        });
                    }}
                  />
                </div>
                <p className={cn("text-xs text-muted-foreground", closed && "hidden")} role="status">
                  {words.error ? <span className="text-destructive">{words.error} <button type="button" className="underline" onClick={() => void words.flush()}>Save again</button></span> : words.saving ? "Saving…" : "Changes show on the ad right away."}
                </p>
              </>
            ) : (
              <>
                <DrawnField key={`h:${ad.headline}`} label="Headline" initial={ad.headline ?? ""} check={(v) => checkBriefFields({ headline: v, cta: "-", scene: "-" }, detail?.avoid ?? []).headline} disabled={closed || busy} onApply={(headline) => void redraw("headline", "Getting started", () => saveAdText(ad.id, { headline }))} />
                <DrawnField key={`c:${ad.cta}`} label="Button" initial={ad.cta ?? ""} check={(v) => checkBriefFields({ headline: "-", cta: v, scene: "-" }, detail?.avoid ?? []).cta} disabled={closed || busy} onApply={(cta) => void redraw("cta", "Getting started", () => saveAdText(ad.id, { cta }))} />
                <p className="text-xs text-muted-foreground">The words are part of this older ad&apos;s picture, so changing them draws it again.</p>
              </>
            )}
          </section>

          {!closed && detail && detail.photos.length > 1 && (
            <section className="shrink-0 rounded-2xl bg-card p-4 shadow-card" aria-label="Photo">
              <PhotoPicker
                images={detail.photos}
                current={picked ?? detail.photoUrl}
                disabled={busy}
                hint={
                  picked && running ? <LoadingLine lines={isStorePhoto ? ["Switching to this photo"] : WAITS.photo} /> : isStorePhoto ? "Made from this photo" : "Drawn from this photo"
                }
                description={isStorePhoto ? "The ad will use this photo as it is. The one you have stays under Versions." : "We'll draw a new picture from this photo, with the scene changed to fit. The one you have stays under Versions."}
                onPick={(url) => {
                  setPicked(url);
                  void redraw("photo", isStorePhoto ? "Switching the photo" : "Fitting the scene to the photo", () => changeAdPhoto(ad.id, url));
                }}
              />
            </section>
          )}
          {note && <p className="shrink-0 text-sm text-muted-foreground">{note}</p>}
          {error && (
            <p role="alert" className="shrink-0 text-sm text-destructive">
              {error}
            </p>
          )}

          <AdAgent ad={ad} versions={detail?.versions} focusKey={focusKey} onViewVersion={(id) => setPreviewId(id === ad.current_version_id ? null : id)} />
        </div>
      </div>
    </div>
  );
}

/** A click saves what's typed, then downloads: the file is made from the saved words. */
function DownloadButton({ ad, flush, disabled }: { ad: BrandAd; flush: () => Promise<boolean>; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      if (!(await flush())) throw new Error("The text isn't saved yet. Try again.");
      const res = await fetch(`/api/ads/${ad.id}/download`);
      if (!res.ok) throw new Error("We couldn't make the image. Try again.");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "ad.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "We couldn't make the image. Try again.");
    }
    setBusy(false);
  };
  return (
    <Button size="pill" variant="ghost" disabled={disabled || busy} onClick={() => void download()} aria-label="Download">
      {busy ? <Spinner /> : <Download aria-hidden />} <span className="hidden sm:inline">Download</span>
    </Button>
  );
}

function LiveField({ label, value, max, problem, disabled, onType, onLeave }: { label: string; value: string; max: number; problem?: string; disabled: boolean; onType: (v: string) => void; onLeave: () => void }) {
  const id = `ad-${label.toLowerCase()}`;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-sm">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <span className="text-xs text-muted-foreground">
          <Counter value={value} max={max} />
        </span>
      </div>
      <Input id={id} value={value} disabled={disabled} aria-invalid={!!problem} aria-describedby={problem ? `${id}-problem` : undefined} className="h-11 rounded-xl text-base" onChange={(e) => onType(e.currentTarget.value)} onBlur={onLeave} />
      {problem && (
        <p id={`${id}-problem`} className="text-xs text-destructive">
          {problem} Not saved.
        </p>
      )}
    </div>
  );
}

/** Ads from before R11: Apply redraws the image. */
function DrawnField({ label, initial, check, disabled, onApply }: { label: string; initial: string; check: (v: string) => string | undefined; disabled: boolean; onApply: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  const changed = value.trim() !== initial;
  const problem = changed ? check(value) : undefined;
  const id = `ad-old-${label.toLowerCase()}`;
  return (
    <form
      className="space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && !problem) onApply(value.trim());
      }}
    >
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex gap-2">
        <Input id={id} value={value} disabled={disabled} aria-invalid={!!problem} className="h-10 rounded-xl" onChange={(e) => setValue(e.currentTarget.value)} />
        <Button type="submit" variant="outline" className="h-10 rounded-xl" disabled={disabled || !changed || !!problem}>
          Apply
        </Button>
      </div>
      {problem && <p className="text-xs text-destructive">{problem}</p>}
    </form>
  );
}

const KIND = { generate: "First picture", edit: "Edit", regenerate: "New picture" } as const;

function Versions({
  versions,
  current,
  shown,
  drawing,
  onView,
  compare,
}: {
  versions: AdVersionItem[];
  current: string | null;
  shown: string | null;
  /** The next version is being drawn. */
  drawing: boolean;
  onView: (id: string) => void;
  compare: { no: number; on: boolean; set: (on: boolean) => void } | null;
}) {
  if (versions.length < (drawing ? 1 : 2)) return null;
  const hold = (on: boolean) => () => compare?.set(on);
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5" role="group" aria-label="Versions">
      {[...versions].reverse().map((v) => (
        <button
          key={v.id}
          type="button"
          aria-pressed={v.id === shown}
          title={v.label === NEW_PHOTO_LABEL ? "New photo" : [KIND[v.kind], v.label].filter(Boolean).join(": ")}
          onClick={() => onView(v.id)}
          className="h-8 rounded-full border bg-card px-3 text-sm transition-colors hover:border-foreground/40 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
        >
          v{v.version_no}
          {v.id === current && <span className="sr-only"> (current)</span>}
        </button>
      ))}
      {drawing && (
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed px-3 text-sm text-muted-foreground">
          <Spinner aria-hidden role="presentation" className="size-3" /> v{Math.max(...versions.map((v) => v.version_no)) + 1}
          <span className="sr-only"> (being drawn)</span>
        </span>
      )}
      {compare && (
        <button
          type="button"
          aria-pressed={compare.on}
          aria-label={`Hold to compare with v${compare.no}`}
          onPointerDown={hold(true)}
          onPointerUp={hold(false)}
          onPointerLeave={hold(false)}
          onPointerCancel={hold(false)}
          onBlur={hold(false)}
          onKeyDown={(e) => {
            if (e.key !== " " && e.key !== "Enter") return;
            e.preventDefault();
            compare.set(true);
          }}
          onKeyUp={(e) => (e.key === " " || e.key === "Enter") && compare.set(false)}
          className="inline-flex h-8 touch-none items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground select-none hover:bg-muted hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background"
        >
          <Columns2 className="size-3.5" aria-hidden /> Hold to compare
        </button>
      )}
    </div>
  );
}

function Notice({ text, bad, children }: { text: string; bad?: boolean; children?: React.ReactNode }) {
  return (
    <div role={bad ? "alert" : undefined} className={cn("shrink-0 space-y-2 rounded-2xl p-4 text-sm", bad ? "bg-destructive/10" : "bg-status-check/60 text-status-check-foreground")}>
      <p>{text}</p>
      <div className="flex flex-wrap gap-2 empty:hidden">{children}</div>
    </div>
  );
}
