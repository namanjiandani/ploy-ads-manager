"use client";

import { toast } from "sonner";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { makeProductAds } from "@/app/brands/[brandId]/product-ads-actions";
import { loadKitSummary } from "@/app/brands/[brandId]/kit-actions";
import { setOpening } from "@/components/home/opening-store";
import { isToReview, type BrandLiveData } from "@/lib/brand-live/types";
import type { KitSummary } from "@/lib/kit-summary";
import type { CatalogProduct } from "@/lib/products/catalog-types";
import type { BrandStatus, ResearchStep } from "@/lib/research/steps";
import { AdEditor } from "./ads/ad-editor";
import { AdsTab } from "./ads/ads-tab";
import { isRunning } from "./ads/ad-card";
import { BrandKitPanel } from "./brand-kit-panel";
import type { PromptDraft } from "./campaigns/brief-dialog";
import { CampaignPage } from "./campaigns/campaign-page";
import { CampaignsTab, EMPTY_PROMPT } from "./campaigns/campaigns-tab";
import { ProductAdsTab, type TemplatePicks } from "./product-ads/product-ads-tab";
import { Rail } from "./rail";
import { ResearchPanel } from "./research-panel";
import { BrandScreen, useKitScreen, type Destination } from "./setup/brand-screen";
import { BrandLiveProvider, useBrandLiveState } from "./use-brand-live";
import { useLiveBrand, type LiveBrand } from "./use-live-brand";
import { useWorkspaceUrl, type WorkspacePatch } from "./use-workspace-url";

/** Clears everything a screen opened. */
const CLEAR = { campaign: null, product: null, filter: null, ad: null } satisfies Partial<WorkspacePatch>;

/**
 * Kits approved in this tab. Coming back to the page restores the payload it was
 * opened with, which can still say draft. Not `router.refresh()`: changing the URL
 * with `pushState` while a refresh loads leaves the screen on the old URL.
 */
const approvedKits = new Map<string, KitSummary>();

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
  productsCount: number;
  /** The kit's approval state and glance fields. Not live: it changes only through this tab's own actions. */
  kit: KitSummary;
};

/**
 * The brand workspace (spec §1.1, R12). While the kit is a draft it shows
 * research, then the brand screen; once approved, the rail opens Campaigns,
 * Product ads, Ads and the Brand kit. Everything else is URL state (`useWorkspaceUrl`), so
 * switching pages or opening a campaign or an ad never remounts this
 * component.
 */
export function Workspace({ brand: initial, live: initialLive }: { brand: WorkspaceBrand; live: BrandLiveData | null }) {
  const brand = useLiveBrand(initial);
  const [kit, setKit] = useState(() => (initial.kit.status === "draft" ? (approvedKits.get(initial.id) ?? initial.kit) : initial.kit));
  useEffect(() => {
    if (kit.status === "approved") approvedKits.set(initial.id, kit);
  }, [initial.id, kit]);
  const approved = kit.status === "approved";
  const researched = brand.research_status === "needs_confirmation" || brand.research_status === "ready";
  const state = useBrandLiveState(brand.id, approved || researched, initialLive);
  const live = useMemo(() => ({ ...state, primary: kit.primary, colors: kit.colors }), [state, kit.primary, kit.colors]);
  const url = useWorkspaceUrl();
  const { go } = url;
  const [prompt, setPrompt] = useState<PromptDraft>(EMPTY_PROMPT);
  const [picks, setPicks] = useState<TemplatePicks>({});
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
  }, [approved, url.view, url.campaign, url.product]);

  // The opening screen has done its job (home/opening-store.tsx).
  useEffect(() => setOpening(null), []);

  const makeCampaign = (text: string) => {
    setPrompt({ ...EMPTY_PROMPT, text });
    go({ ...CLEAR, view: "campaigns" });
  };
  const making = useRef(new Map<string, { id: string; templates: string[]; pending: boolean }>());
  // The set's page opens on the click, with its empty frames; the server follows (spec §1.5c).
  const makeSet = async (product: CatalogProduct, templates: string[]) => {
    // One set at a time per product. If the answer to a request got lost, asking again for the same thing reuses its id.
    const busy = making.current.get(product.id);
    if (busy?.pending) return go({ ...CLEAR, view: "products", campaign: busy.id });
    const id = busy && busy.templates.join() === templates.join() ? busy.id : crypto.randomUUID();
    making.current.set(product.id, { id, templates, pending: true });
    state.putCampaign({
      id,
      origin: "product",
      status: "writing",
      title: product.title,
      description: "",
      prompt: null,
      goal: null,
      offer: null,
      position: null,
      templates,
      error: null,
      created_at: new Date().toISOString(),
      products: [{ id: product.id, title: product.title, productType: product.productType, image: product.image }],
    });
    go({ ...CLEAR, view: "products", campaign: id });
    const res = await makeProductAds({ id, brandId: brand.id, productId: product.id, templates }).catch(() => null);
    if (res) making.current.delete(product.id);
    else making.current.set(product.id, { id, templates, pending: false });
    if (res?.ok) {
      // Next time this product starts from the suggestions again.
      setPicks((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== product.id)));
      return void state.reload();
    }
    toast.error(res?.error ?? "We couldn't reach the server. Try again.");
    // Back to the templates, still picked, unless the user has moved on.
    if (new URLSearchParams(window.location.search).get("campaign") === id) go({ ...CLEAR, view: "products", product: product.id }, "replace");
    void state.reload();
  };
  const onBrandConfirmed = (view: Destination, text?: string) => {
    const now = new Date().toISOString();
    setKit((k) => ({ ...k, status: "approved", confirmedAt: now, updatedAt: now }));
    void loadKitSummary(brand.id).then((k) => k && setKit(k));
    setIdeasAskedAt(Date.now());
    if (text) setPrompt({ ...EMPTY_PROMPT, text });
    go({ ...CLEAR, view }, "replace");
    void state.reload();
  };

  return (
    <BrandLiveProvider value={live}>
      <div className="flex h-dvh flex-col-reverse bg-background sm:flex-row">
        {(approved || researched) && (
          <Rail name={name} logoUrl={kit.logoUrl} view={approved ? url.view : "kit"} toReview={toReview} locked={!approved} onChange={(view) => go({ ...CLEAR, view })} />
        )}
        <main ref={mainRef} inert={approved && !!state.data?.ads.some((a) => a.id === url.ad)} className="min-h-0 min-w-0 flex-1 overflow-y-auto text-base">
          {!approved && <Setup brand={brand} researched={researched} onConfirmed={onBrandConfirmed} />}
          {approved && (
            <div key={`${url.view}:${url.campaign ?? ""}:${url.product ?? ""}`} className="animate-in duration-200 ease-snap fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none">
              {url.view === "campaigns" && !url.campaign && (
                <CampaignsTab
                  brandId={brand.id}
                  prompt={prompt}
                  onPrompt={setPrompt}
                  onOpen={(campaign) => go({ campaign })}
                  ideasAskedAt={ideasAskedAt}
                  onIdeasAsked={() => setIdeasAskedAt(Date.now())}
                />
              )}
              {url.view === "products" && !url.campaign && (
                <ProductAdsTab
                  brandId={brand.id}
                  productId={url.product}
                  picks={picks}
                  onPicks={setPicks}
                  onProduct={(product) => go({ product })}
                  onOpen={(campaign) => go({ campaign, product: null })}
                  onMake={(product, templates) => void makeSet(product, templates)}
                />
              )}
              {(url.view === "campaigns" || url.view === "products") && url.campaign && (
                <CampaignPage
                  brandId={brand.id}
                  campaignId={url.campaign}
                  backLabel={url.view === "products" ? "Product ads" : "Campaigns"}
                  onBack={() => go({ ...CLEAR, view: url.view })}
                  onOpenAd={openAd}
                  onMoreTemplates={(product) => go({ ...CLEAR, view: "products", product })}
                />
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
            onClose={() => go({ ad: null, ...(url.view === "campaigns" && !url.campaign && openAdCampaign ? { campaign: openAdCampaign.id, view: openAdCampaign.origin === "product" ? "products" : "campaigns" } : {}) })}
          />
        )}
      </div>
    </BrandLiveProvider>
  );
}

/** Research, then the brand screen. The checklist stays up until the brand cards are here, so there's no gap between them. */
function Setup({ brand, researched, onConfirmed }: { brand: LiveBrand; researched: boolean; onConfirmed: (view: Destination, text?: string) => void }) {
  const [watched] = useState(!researched);
  const screen = useKitScreen(researched ? brand.id : null);
  if (!researched || (watched && !screen.data && !screen.error)) return <ResearchPanel brand={brand} opening={researched} />;
  return <BrandScreen brandId={brand.id} screen={screen} onConfirmed={onConfirmed} />;
}
