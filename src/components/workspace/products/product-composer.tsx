"use client";

// The Create ad composer (spec §1.5a, R10 D1, D4): one product, one run. Its
// settings become the run's snapshot; "Tell the agent" becomes the run
// session's first message.
import { BookmarkIcon, ImageIcon, PlusIcon, XIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { createBrandArtifact, listBrandArtifacts } from "@/app/brands/[brandId]/artifact-actions";
import type { ProductPageData } from "@/app/brands/[brandId]/product-actions";
import { startRun } from "@/app/brands/[brandId]/run-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ARTIFACT_NAME_MAX, differsFromDefaults, runSettingsSchema, type Artifact } from "@/lib/artifacts/schema";
import { TYPICAL_AD_SECONDS } from "@/lib/briefs/rules";
import { tabFillsPlaceholder } from "@/lib/placeholder-fill";
import { cn } from "@/lib/utils";
import { EMPTY_DRAFT, GoalField, OfferFields, toDraft, VariationsField, type SettingsDraft } from "../artifacts/settings-fields";

export function ProductComposer({
  brandId,
  product,
  onStarted,
  onClose,
  onManage,
}: {
  brandId: string;
  product: ProductPageData;
  /** The run exists; the run view shows it and sends `message` as its first turn. */
  onStarted: (runId: string, message: string) => void;
  /** A close button; left out in the run view, whose back link leaves. */
  onClose?: () => void;
  /** Manage: the Brand kit tab's Saved artifacts. */
  onManage: () => void;
}) {
  const uid = useId();
  const [artifacts, setArtifacts] = useState<Artifact[] | null>(null);
  const [artifactId, setArtifactId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SettingsDraft>(EMPTY_DRAFT);
  const [offerOpen, setOfferOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(product.images[0] ?? null);
  const [choosing, setChoosing] = useState(false);
  const [tell, setTell] = useState("");
  const [naming, setNaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [starting, startStarting] = useTransition();
  const offerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void listBrandArtifacts(brandId)
      .then((list) => !cancelled && setArtifacts(list))
      .catch(() => !cancelled && setArtifacts([]));
    return () => {
      cancelled = true;
    };
  }, [brandId]);

  const set = (patch: Partial<SettingsDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const parsed = runSettingsSchema.safeParse(draft);
  const showOffer = offerOpen || draft.goalPreset === "sale" || !!draft.offer.text;
  const n = draft.ideasCount;

  const pick = (a: Artifact) => {
    if (artifactId === a.id) {
      setArtifactId(null);
      setDraft(EMPTY_DRAFT);
      return;
    }
    setArtifactId(a.id);
    setDraft(toDraft(a));
  };

  const saveArtifact = () =>
    startSaving(async () => {
      setError(null);
      const res = await createBrandArtifact(brandId, { name: naming ?? "", ...draft }).catch(() => ({
        ok: false as const,
        error: "We couldn't reach the server. Try again.",
      }));
      if (!res.ok) return setError(res.error);
      setArtifacts((list) => [res.artifact, ...(list ?? [])]);
      setArtifactId(res.artifact.id);
      setNaming(null);
    });

  const write = () =>
    startStarting(async () => {
      setError(null);
      if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check the settings.");
      const res = await startRun({
        brandId,
        productId: product.id,
        artifactId,
        settings: parsed.data,
        // The first photo is the default; only a changed one is stored.
        referenceImageUrl: photo && photo !== product.images[0] ? photo : null,
      }).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      if (!res.ok) return setError(res.error);
      onStarted(res.runId, tell);
    });

  return (
    <section aria-labelledby={`${uid}-h`} className="space-y-5 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={`${uid}-h`} className="font-semibold">
            Create ad
          </h2>
          <p className="text-sm text-muted-foreground">The agent writes briefs first. Nothing is drawn until you click Generate.</p>
        </div>
        {onClose && (
          <Button variant="ghost" size="icon-sm" aria-label="Close Create ad" onClick={onClose}>
            <XIcon aria-hidden />
          </Button>
        )}
      </div>

      {!!artifacts?.length && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Saved artifacts</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {artifacts.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-pressed={artifactId === a.id}
                onClick={() => pick(a)}
                className={cn(
                  "inline-flex h-8 max-w-64 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
                  artifactId === a.id ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-muted",
                )}
              >
                <BookmarkIcon className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{a.name}</span>
              </button>
            ))}
            <Button variant="link" size="sm" className="h-8 px-1" onClick={onManage}>
              Manage
            </Button>
          </div>
          {artifactId && <p className="text-xs text-muted-foreground">Changes below apply to this run only.</p>}
        </div>
      )}

      {/* md+: Variations | Goal, then Offer | Reference photo, so it all fits above the fold. */}
      <div className="grid gap-5 md:grid-cols-2 md:gap-x-8">
      <VariationsField
        value={n}
        onChange={(v) => set({ ideasCount: v })}
        hint={`${n} angle variation${n === 1 ? "" : "s"} · about ${TYPICAL_AD_SECONDS} s · about $${(n * product.costPerAd).toFixed(2)}`}
      />

      <GoalField id={`${uid}-goal`} draft={draft} onChange={set} onSale={() => requestAnimationFrame(() => offerRef.current?.focus())} />

      <div className="min-w-0">
      {showOffer ? (
        <OfferFields id={`${uid}-offer`} offer={draft.offer} onChange={(offer) => set({ offer })} inputRef={offerRef} />
      ) : (
        <Button
          variant="link"
          size="sm"
          className="h-auto px-0"
          onClick={() => {
            setOfferOpen(true);
            requestAnimationFrame(() => offerRef.current?.focus());
          }}
        >
          <PlusIcon aria-hidden /> Add an offer
        </Button>
      )}
      </div>

      {product.images.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Reference photo</p>
          <div className="flex items-center gap-3">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote store images
              <img src={photo} alt="" className="size-16 rounded-md border bg-muted object-contain" />
            ) : (
              <ImageIcon className="size-6 text-muted-foreground" aria-hidden />
            )}
            {product.images.length > 1 && (
              <Button variant="outline" size="sm" aria-expanded={choosing} onClick={() => setChoosing((c) => !c)}>
                Change
              </Button>
            )}
          </div>
          {choosing && (
            <ul className="flex flex-wrap gap-2" aria-label="Product photos">
              {product.images.map((url, i) => (
                <li key={url}>
                  <button
                    type="button"
                    aria-label={`Photo ${i + 1}`}
                    aria-pressed={photo === url}
                    onClick={() => {
                      setPhoto(url);
                      setChoosing(false);
                    }}
                    className={cn("rounded-md border-2", photo === url ? "border-foreground" : "border-transparent hover:border-muted-foreground/40")}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- remote store images */}
                    <img src={url} alt="" className="size-14 rounded bg-muted object-contain" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      </div>

      <div className="space-y-2">
        <label htmlFor={`${uid}-tell`} className="text-sm font-medium">
          Tell the agent what you want <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <Textarea
          id={`${uid}-tell`}
          value={tell}
          maxLength={2000}
          rows={2}
          placeholder="e.g. lean into gifting, keep it playful"
          onChange={(e) => setTell(e.currentTarget.value)}
          onKeyDown={tabFillsPlaceholder(setTell)}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        {naming === null ? (
          <Button variant="ghost" size="sm" disabled={!parsed.success || !differsFromDefaults(parsed.data)} onClick={() => setNaming("")}>
            <BookmarkIcon aria-hidden /> Save as artifact
          </Button>
        ) : (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              saveArtifact();
            }}
          >
            <Input
              autoFocus
              aria-label="Artifact name"
              className="h-8 w-48"
              placeholder="e.g. Holiday sale"
              maxLength={ARTIFACT_NAME_MAX}
              value={naming}
              onChange={(e) => setNaming(e.currentTarget.value)}
              onKeyDown={(e) => e.key === "Escape" && setNaming(null)}
            />
            <Button size="sm" type="submit" disabled={saving || !naming.trim()}>
              {saving && <Spinner />} Save
            </Button>
            <Button size="sm" variant="ghost" type="button" onClick={() => setNaming(null)}>
              Cancel
            </Button>
          </form>
        )}
        <Button size="pill" onClick={write} disabled={starting}>
          {starting && <Spinner />} Write briefs →
        </Button>
      </div>
    </section>
  );
}
