"use client";

// Ads tab (spec §1.9, R10 D1, #211): every ad of the brand, newest first,
// under In progress (the brand's open runs), with status pills, Product / Angle / Artifact menus, Select + Download (.zip)
// and Create ad. Cards decide in place; a click opens the drawer over the tab.
import { CheckIcon, DownloadIcon, PlusIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { loadAdsTabNames } from "@/app/brands/[brandId]/workspace-actions";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { BrandAd } from "@/lib/brand-live/types";
import { ANGLE_LABELS } from "@/lib/briefs/rules";
import type { AdAngle } from "@/lib/jobs/library-types";
import { cn } from "@/lib/utils";
import { InProgress, openRuns } from "../products/in-progress";
import { EMPTY, matches } from "../products/product-ads";
import { PickProductSheet } from "../products/pick-product-sheet";
import { startNextRun } from "../products/next-run";
import { useBrandLive } from "../use-brand-live";
import { useNow } from "../use-now";
import type { AdFilter } from "../use-workspace-url";
import { AdCard, EditHint, isRunning } from "./ad-card";
import { useDecide } from "./use-decide";

const ALL = "all";
const CUSTOM = "custom";

const PILLS: { id: AdFilter; label: string }[] = [
  { id: "approved", label: "Approved" },
  { id: "to_review", label: "To review" },
  { id: "rejected", label: "Rejected" },
  { id: "all", label: "All" },
];

type Names = { products: Record<string, string>; artifacts: Record<string, string> };

export function AdsTab({
  brandId,
  filter,
  onFilter,
  onOpenAd,
  onCreate,
  onOpenRun,
}: {
  brandId: string;
  /** `?filter`, or null for the default (Approved when anything is approved). */
  filter: AdFilter | null;
  onFilter: (f: AdFilter) => void;
  /** Opens the drawer; `list` is the grid's order, for ← / →. */
  onOpenAd: (adId: string, list: string[]) => void;
  /** A product was picked in the sheet (spec §1.4b). */
  onCreate: (productId: string) => void;
  /** A run's view, back link "← Ads": Open on an In progress row, or Make another. */
  onOpenRun: (runId: string) => void;
}) {
  const live = useBrandLive();
  const [picking, setPicking] = useState(false);
  const [names, setNames] = useState<Names>({ products: {}, artifacts: {} });
  const [product, setProduct] = useState(ALL);
  const [angle, setAngle] = useState(ALL);
  const [artifact, setArtifact] = useState(ALL);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const ads = useMemo(() => [...(live.ads ?? [])].reverse(), [live.ads]);
  const artifactOf = useMemo(() => new Map((live.runs ?? []).map((r) => [r.id, r.artifact_id])), [live.runs]);
  const now = useNow(ads.some(isRunning));
  const inProgress = useMemo(() => openRuns(live.runs, live.ads), [live.runs, live.ads]);
  const progress = <InProgress rows={inProgress} showProduct max={5} onOpen={onOpenRun} />;

  // Names for the cards and menus: read again when a product or artifact shows up that isn't known yet.
  // Keyed on the unknown ids, not a boolean: an ad for another new product
  // that lands while a read is in flight still gets its own read.
  const missing = [
    ...new Set(
      ads.flatMap((a) => {
        const art = a.run_id ? artifactOf.get(a.run_id) : null;
        return [...(a.product_id in names.products ? [] : [a.product_id]), ...(art && !(art in names.artifacts) ? [art] : [])];
      }),
    ),
  ]
    .sort()
    .join(",");
  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    void loadAdsTabNames(brandId).then((n) => !cancelled && setNames(n));
    return () => {
      cancelled = true;
    };
  }, [brandId, missing]);

  const makeAnother = async (ad: BrandAd) => {
    const res = await startNextRun({ brandId, productId: ad.product_id, parentRunId: ad.run_id, ads, ideasCount: 1 });
    if (!res.ok) return void toast.error(res.error);
    await live.reload();
    onOpenRun(res.runId);
  };
  // The tab stays mounted (hidden) under the run view, so the sheet closes itself.
  const pick = (productId: string) => {
    setPicking(false);
    onCreate(productId);
  };
  const decide = useDecide(live.reload, (ad) => void makeAnother(ad));

  const status = filter ?? (ads.some((a) => a.approved_version_id && !a.rejected_at) ? "approved" : "to_review");
  const artifactKey = (a: BrandAd) => (a.run_id && artifactOf.get(a.run_id)) || CUSTOM;
  const byMenus = ads.filter(
    (a) => (product === ALL || a.product_id === product) && (angle === ALL || a.angle === angle) && (artifact === ALL || artifactKey(a) === artifact),
  );
  const shown = byMenus.filter((a) => matches(a, status));
  const counts = Object.fromEntries(PILLS.map((p) => [p.id, byMenus.filter((a) => matches(a, p.id)).length])) as Record<AdFilter, number>;
  const list = shown.map((a) => a.id);

  const productOptions = [...new Set(ads.map((a) => a.product_id))]
    .map((id) => ({ id, title: names.products[id] ?? "…" }))
    .sort((a, b) => a.title.localeCompare(b.title));
  const angleOptions = [...new Set(ads.flatMap((a) => (a.angle ? [a.angle] : [])))] as AdAngle[];
  const artifactOptions = [...new Set(ads.map(artifactKey))].map((id) => ({ id, name: id === CUSTOM ? "Custom" : (names.artifacts[id] ?? "…") }));

  // Download: the selection, else every approved ad shown. No ids: the whole brand.
  const approvedShown = shown.filter((a) => a.approved_version_id && !a.rejected_at);
  const picked = selecting && selected.size ? ads.filter((a) => selected.has(a.id) && a.approved_version_id && !a.rejected_at) : approvedShown;
  const whole = !(selecting && selected.size) && product === ALL && angle === ALL && artifact === ALL && (status === "approved" || status === "all");
  const zip = `/api/brands/${brandId}/approved${whole ? "" : `?ids=${picked.map((a) => a.id).join(",")}`}`;

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (live.ads && ads.length === 0) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
        {progress}
        <div className="flex flex-col items-center gap-4 p-6 text-center">
        <p className="max-w-sm text-sm text-muted-foreground">No ads yet. Pick a product to generate your first set of on-brand ads.</p>
        <Button onClick={() => setPicking(true)}>
          <PlusIcon aria-hidden /> Create ad
        </Button>
        </div>
        <PickProductSheet brandId={brandId} open={picking} onOpenChange={setPicking} onPick={pick} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Ads</h1>
        <Button
          variant={selecting ? "secondary" : "outline"}
          aria-pressed={selecting}
          onClick={() => {
            setSelecting((s) => !s);
            setSelected(new Set());
          }}
        >
          {selecting ? `${selected.size} selected · Done` : "Select"}
        </Button>
        {picked.length > 0 ? (
          <Button variant="outline" asChild>
            <a href={zip} download>
              <DownloadIcon aria-hidden /> Download (.zip) · {picked.length}
            </a>
          </Button>
        ) : (
          <Button variant="outline" disabled>
            <DownloadIcon aria-hidden /> Download (.zip)
          </Button>
        )}
        <Button onClick={() => setPicking(true)}>
          <PlusIcon aria-hidden /> Create ad
        </Button>
      </div>
      <PickProductSheet brandId={brandId} open={picking} onOpenChange={setPicking} onPick={pick} />

      {progress}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status">
          {PILLS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={status === p.id}
              onClick={() => onFilter(p.id)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
                status === p.id ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-muted",
              )}
            >
              {p.label}
              <span className="tabular-nums opacity-60">{counts[p.id]}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Menu label="Product" value={product} onChange={setProduct} all="All products" options={productOptions.map((p) => ({ value: p.id, label: p.title }))} />
          <Menu label="Angle" value={angle} onChange={setAngle} all="All angles" options={angleOptions.map((a) => ({ value: a, label: ANGLE_LABELS[a] }))} />
          <Menu label="Artifact" value={artifact} onChange={setArtifact} all="All artifacts" options={artifactOptions.map((a) => ({ value: a.id, label: a.name }))} />
        </div>
      </div>

      {!selecting && <EditHint ads={shown} />}

      {live.ads === undefined ? null : shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{EMPTY[status]}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((ad) => {
            const art = artifactKey(ad);
            // The angle is already a badge on the card: here only the version and a saved artifact.
            const line = [ad.version_no ? `v${ad.version_no}` : null, art !== CUSTOM ? names.artifacts[art] : null]
              .filter(Boolean)
              .join(" · ");
            const isSelected = selected.has(ad.id);
            return (
              <li key={ad.id} className="relative space-y-1">
                <AdCard
                  ad={ad}
                  now={now}
                  pending={!!decide.pending[ad.id]}
                  onRetry={() => void decide.retry(ad)}
                  onDismiss={() => void decide.dismiss(ad)}
                  onRewrite={() => onOpenAd(ad.id, list)}
                  onOpen={() => (selecting ? toggle(ad.id) : onOpenAd(ad.id, list))}
                  openHint={!selecting}
                  review={
                    selecting
                      ? undefined
                      : {
                          busy: !!decide.pending[ad.id],
                          onApprove: () => void decide.approve(ad),
                          onReject: () => void decide.reject(ad),
                          onRestore: () => void decide.restore(ad),
                        }
                  }
                />
                {selecting && (
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={isSelected ? "Unselect" : "Select"}
                    onClick={() => toggle(ad.id)}
                    className={cn(
                      "absolute top-2 left-2 flex size-6 items-center justify-center rounded-md border-2 border-white shadow",
                      isSelected ? "bg-foreground text-background" : "bg-background/80",
                    )}
                  >
                    {isSelected && <CheckIcon className="size-4" aria-hidden />}
                  </button>
                )}
                <p className="truncate text-xs font-medium">{names.products[ad.product_id] ?? ""}</p>
                <p className="truncate text-xs text-muted-foreground">{line}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Menu({
  label,
  value,
  onChange,
  all,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  all: string;
  options: { value: string; label: string }[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" className="h-8 min-w-36" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{all}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
