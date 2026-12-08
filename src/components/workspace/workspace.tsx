"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { loadKitSummary } from "@/app/brands/[brandId]/kit-actions";
import type { KitSummary } from "@/lib/kit-summary";
import type { BrandStatus, ResearchStep, StepState } from "@/lib/research/steps";
import { isToReview } from "@/lib/brand-live/types";
import { cn } from "@/lib/utils";
import { AdDrawerHost } from "./ads/ad-drawer-host";
import { isRunning } from "./ads/ad-card";
import { AdsTab } from "./ads/ads-tab";
import { BrandKitPanel } from "./brand-kit-panel";
import { KitChip } from "./brand-tabs";
import { ProductPage } from "./products/product-page";
import { ProductsTab } from "./products/products-tab";
import { ResearchPanel } from "./research-panel";
import { KitScreen } from "./setup/kit-screen";
import { BrandLiveProvider, useBrandLiveState } from "./use-brand-live";
import { useLiveBrand } from "./use-live-brand";
import { useWorkspaceUrl, type WorkspaceView } from "./use-workspace-url";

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
export function Workspace({ brand: initial }: { brand: WorkspaceBrand }) {
  const brand = useLiveBrand(initial);
  const [kit, setKit] = useState(initial.kit);
  const approved = kit.status === "approved";
  const live = useBrandLiveState(brand.id, approved);
  const url = useWorkspaceUrl();
  // The grid the drawer was opened from, for ← / → (spec §1.7).
  const [adList, setAdList] = useState<string[] | null>(null);
  const openAd = (ad: string, list: string[]) => {
    setAdList(list);
    url.go({ ad });
  };
  const toProduct = (product: string) => url.go({ view: "products", product, create: false, filter: null, ad: null });
  // Running ads are counted apart: there is nothing to review on them yet.
  const generating = live.ads?.filter((a) => isToReview(a) && isRunning(a)).length ?? 0;
  const toReview = (live.ads?.filter(isToReview).length ?? 0) - generating;
  const status = brand.research_status;

  // Each screen (Pause 1, Products, a product, Ads, Brand kit) opens at the
  // top: the work panel is one scroll container shared by all of them.
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [approved, url.view, url.product]);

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
          <Link href="/" className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground hover:text-foreground" aria-label="All brands">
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
                onClick={() => url.go({ view: "kit", product: null, create: false, filter: null, ad: null })}
              />
              <HeaderTabs view={url.view} toReview={toReview} generating={generating} onChange={(view) => url.go({ view, product: null, create: false, filter: null, ad: null })} />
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
            // Kept mounted under a product page, so ← Products keeps search, filters and selection.
            <div hidden={!!url.product}>
              <ProductsTab brandId={brand.id} onOpen={(id) => url.go({ product: id })} onCreate={(id) => url.go({ product: id, create: true })} />
            </div>
          )}
          {approved && url.view === "products" && url.product && (
            <ProductPage
              key={url.product}
              brandId={brand.id}
              productId={url.product}
              create={url.create}
              filter={url.filter}
              onFilter={(filter) => url.go({ filter }, "replace")}
              onCreate={(create) => url.go({ create }, create ? "push" : "replace")}
              onBack={() => url.go({ product: null, create: false, filter: null, ad: null })}
              onOpenAd={openAd}
              onManage={() => url.go({ view: "kit", product: null, create: false, filter: null, ad: null })}
            />
          )}
          {approved && url.view === "ads" && (
            <AdsTab
              brandId={brand.id}
              filter={url.filter}
              onFilter={(filter) => url.go({ filter }, "replace")}
              onOpenAd={openAd}
              onCreate={(id) => url.go({ view: "products", product: id, create: true, filter: null, ad: null })}
              onRunStarted={toProduct}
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
            onRunStarted={toProduct}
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
 * The header's tabs (spec §1.1): Products, Ads (with "· N to review", and a
 * pulsing "N generating" chip while ads are drawing), Brand kit.
 */
function HeaderTabs({
  view,
  toReview,
  generating,
  onChange,
}: {
  view: WorkspaceView;
  toReview: number;
  generating: number;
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
        </button>
      ))}
    </nav>
  );
}
