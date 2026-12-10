"use client";

import { ImageIcon, PencilIcon, PenLineIcon, PlusIcon, RotateCwIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  addAngle,
  loadBriefEditor,
  removeBrief,
  retryProductBriefs,
  rewriteOneBrief,
  setBriefPhoto,
  updateBrief,
  writeOwnBrief,
} from "@/app/brands/[brandId]/brief-actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { PhotoPicker } from "@/components/workspace/photo-picker";
import type { EditorSubject } from "@/app/brands/[brandId]/brief-actions";
import type { EditorBrief, EditorData, EditorProduct } from "@/lib/briefs/editor-types";
import {
  ANGLE_LABELS,
  checkBriefFields,
  scenesTooSimilar,
  TYPICAL_AD_SECONDS,
  wordCount,
  type Angle,
  type FieldErrors,
} from "@/lib/briefs/rules";
import { LIMITS } from "@/lib/limits";
import { cn } from "@/lib/utils";

/** What the chat card's Generate button and the confirm step need to know (spec §1.5, R9 D4). */
export type EditorStatus = {
  count: number;
  canGenerate: boolean;
  reason: string | null;
  /** Estimated cost of the whole batch. */
  cost: number;
  /** Images left in today's demo limit. */
  left: number;
  dailyLimit: number;
  /** The briefs that fit in `left`, in editor order: "Generate the ones that fit". */
  fitIds: string[];
};

type Patch = Partial<Pick<EditorBrief, "headline" | "cta" | "scene" | "show_price">>;

const SAVE_DELAY_MS = 600;

/**
 * The brief editor (pause 2, spec §1.5): briefs grouped by product, edited
 * in place and saved as the user types. Generate approves the waiting
 * `generateAds` call, which then reads the saved rows.
 */
export function BriefEditor({
  brandId,
  subject,
  failed: failedInfo,
  busy,
  error,
  flushRef,
  onStatus,
  onRetried,
  onGenerate,
  onDiscard,
  discarding = false,
  actionsSlot = null,
}: {
  brandId: string;
  /** The run whose briefs these are. */
  subject: EditorSubject;
  /** Products whose brief writing failed (from the writeBriefs output), and the count it asked for. */
  failed: { ids: string[]; perProduct?: number };
  /** The chat is streaming, or a Generate/Cancel is on its way. */
  busy: boolean;
  /** Why the last Generate or Cancel didn't go through. */
  error: string | null;
  /** Set to a function that saves pending edits now; the chat card's Generate awaits it. */
  flushRef: RefObject<(() => Promise<boolean>) | null>;
  onStatus: (s: EditorStatus) => void;
  /** A Retry wrote briefs for a product that had failed. */
  onRetried: (productId: string, retried: { angles: Angle[]; briefIds: string[] }) => void;
  onGenerate: () => void;
  /** Discard run (spec §2.4): the editor's one way out, beside Generate. */
  onDiscard?: () => void;
  discarding?: boolean;
  /**
   * The run header's action area. With one product (a run), Add angle and
   * Write my own go there and the product's own header row is left out: the
   * page header already names the product.
   */
  actionsSlot?: HTMLElement | null;
}) {
  const [data, setData] = useState<EditorData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [products, setProducts] = useState<EditorProduct[]>([]);
  const [shown, setShown] = useState<string[]>([]);
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState<Record<string, Angle | undefined>>({});
  const [retrying, setRetrying] = useState<Record<string, boolean>>({});
  const [rewriting, setRewriting] = useState<Record<string, boolean>>({});
  // A photo change refits the scene (#267): a spinner on the card meanwhile, a note if the refit missed.
  const [refitting, setRefitting] = useState<Record<string, boolean>>({});
  const [photoNotes, setPhotoNotes] = useState<Record<string, string | undefined>>({});
  const [groupErrors, setGroupErrors] = useState<Record<string, string | undefined>>({});
  const [reload, setReload] = useState(0);

  // Read once per load: a successful Retry removes the product from the
  // failed list, and reloading then would drop the user's unsaved edits.
  const failedAtLoad = useRef(failedInfo.ids);
  useEffect(() => {
    let cancelled = false;
    void loadBriefEditor(brandId, subject).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setLoadError(res.error);
        return;
      }
      setLoadError(null);
      setData(res.data);
      setProducts(res.data.products);
      // Shown: products with briefs waiting, plus products that failed. A
      // "More" set only has the one product.
      setShown(
        res.data.products
          .filter((p) => p.briefs.length > 0 || failedAtLoad.current.includes(p.id))
          .map((p) => p.id),
      );
    });
    return () => {
      cancelled = true;
    };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the caller
  }, [brandId, reload]);

  // --- debounced saves ------------------------------------------------------
  const pending = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; patch: Patch }>());
  const inflight = useRef(new Set<Promise<void>>());
  const failed = useRef(new Set<string>());

  const send = useCallback((briefId: string) => {
    const entry = pending.current.get(briefId);
    if (!entry) return;
    clearTimeout(entry.timer);
    pending.current.delete(briefId);
    const p = updateBrief(briefId, entry.patch)
      .then((res) => {
        if (res.ok) failed.current.delete(briefId);
        else failed.current.add(briefId);
        setSaveErrors((e) => {
          const next = { ...e };
          if (res.ok) delete next[briefId];
          else next[briefId] = res.error;
          return next;
        });
      })
      .catch(() => {
        failed.current.add(briefId);
        setSaveErrors((e) => ({ ...e, [briefId]: "Couldn't save. Check your connection." }));
      })
      .finally(() => inflight.current.delete(p));
    inflight.current.add(p);
  }, []);

  const schedule = useCallback(
    (briefId: string, patch: Patch, delay = SAVE_DELAY_MS) => {
      const prev = pending.current.get(briefId);
      if (prev) clearTimeout(prev.timer);
      const merged = { ...prev?.patch, ...patch };
      pending.current.set(briefId, { patch: merged, timer: setTimeout(() => send(briefId), delay) });
    },
    [send],
  );

  /** Save everything now. True when every save went through. */
  const flush = useCallback(async () => {
    for (const id of [...pending.current.keys()]) send(id);
    await Promise.all([...inflight.current]);
    return failed.current.size === 0;
  }, [send]);

  useEffect(() => {
    flushRef.current = flush;
    return () => {
      flushRef.current = null;
      void flush(); // don't lose the last keystrokes when the editor closes
    };
  }, [flush, flushRef]);

  // --- edits ------------------------------------------------------------------
  const edit = (productId: string, briefId: string, patch: Patch, delay?: number) => {
    setProducts((ps) =>
      ps.map((p) =>
        p.id === productId ? { ...p, briefs: p.briefs.map((b) => (b.id === briefId ? { ...b, ...patch } : b)) } : p,
      ),
    );
    schedule(briefId, patch, delay);
  };

  const remove = async (productId: string, briefId: string) => {
    const entry = pending.current.get(briefId);
    if (entry) clearTimeout(entry.timer);
    pending.current.delete(briefId);
    const res = await removeBrief(briefId);
    if (!res.ok) {
      setGroupErrors((e) => ({ ...e, [productId]: res.error }));
      return;
    }
    failed.current.delete(briefId);
    setSaveErrors((e) => {
      const next = { ...e };
      delete next[briefId];
      return next;
    });
    setGroupErrors((e) => ({ ...e, [productId]: undefined }));
    setProducts((ps) => ps.map((p) => (p.id === productId ? { ...p, briefs: p.briefs.filter((b) => b.id !== briefId) } : p)));
  };

  const add = async (productId: string, angle: Angle) => {
    setAdding((a) => ({ ...a, [productId]: angle }));
    setGroupErrors((e) => ({ ...e, [productId]: undefined }));
    const res = await addAngle(brandId, subject, productId, angle);
    setAdding((a) => ({ ...a, [productId]: undefined }));
    if (!res.ok) {
      setGroupErrors((e) => ({ ...e, [productId]: res.error }));
      return;
    }
    setProducts((ps) => ps.map((p) => (p.id === productId ? { ...p, briefs: [...p.briefs, res.brief] } : p)));
  };

  const setBrief = (productId: string, brief: EditorBrief) =>
    setProducts((ps) =>
      ps.map((p) => (p.id === productId ? { ...p, briefs: p.briefs.map((b) => (b.id === brief.id ? brief : b)) } : p)),
    );

  /**
   * Change photo (R9 D2, #267): shown at once, then saved and the scene refit
   * to it. Pending edits save first, so they can't land on top of the refit.
   * The photo is put back if the save fails; a missed refit keeps the new
   * photo and the old scene, with a note on the card.
   */
  const changePhoto = async (productId: string, brief: EditorBrief, url: string) => {
    setBrief(productId, { ...brief, reference_image_url: url });
    setRefitting((r) => ({ ...r, [brief.id]: true }));
    setPhotoNotes((n) => ({ ...n, [brief.id]: undefined }));
    setGroupErrors((e) => ({ ...e, [productId]: undefined }));
    await flush();
    const res = await setBriefPhoto(brandId, brief.id, url).catch(() => ({ ok: false as const, error: "Couldn't change the photo. Try again." }));
    setRefitting((r) => ({ ...r, [brief.id]: false }));
    if (!res.ok) {
      setBrief(productId, brief);
      setGroupErrors((e) => ({ ...e, [productId]: res.error }));
      return;
    }
    setBrief(productId, res.brief);
    setPhotoNotes((n) => ({ ...n, [brief.id]: res.note ?? undefined }));
  };

  /** Rewrite one brief (R9 D5). Pending edits save first, so they can't land on top of the rewrite. */
  const rewrite = async (productId: string, briefId: string) => {
    setRewriting((w) => ({ ...w, [briefId]: true }));
    setPhotoNotes((n) => ({ ...n, [briefId]: undefined }));
    setGroupErrors((e) => ({ ...e, [productId]: undefined }));
    await flush();
    const res = await rewriteOneBrief(brandId, briefId).catch(() => ({ ok: false as const, error: "Couldn't rewrite it. Try again." }));
    setRewriting((w) => ({ ...w, [briefId]: false }));
    if (!res.ok) {
      setGroupErrors((e) => ({ ...e, [productId]: res.error }));
      return;
    }
    setBrief(productId, res.brief);
  };

  /** Write my own (R9 D5): an empty brief with the picked angle. */
  const writeOwn = async (productId: string, angle: Angle) => {
    setGroupErrors((e) => ({ ...e, [productId]: undefined }));
    const res = await writeOwnBrief(brandId, subject, productId, angle).catch(() => ({
      ok: false as const,
      error: "Couldn't add the brief. Try again.",
    }));
    if (!res.ok) {
      setGroupErrors((e) => ({ ...e, [productId]: res.error }));
      return;
    }
    setProducts((ps) => ps.map((p) => (p.id === productId ? { ...p, briefs: [...p.briefs, res.brief] } : p)));
  };

  const retry = async (productId: string) => {
    setRetrying((r) => ({ ...r, [productId]: true }));
    setGroupErrors((e) => ({ ...e, [productId]: undefined }));
    const res = await retryProductBriefs(brandId, subject, productId, failedInfo.perProduct);
    setRetrying((r) => ({ ...r, [productId]: false }));
    if (!res.ok) {
      setGroupErrors((e) => ({ ...e, [productId]: res.error }));
      return;
    }
    setProducts((ps) => ps.map((p) => (p.id === productId ? { ...p, briefs: res.briefs } : p)));
    onRetried(productId, { angles: res.angles, briefIds: res.briefIds });
  };

  // --- totals and status ------------------------------------------------------
  const visible = useMemo(() => products.filter((p) => shown.includes(p.id)), [products, shown]);
  const avoid = data?.avoid ?? [];
  const errorsById = useMemo(() => {
    const out = new Map<string, FieldErrors>();
    for (const p of visible) for (const b of p.briefs) out.set(b.id, checkBriefFields(b, avoid));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, data]);
  const count = visible.reduce((n, p) => n + p.briefs.length, 0);
  const invalid = [...errorsById.values()].filter((e) => Object.keys(e).length > 0).length;
  const working =
    Object.values(adding).some(Boolean) || Object.values(retrying).some(Boolean) || Object.values(rewriting).some(Boolean) ||
    Object.values(refitting).some(Boolean);
  const saveFailed = Object.keys(saveErrors).length > 0;
  // Over today's limit with some room left isn't a block: Generate's
  // confirm offers the ones that fit (R9 D4). With none left it is.
  const left = data ? Math.max(0, data.dailyLimit - data.usedToday) : 0;
  const overLimit = data ? left === 0 : false;

  const reason = !data
    ? "Loading the briefs…"
    : count === 0
      ? "There are no briefs to generate."
      : overLimit
        ? `You've hit today's demo limit of ${data.dailyLimit} images.`
        : invalid
          ? `Fix ${invalid === 1 ? "the brief" : `${invalid} briefs`} marked in red first.`
          : saveFailed
            ? "Some edits didn't save. Edit the field again to retry."
            : working
              ? "Writing a brief…"
              : null;
  const canGenerate = reason === null && !busy;

  const cost = count * (data?.costPerAd ?? 0);
  const fitKey = visible.flatMap((p) => p.briefs.map((b) => b.id)).slice(0, left).join(",");
  useEffect(() => {
    onStatus({
      count,
      canGenerate,
      reason,
      cost,
      left,
      dailyLimit: data?.dailyLimit ?? LIMITS.imagesPerOwnerPerDay,
      fitIds: fitKey ? fitKey.split(",") : [],
    });
  }, [count, canGenerate, reason, cost, left, data?.dailyLimit, fitKey, onStatus]);

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-3 p-4 sm:p-8">
        <p className="text-sm text-destructive">{loadError}</p>
        <Button variant="outline" size="sm" onClick={() => setReload((n) => n + 1)}>
          Retry
        </Button>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-8">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-56 animate-pulse rounded-lg bg-muted" />
        <div className="h-56 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  const generate = async () => {
    if (!canGenerate || !(await flush())) return;
    onGenerate();
  };
  return (
    <div
      className="flex min-h-full flex-col"
      // ⌘↵ / Ctrl+Enter anywhere in the editor generates (R6 §3.3).
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          void generate();
        }
      }}
    >
      <div className="flex-1 space-y-6">
        {visible.map((p) => (
          <ProductGroup
            key={p.id}
            product={p}
            allowed={data.allowedAngles}
            errorsById={errorsById}
            saveErrors={saveErrors}
            adding={adding[p.id]}
            retrying={!!retrying[p.id]}
            rewriting={rewriting}
            refitting={refitting}
            photoNotes={photoNotes}
            groupError={groupErrors[p.id]}
            failed={p.briefs.length === 0}
            onEdit={(briefId, patch, delay) => edit(p.id, briefId, patch, delay)}
            onRemove={(briefId) => void remove(p.id, briefId)}
            onAdd={(angle) => void add(p.id, angle)}
            onRetry={() => void retry(p.id)}
            onPhoto={(brief, url) => void changePhoto(p.id, brief, url)}
            onRewrite={(briefId) => void rewrite(p.id, briefId)}
            onWriteOwn={(angle) => void writeOwn(p.id, angle)}
            actionsSlot={visible.length === 1 ? actionsSlot : null}
          />
        ))}
      </div>

      <div className="sticky bottom-0 mt-4 rounded-xl border bg-card/95 backdrop-blur">
        <div className="flex flex-wrap items-center justify-end gap-3 p-3">
          {/* A phone: the cost on its own line, the buttons under it. */}
          <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
            <p className="text-sm font-medium">
              {count} ad{count === 1 ? "" : "s"} · about {TYPICAL_AD_SECONDS} s · about ${cost.toFixed(2)}
            </p>
            {error || (reason && count > 0) ? (
              <p className="text-xs text-destructive">{error ?? reason}</p>
            ) : count > left ? (
              <p className="text-xs text-muted-foreground">
                {left} left in today&apos;s demo limit: Generate offers the ones that fit.
              </p>
            ) : null}
          </div>
          {onDiscard && (
            <Button variant="ghost" onClick={onDiscard} disabled={busy || discarding} title="Drop these briefs. Nothing is drawn.">
              {discarding ? <Spinner className="size-3.5" /> : <Trash2Icon className="size-3.5" />}
              Discard run
            </Button>
          )}
          <Button size="pill" onClick={() => void generate()} disabled={!canGenerate}>
            Generate {count} ad{count === 1 ? "" : "s"}
            <Kbd className="hidden bg-background/15 text-background sm:inline-flex">⌘↵</Kbd>
          </Button>
        </div>
      </div>
    </div>
  );
}

function ProductGroup({
  product,
  allowed,
  errorsById,
  saveErrors,
  adding,
  retrying,
  rewriting,
  refitting,
  photoNotes,
  groupError,
  failed,
  onEdit,
  onRemove,
  onAdd,
  onRetry,
  onPhoto,
  onRewrite,
  onWriteOwn,
  actionsSlot,
}: {
  product: EditorProduct;
  allowed: Angle[];
  errorsById: Map<string, FieldErrors>;
  saveErrors: Record<string, string>;
  adding: Angle | undefined;
  retrying: boolean;
  rewriting: Record<string, boolean>;
  refitting: Record<string, boolean>;
  photoNotes: Record<string, string | undefined>;
  groupError: string | undefined;
  failed: boolean;
  onEdit: (briefId: string, patch: Patch, delay?: number) => void;
  onRemove: (briefId: string) => void;
  onAdd: (angle: Angle) => void;
  onRetry: () => void;
  onPhoto: (brief: EditorBrief, url: string) => void;
  onRewrite: (briefId: string) => void;
  onWriteOwn: (angle: Angle) => void;
  actionsSlot: HTMLElement | null;
}) {
  const used = new Set([...product.briefs.map((b) => b.angle), ...product.approvedAngles]);
  const options = allowed.filter((a) => !used.has(a));
  const full = product.briefs.length >= LIMITS.briefsPerProduct.max;
  const disabled = full || options.length === 0 || !!adding;
  const actions = (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={disabled}>
            {adding ? <Spinner className="size-3.5" /> : <PlusIcon className="size-3.5" />}
            Add angle
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {options.map((a) => (
            <DropdownMenuItem key={a} onSelect={() => onAdd(a)}>
              {ANGLE_LABELS[a]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={disabled}>
            <PenLineIcon className="size-3.5" />
            Write my own
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {options.map((a) => (
            <DropdownMenuItem key={a} onSelect={() => onWriteOwn(a)}>
              {ANGLE_LABELS[a]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );

  return (
    <section className="space-y-3" aria-label={product.title}>
      {actionsSlot ? (
        !failed && createPortal(actions, actionsSlot)
      ) : (
        <div className="flex items-center gap-3">
          <div className="size-12 shrink-0 overflow-hidden rounded-md border bg-muted">
            {product.image && (
              // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN, sizes vary
              <img src={product.image} alt="" className="size-full object-cover" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold">{product.title}</h2>
            <p className="text-xs text-muted-foreground">
              {failed ? "No briefs" : `${product.briefs.length} brief${product.briefs.length === 1 ? "" : "s"}`}
              {product.priceLine ? ` · ${product.priceLine}` : ""}
            </p>
          </div>
          {!failed && actions}
        </div>
      )}

      {failed && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-4 text-sm">
          <span className="flex-1">Couldn&apos;t write briefs for {product.title}.</span>
          <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
            {retrying ? <Spinner className="size-3.5" /> : <RotateCwIcon className="size-3.5" />}
            Retry
          </Button>
        </div>
      )}

      {/* One product's angles side by side (R6 §3.3). */}
      {/* Two wide columns at most, so the angle, Rewrite and Remove always fit on a card's top row. */}
      <div className="grid gap-4 md:grid-cols-2">
        {product.briefs.map((b) => (
          <BriefCard
            key={b.id}
            brief={b}
            images={product.images}
            rewriting={!!rewriting[b.id]}
            refitting={!!refitting[b.id]}
            photoNote={photoNotes[b.id]}
            // R9 D5: a scene close to a sibling's would draw the same picture.
            lookalike={product.briefs.find((o) => o.id !== b.id && scenesTooSimilar(o.scene, b.scene))?.angle ?? null}
            priceLine={product.priceLine}
            errors={errorsById.get(b.id) ?? {}}
            saveError={saveErrors[b.id]}
            canRemove={product.briefs.length > 1}
            onEdit={(patch, delay) => onEdit(b.id, patch, delay)}
            onRemove={() => onRemove(b.id)}
            onPhoto={(url) => onPhoto(b, url)}
            onRewrite={() => onRewrite(b.id)}
          />
        ))}
      </div>

      {adding && (
        <div className="flex items-center gap-2 rounded-lg border p-4 text-sm text-muted-foreground">
          <Spinner className="size-3.5" /> Writing a {ANGLE_LABELS[adding].toLowerCase()} brief…
        </div>
      )}
      {groupError && <p className="text-xs text-destructive">{groupError}</p>}
      {!failed && (full || options.length === 0) && !adding && (
        <p className="text-xs text-muted-foreground">
          {full ? `Up to ${LIMITS.briefsPerProduct.max} briefs per product.` : "Every allowed angle is in use."}
        </p>
      )}
    </section>
  );
}

function BriefCard({
  brief,
  images,
  rewriting,
  refitting,
  photoNote,
  lookalike,
  priceLine,
  errors,
  saveError,
  canRemove,
  onEdit,
  onRemove,
  onPhoto,
  onRewrite,
}: {
  brief: EditorBrief;
  images: string[];
  rewriting: boolean;
  /** The scene is being refit to a new photo (#267). */
  refitting: boolean;
  /** Why the last refit missed, if it did. */
  photoNote: string | undefined;
  /** The angle of a sibling brief whose scene is nearly the same, if any. */
  lookalike: Angle | null;
  priceLine: string | null;
  errors: FieldErrors;
  saveError: string | undefined;
  canRemove: boolean;
  onEdit: (patch: Patch, delay?: number) => void;
  onRemove: () => void;
  onPhoto: (url: string) => void;
  onRewrite: () => void;
}) {
  const id = (f: string) => `${brief.id}-${f}`;
  const ctaWords = wordCount(brief.cta);
  // The scene is a two-line preview until asked for (R6 §3.3); a problem opens it.
  const [sceneOpen, setSceneOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const showScene = sceneOpen || !!errors.scene;
  const busy = rewriting || refitting;
  const canPick = images.length > 1 && !busy;
  const photo = brief.reference_image_url ? (
    // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN
    <img src={brief.reference_image_url} alt="" className="size-full object-contain" />
  ) : (
    <ImageIcon className="size-6 text-muted-foreground" aria-hidden />
  );
  return (
    // Laid out like the ad reads: the photo it's drawn from, angle, headline, CTA, then price and scene.
    <article className="relative flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-card" aria-busy={busy}>
      {/* The product photo the image model works from (R9 D2), large so it's clear who and
          what the ad shows. A click opens the picker; picking refits the scene (#267). */}
      <div className="relative">
        {canPick ? (
          <button
            type="button"
            onClick={() => setChoosing(true)}
            title="Change the photo this ad is drawn from"
            aria-label="Change photo"
            className="group/photo flex h-44 w-full items-center justify-center overflow-hidden rounded-lg border bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {photo}
            <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium shadow-card transition-opacity md:opacity-0 md:group-hover/photo:opacity-100 md:group-focus-visible/photo:opacity-100">
              <ImageIcon className="size-3.5" /> Change photo
            </span>
          </button>
        ) : (
          <div className="flex h-44 w-full items-center justify-center overflow-hidden rounded-lg border bg-muted" title="The ad is drawn from this photo">
            {photo}
          </div>
        )}
        {refitting && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-lg bg-background/70 text-sm font-medium">
            <Spinner className="size-4" /> Fitting the scene to this photo…
          </div>
        )}
      </div>
      <PhotoPicker
        open={choosing}
        onOpenChange={setChoosing}
        images={images}
        current={brief.reference_image_url}
        description="The ad is drawn from this photo. The scene is rewritten to fit it; the headline, CTA and angle stay."
        onPick={onPhoto}
      />

      {/* Locked while the model rewrites the brief, so a typed edit can't race its save. */}
      <fieldset disabled={busy} className={cn("flex min-w-0 flex-col gap-3", busy && "opacity-60")}>
        <div className="flex items-center justify-between gap-2">
          <Badge variant="quiet" className="min-w-0 shrink truncate">
            {ANGLE_LABELS[brief.angle]}
          </Badge>
          <span className="flex-1" />
          <Button variant="ghost" size="sm" onClick={onRewrite} disabled={busy} title="Write a new version of this brief, same angle">
            {rewriting ? <Spinner className="size-3.5" /> : <SparklesIcon className="size-3.5" />}
            {rewriting ? "Rewriting…" : "Rewrite"}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onRemove}
            disabled={!canRemove}
            aria-label="Remove this brief"
            title={canRemove ? "Remove this brief" : "Each product keeps at least one brief"}
          >
            <Trash2Icon className="size-3.5" />
          </Button>
        </div>

        <FieldRow
          label="Headline"
          htmlFor={id("headline")}
          counter={`${brief.headline.trim().length}/${LIMITS.headlineMaxChars}`}
          error={errors.headline}
        >
          {/* Edited in place, in the title style; the border shows on hover and focus. */}
          <Textarea
            id={id("headline")}
            value={brief.headline}
            rows={1}
            aria-invalid={!!errors.headline}
            onChange={(e) => onEdit({ headline: e.currentTarget.value.replace(/\n/g, " ") })}
            className="min-h-0 resize-none border-transparent bg-transparent px-1.5 py-1 text-lg leading-snug font-semibold tracking-tight shadow-none hover:border-input focus-visible:border-ring md:text-lg"
          />
        </FieldRow>

        <FieldRow
          label="CTA"
          htmlFor={id("cta")}
          counter={`${brief.cta.trim().length}/${LIMITS.ctaMaxChars} · ${ctaWords}/${LIMITS.ctaMaxWords} words`}
          error={errors.cta}
        >
          {/* Edited in place like the headline (border and pencil on hover and focus), with
              a preview of the ad's pill beside it, or under it on a narrow card. The pill
              used to be the input itself and read as a button (decisions.md, 2026-12-09). */}
          <div className="@container">
            <div className="flex flex-col items-start gap-2 @xs:flex-row @xs:items-center">
              <div className="group/cta relative w-full min-w-0 @xs:flex-1">
                <Input
                  id={id("cta")}
                  value={brief.cta}
                  aria-invalid={!!errors.cta}
                  onChange={(e) => onEdit({ cta: e.currentTarget.value })}
                  className="h-8 border-transparent bg-transparent px-1.5 pr-7 text-sm font-medium shadow-none hover:border-input focus-visible:border-ring dark:bg-transparent"
                  placeholder="Shop now"
                />
                <PencilIcon
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-muted-foreground opacity-0 transition-opacity group-hover/cta:opacity-100 group-focus-within/cta:opacity-0"
                />
              </div>
              {/* Not a control: a label, so a click lands in the field. */}
              <label
                htmlFor={id("cta")}
                aria-hidden
                className="inline-flex h-7 max-w-full shrink-0 cursor-text items-center truncate rounded-full bg-foreground px-3.5 text-xs font-semibold text-background select-none"
              >
                <span className={cn("truncate", !brief.cta.trim() && "opacity-60")}>{brief.cta.trim() || "Shop now"}</span>
              </label>
            </div>
          </div>
        </FieldRow>

        <div className="flex items-center justify-between gap-3 rounded-md bg-muted/60 px-3 py-2 text-sm">
          <label htmlFor={id("price")} className={cn(!brief.show_price && "text-muted-foreground line-through")}>
            {priceLine ?? "No price for this product"}
          </label>
          <Switch
            id={id("price")}
            aria-label="Show price on the ad"
            checked={brief.show_price}
            disabled={!priceLine}
            onCheckedChange={(checked) => onEdit({ show_price: checked }, 0)}
          />
        </div>

        {showScene ? (
          <FieldRow
            label="Scene"
            htmlFor={id("scene")}
            counter={`${brief.scene.trim().length}/${LIMITS.sceneMaxChars}`}
            error={errors.scene}
          >
            <Textarea
              id={id("scene")}
              value={brief.scene}
              rows={4}
              autoFocus={sceneOpen}
              aria-invalid={!!errors.scene}
              onChange={(e) => onEdit({ scene: e.currentTarget.value })}
              onBlur={() => !errors.scene && setSceneOpen(false)}
              className="text-sm"
            />
          </FieldRow>
        ) : (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Scene</p>
            <p className="line-clamp-2 text-sm text-muted-foreground">{brief.scene}</p>
            <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setSceneOpen(true)}>
              <PencilIcon className="size-3" /> Edit scene
            </Button>
          </div>
        )}

        {lookalike && (
          <p className="text-xs text-status-check-foreground">
            This scene reads like the {ANGLE_LABELS[lookalike].toLowerCase()} brief&apos;s: the two ads may look the same.
            Edit one, or Rewrite.
          </p>
        )}

        {photoNote && <p className="text-xs text-status-check-foreground">{photoNote}</p>}
      </fieldset>

      {saveError && <p className="text-xs text-destructive">{saveError}</p>}
    </article>
  );
}

function FieldRow({
  label,
  htmlFor,
  counter,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  counter: string;
  error: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
          {label}
        </label>
        {/* A problem replaces the counter, so the card doesn't grow a line (R6 §3.3). */}
        <span className={cn("min-w-0 text-right text-xs tabular-nums", error ? "text-destructive" : "text-muted-foreground")}>
          {error ?? counter}
        </span>
      </div>
      {children}
    </div>
  );
}
