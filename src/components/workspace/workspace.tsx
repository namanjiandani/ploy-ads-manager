"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { loadKitSummary } from "@/app/brands/[brandId]/kit-actions";
import { isToReview, type BrandLiveData } from "@/lib/brand-live/types";
import type { KitSummary } from "@/lib/kit-summary";
import type { BrandStatus, ResearchStep } from "@/lib/research/steps";
import { AdEditor } from "./ads/ad-editor";
import { AdsTab } from "./ads/ads-tab";
import { isRunning } from "./ads/ad-card";
import { BrandKitPanel } from "./brand-kit-panel";
import type { PromptDraft } from "./campaigns/brief-dialog";
import { CampaignPage } from "./campaigns/campaign-page";
import { CampaignsTab, EMPTY_PROMPT } from "./campaigns/campaigns-tab";
import { ResearchPanel } from "./research-panel";
import { BrandScreen } from "./setup/brand-screen";
import { BrandLiveProvider, useBrandLiveState } from "./use-brand-live";
import { useLiveBrand } from "./use-live-brand";
import { useWorkspaceUrl, type WorkspacePatch, type WorkspaceView } from "./use-workspace-url";

/** Clears everything a screen opened. */
const CLEAR = { campaign: null, filter: null, ad: null } satisfies Partial<WorkspacePatch>;

export type WorkspaceBrand = {
  id: string;
  domain: string;
  store_url: string;
  research_status: BrandStatus;
  research_step: ResearchStep;
  research_error: string | null;
  research_warnings: string[];
  updated_at: string;
  screenshot_url: string | null;
  name: string | null;
  productsCount: number;
  /** The kit's approval state and glance fields. Not live: it changes only through this tab's own actions. */
  kit: KitSummary;
};

/**
 * The brand workspace (spec §1.1, R11 D1). While the kit is a draft it shows
 * research, then the brand screen; once approved, three tabs (Campaigns,
 * Ads, Brand kit). Everything else is URL state (`useWorkspaceUrl`), so
 * switching tabs or opening a campaign or an ad never remounts this
 * component.
 */
export function Workspace({ brand: initial, live: initialLive }: { brand: WorkspaceBrand; live: BrandLiveData | null }) {
  const brand = useLiveBrand(initial);
  const [kit, setKit] = useState(initial.kit);
  const approved = kit.status === "approved";
  const researched = brand.research_status === "needs_confirmation" || brand.research_status === "ready";
  const state = useBrandLiveState(brand.id, approved || researched, initialLive);
  const live = useMemo(() => ({ ...state, primary: kit.primary }), [state, kit.primary]);
  const url = useWorkspaceUrl();
  const { go } = url;
  const router = useRouter();
  const [prompt, setPrompt] = useState<PromptDraft>(EMPTY_PROMPT);
  const [ideasAskedAt, setIdeasAskedAt] = useState<number | null>(null);
  // The grid the editor was opened from, for ← and → (spec §1.7).
  const [adList, setAdList] = useState<string[] | null>(null);
  const openAd = (ad: string, list: string[]) => {
    setAdList(list);
    go({ ad });
  };
  const name = kit.name ?? brand.name ?? brand.domain;
  const toReview = state.data?.ads.filter((a) => isToReview(a) && !isRunning(a) && a.image_url).length ?? 0;
  const openAdCampaign = state.data?.campaigns.find((c) => c.id === state.data?.ads.find((a) => a.id === url.ad)?.campaign_id);

  // Each screen opens at the top: they share one scroll container.
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [approved, url.view, url.campaign]);

  const makeCampaign = (text: string) => {
    setPrompt({ ...EMPTY_PROMPT, text });
    go({ ...CLEAR, view: "campaigns" });
  };
  const onBrandConfirmed = (text?: string) => {
    const now = new Date().toISOString();
    setKit((k) => ({ ...k, status: "approved", confirmedAt: now, updatedAt: now }));
    void loadKitSummary(brand.id).then((k) => k && setKit(k));
    setIdeasAskedAt(Date.now());
    if (text) setPrompt({ ...EMPTY_PROMPT, text });
    go({ ...CLEAR, view: "campaigns" }, "replace");
    void state.reload();
    // Coming back to this page restores the payload it was opened with: a draft brand.
    router.refresh();
  };

  return (
    <BrandLiveProvider value={live}>
      <div className="flex h-dvh flex-col bg-background">
        {approved && (
          <header className="flex shrink-0 items-center gap-3 border-b bg-background px-4 py-2.5 sm:gap-6 sm:px-6">
            <Link href="/#brands" aria-label={`${name}. All your brands`} title="All your brands" className="flex h-9 min-w-0 items-center overflow-hidden rounded-lg font-semibold hover:opacity-70">
              {kit.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- remote store image
                <img src={kit.logoUrl} alt="" className="max-h-8 w-full max-w-24 object-contain object-left sm:max-w-32" />
              ) : (
                <span className="max-w-28 truncate">{name}</span>
              )}
            </Link>
            <Tabs view={url.view} toReview={toReview} onChange={(view) => go({ ...CLEAR, view })} />
          </header>
        )}
        <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto text-base">
          {!approved && !researched && <ResearchPanel brand={brand} />}
          {!approved && researched && <BrandScreen brandId={brand.id} onConfirmed={onBrandConfirmed} />}
          {approved && (
            <div key={`${url.view}:${url.campaign ?? ""}`} className="animate-in duration-250 fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none">
              {url.view === "campaigns" && !url.campaign && (
                <CampaignsTab
                  brandId={brand.id}
                  brandName={name}
                  prompt={prompt}
                  onPrompt={setPrompt}
                  onOpen={(campaign) => go({ campaign })}
                  ideasAskedAt={ideasAskedAt}
                  onIdeasAsked={() => setIdeasAskedAt(Date.now())}
                />
              )}
              {url.view === "campaigns" && url.campaign && (
                <CampaignPage brandId={brand.id} campaignId={url.campaign} onBack={() => go({ ...CLEAR, view: "campaigns" })} onOpenAd={openAd} />
              )}
              {url.view === "ads" && <AdsTab brandId={brand.id} filter={url.filter} onFilter={(filter) => go({ filter }, "replace")} onOpenAd={openAd} />}
              {url.view === "kit" && <BrandKitPanel brandId={brand.id} brandName={name} onSaved={setKit} onMakeCampaign={makeCampaign} />}
            </div>
          )}
        </main>
        {approved && url.ad && (
          <AdEditor
            adId={url.ad}
            list={adList}
            backLabel={url.view === "ads" ? "Ads" : (openAdCampaign?.title ?? "Campaigns")}
            onMove={(ad) => go({ ad }, "replace")}
            // A pasted link has nothing open under it: go to the ad's campaign.
            onClose={() => go({ ad: null, ...(url.view === "campaigns" && !url.campaign && openAdCampaign ? { campaign: openAdCampaign.id } : {}) })}
          />
        )}
      </div>
    </BrandLiveProvider>
  );
}

const TABS: { value: WorkspaceView; label: string }[] = [
  { value: "campaigns", label: "Campaigns" },
  { value: "ads", label: "Ads" },
  { value: "kit", label: "Brand kit" },
];

function Tabs({ view, toReview, onChange }: { view: WorkspaceView; toReview: number; onChange: (v: WorkspaceView) => void }) {
  return (
    <nav aria-label="Brand" className="ml-auto flex shrink-0 sm:ml-0 sm:gap-1">
      {TABS.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-current={view === t.value ? "page" : undefined}
          onClick={() => onChange(t.value)}
          className="rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current]:bg-foreground aria-[current]:text-background sm:px-4"
        >
          {t.label}
          {t.value === "ads" && toReview > 0 && (
            <span className="tabular-nums opacity-70">
              {" · "}
              {toReview}
              <span className="sr-only"> to review</span>
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}
