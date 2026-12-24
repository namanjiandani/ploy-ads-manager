"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { loadKitSummary } from "@/app/brands/[brandId]/kit-actions";
import type { KitSummary } from "@/lib/kit-summary";
import type { BrandStatus, ResearchStep, StepState } from "@/lib/research/steps";
import { isToReview, type BrandLiveData } from "@/lib/brand-live/types";
import { cn } from "@/lib/utils";
import { AdDrawerHost } from "./ads/ad-drawer-host";
import { isRunning } from "./ads/ad-card";
import { AdsTab } from "./ads/ads-tab";
import { BrandKitPanel } from "./brand-kit-panel";
import { KitChip } from "./brand-tabs";
import { draftCount } from "./products/in-progress";
import { ProductPage } from "./products/product-page";
import { ProductsTab } from "./products/products-tab";
import { RunView } from "./products/run-view";
import { ResearchPanel } from "./research-panel";
import { KitScreen } from "./setup/kit-screen";
import { BrandLiveProvider, useBrandLiveState } from "./use-brand-live";
import { useLiveBrand } from "./use-live-brand";
import { useWorkspaceUrl, type WorkspacePatch, type WorkspaceView } from "./use-workspace-url";

/** Clears everything a screen opened: product, run view, filter, drawer. */
const CLEAR = { product: null, create: false, run: null, back: null, filter: null, ad: null } satisfies Partial<WorkspacePatch>;

export type WorkspaceBrand = {
  id: string;
  domain: string;
  store_url: string;
  research_status: BrandStatus;
  research_step: ResearchStep;
  research_error: string | null;
  research_warnings: string[];
  updated_at: string;
  name: string | null;
  one_liner: string | null;
  productsCount: number;
  /** Step times saved by the last finished research run. */
  timings: StepState[];
  /** The kit's approval state and glance fields (R7 D8). Not live: it changes only through this tab's own actions. */
  kit: KitSummary;
};

/**
 * The brand workspace (spec §1.1, R10 D1, D2): one full-width work panel,
 * no chat pane. While the kit is a draft it shows research or the kit
 * screen; once approved, three tabs in the header (Products, Ads, Brand
 * kit). Everything else is URL state (`useWorkspaceUrl`), so switching tabs
 * or opening a product or an ad never remounts this component.
 */
export function Workspace({ brand: initial, live: initialLive }: { brand: WorkspaceBrand; live: BrandLiveData | null }) {
  const brand = useLiveBrand(initial);
  const [kit, setKit] = useState(initial.kit);
  const approved = kit.status === "approved";
  const live = useBrandLiveState(brand.id, approved, initialLive);
  const url = useWorkspaceUrl();
  // The grid the drawer was opened from, for ← / → (spec §1.7).
  const [adList, setAdList] = useState<string[] | null>(null);
  const openAd = (ad: string, list: string[]) => {
    setAdList(list);
    url.go({ ad });
  };
  const { go } = url;
  const toProduct = (product: string) => go({ ...CLEAR, view: "products", product });
  // Running ads are counted apart: there is nothing to review on them yet.
  // Drafts (runs in review) aren't ads: their own chip, never "to review" (#211).
  const generating = live.ads?.filter((a) => isToReview(a) && isRunning(a)).length ?? 0;
  const toReview = (live.ads?.filter(isToReview).length ?? 0) - generating;
  const drafts = draftCount(live.runs);
  const status = brand.research_status;

  // The run view (spec §1.5a): the composer or a run, opened from the
  // product page (keeps `?product`), the Products grid (`?back=products`,
  // or a run with no `?product`) or the Ads tab (`?view=ads`).
  const runTarget = url.run ? { run: url.run } : url.create && url.product ? { create: url.product } : null;
  const fromProduct = url.view === "products" && !!url.product && url.back !== "products";
  const backLabel = url.view === "ads" ? "Ads" : fromProduct ? null : "Products";
  const leaveRun = useCallback(
    (how: "push" | "replace", filter: WorkspacePatch["filter"] = null) =>
      go({ create: false, run: null, back: null, ad: null, ...(fromProduct ? { filter } : { product: null }), ...(url.view === "ads" ? { filter } : {}) }, how),
    [go, fromProduct, url.view],
  );
  const onRunStarted = useCallback(
    (run: string) => go({ run, create: false, back: null, ...(fromProduct ? {} : { product: null }) }, "replace"),
    [go, fromProduct],
  );
  // After Generate, from wherever the run was opened: Ads → To review, where
  // the run's ads draw in (owner's call, 2026-12-09). Replace, so Back
  // doesn't reopen the closed run.
  const onRunGenerated = useCallback(() => go({ ...CLEAR, view: "ads", filter: "to_review" }, "replace"), [go]);
  // After Discard: the back link's page.
  const onRunDone = useCallback(() => leaveRun("replace", "to_review"), [leaveRun]);
  const onRunGone = useCallback((product: string | null) => go({ ...CLEAR, view: "products", product }, "replace"), [go]);
  const openRun = (run: string) => go({ run, create: false, back: null, ad: null });
  const productEmpty = useCallback(() => go({ create: true, back: "products" }, "replace"), [go]);

  // Each screen (Pause 1, Products, a product, Ads, Brand kit) opens at the
  // top: the work panel is one scroll container shared by all of them.
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [approved, url.view, url.product, url.run, url.create]);

  const onKitConfirmed = () => {
    // Approved at once; then the saved kit (logo, colours) for the chip.
    const now = new Date().toISOString();
    setKit((k) => ({ ...k, status: "approved", confirmedAt: now, updatedAt: now }));
    void loadKitSummary(brand.id).then((k) => k && setKit(k));
    url.go({ view: "products" }, "replace");
  };

  return (
    <BrandLiveProvider value={live}>
      <div className="flex h-dvh flex-col">
        <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b bg-card px-4 py-2 sm:px-6">
          <Link href="/#brands" className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground hover:text-foreground" aria-label="All brands">
            <ArrowLeftIcon className="size-4" aria-hidden />
            <span className="hidden sm:inline">Brands</span>
          </Link>
          {approved ? (
            <>
              <KitChip
                kit={kit}
                fallbackName={brand.name ?? brand.domain}
                active={url.view === "kit"}
                disabled={false}
                onClick={() => go({ ...CLEAR, view: "kit" })}
              />
              <HeaderTabs view={url.view} toReview={toReview} generating={generating} drafts={drafts} onChange={(view) => go({ ...CLEAR, view })} />
            </>
          ) : (
            <span className="min-w-0 truncate font-medium">{brand.name ?? brand.domain}</span>
          )}
          <a href={brand.store_url} target="_blank" rel="noreferrer" className="ml-auto hidden truncate text-sm text-muted-foreground hover:underline sm:inline">
            {brand.domain}
          </a>
        </header>

        <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto bg-muted/30 text-base">
          {!approved && (status === "researching" || status === "research_failed") && <ResearchPanel brand={brand} />}
          {!approved && status !== "researching" && status !== "research_failed" && (
            // Pause 1 (spec §1.4, R10 D7).
            <KitScreen brandId={brand.id} onConfirmed={onKitConfirmed} />
          )}
          {approved && url.view === "products" && (
            // Kept mounted under a product page or run view, so ← Products keeps search, filters and sort.
            <div hidden={!!url.product || !!runTarget}>
              <ProductsTab
                brandId={brand.id}
                onOpen={(id, filter) => go({ product: id, filter: filter ?? null })}
                onCreate={(id) => go({ product: id, create: true, back: "products" })}
              />
            </div>
          )}
          {approved && url.view === "products" && url.product && !runTarget && (
            <ProductPage
              key={url.product}
              brandId={brand.id}
              productId={url.product}
              filter={url.filter}
              onFilter={(filter) => go({ filter }, "replace")}
              onCreate={() => go({ create: true, back: null })}
              onEmpty={productEmpty}
              onOpenRun={openRun}
              onBack={() => go(CLEAR)}
              onOpenAd={openAd}
            />
          )}
          {approved && url.view === "ads" && (
            // Kept mounted under a run view, so ← Ads keeps the menus and selection.
            <div hidden={!!runTarget}>
              <AdsTab
                brandId={brand.id}
                filter={url.filter}
                onFilter={(filter) => go({ filter }, "replace")}
                onOpenAd={openAd}
                onCreate={(id) => go({ product: id, create: true, run: null, ad: null })}
                onOpenRun={openRun}
              />
            </div>
          )}
          {approved && (url.view === "products" || url.view === "ads") && runTarget && (
            <RunView
              key={url.run ?? `create:${url.product}`}
              brandId={brand.id}
              target={runTarget}
              backLabel={backLabel}
              onBack={() => leaveRun("push")}
              onRunStarted={onRunStarted}
              onGenerated={onRunGenerated}
              onDone={onRunDone}
              onGone={onRunGone}
              onManage={() => go({ ...CLEAR, view: "kit" })}
            />
          )}
          {approved && url.view === "kit" && <BrandKitPanel brandId={brand.id} brandName={brand.name ?? brand.domain} onSaved={setKit} />}
        </main>
        {approved && url.ad && (
          <AdDrawerHost
            brandId={brand.id}
            adId={url.ad}
            list={adList}
            onMove={(ad) => url.go({ ad }, "replace")}
            onClose={() => url.go({ ad: null })}
            onOpenProduct={url.view === "ads" ? toProduct : undefined}
            onRunStarted={openRun}
          />
        )}
      </div>
    </BrandLiveProvider>
  );
}

/** "N generating" with a pulsing dot: work is happening, nothing to review yet. */
function GeneratingChip({ count, onDark }: { count: number; onDark: boolean }) {
  return (
    <span
      className={cn(
        "ml-1.5 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 align-[1px] text-xs tabular-nums",
        onDark ? "bg-background/15 text-background" : "bg-muted text-foreground",
      )}
    >
      <span className="relative flex size-1.5" aria-hidden>
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:animate-none" />
        <span className="relative inline-flex size-1.5 rounded-full bg-current" />
      </span>
      {count} generating
    </span>
  );
}

const TABS: { value: WorkspaceView; label: string }[] = [
  { value: "products", label: "Products" },
  { value: "ads", label: "Ads" },
  { value: "kit", label: "Brand kit" },
];

/**
 * The header's tabs (spec §1.1): Products, Ads (with "· N to review", a
 * pulsing "N generating" chip while ads are drawing, and "N drafts" for runs
 * waiting in review), Brand kit.
 */
function HeaderTabs({
  view,
  toReview,
  generating,
  drafts,
  onChange,
}: {
  view: WorkspaceView;
  toReview: number;
  generating: number;
  drafts: number;
  onChange: (v: WorkspaceView) => void;
}) {
  return (
    <nav aria-label="Brand" className="flex gap-1">
      {TABS.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-current={view === t.value ? "page" : undefined}
          onClick={() => onChange(t.value)}
          className={cn(
            "rounded-lg px-3 py-1.5 text-sm transition-colors",
            view === t.value ? "bg-foreground text-background" : "text-foreground hover:bg-muted",
          )}
        >
          {t.label}
          {t.value === "ads" && toReview > 0 && (
            <span className={view === "ads" ? "text-background/70" : "text-muted-foreground"}> · {toReview} to review</span>
          )}
          {t.value === "ads" && generating > 0 && <GeneratingChip count={generating} onDark={view === "ads"} />}
          {t.value === "ads" && drafts > 0 && (
            <span
              className={cn(
                "ml-1.5 inline-flex items-center rounded-full border px-2 py-0.5 align-[1px] text-xs tabular-nums",
                view === "ads" ? "border-background/30 text-background" : "border-border text-foreground",
              )}
            >
              {drafts} draft{drafts === 1 ? "" : "s"}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}
