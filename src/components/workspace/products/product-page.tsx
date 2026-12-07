"use client";

// Product page (spec §1.5, R10 D1, D2, D4): the place to make, review and
// iterate one product's ads. Header, the Create ad composer, the run waiting
// in review (brief editor + run session) and the ads grouped by run.
import { ArrowLeftIcon, DownloadIcon, ExternalLinkIcon, PlusIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { loadProductPage, loadProductRuns, type ProductPageData, type ProductRun } from "@/app/brands/[brandId]/product-actions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isToReview } from "@/lib/brand-live/types";
import { formatMoney } from "@/lib/price";
import { useBrandLive } from "../use-brand-live";
import type { AdFilter } from "../use-workspace-url";
import { startNextRun } from "./next-run";
import { defaultFilter, ProductAds } from "./product-ads";
import { ProductComposer } from "./product-composer";
import { queueFirstMessage, RunReview } from "./run-review";

const WAITING = new Set(["briefing", "review"]);

export function ProductPage({
  brandId,
  productId,
  create,
  filter,
  onFilter,
  onCreate,
  onBack,
  onOpenAd,
  onManage,
}: {
  brandId: string;
  productId: string;
  /** `?create=1`: the composer is open. */
  create: boolean;
  /** `?filter`, or null for the default (spec §1.5). */
  filter: AdFilter | null;
  onFilter: (f: AdFilter) => void;
  /** Opens (true) or closes the composer in the URL. */
  onCreate: (open: boolean) => void;
  onBack: () => void;
  onOpenAd: (adId: string, list: string[]) => void;
  onManage: () => void;
}) {
  const live = useBrandLive();
  const [product, setProduct] = useState<ProductPageData | null | undefined>(undefined);
  const [runInfo, setRunInfo] = useState<ProductRun[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadProductPage(brandId, productId).then((p) => !cancelled && setProduct(p));
    return () => {
      cancelled = true;
    };
  }, [brandId, productId]);

  const ads = useMemo(() => (live.ads ?? []).filter((a) => a.product_id === productId), [live.ads, productId]);
  const runs = useMemo(
    () => (live.runs ?? []).filter((r) => r.product_id === productId).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [live.runs, productId],
  );
  const waiting = runs.filter((r) => WAITING.has(r.status));
  const current = waiting.find((r) => r.id === picked) ?? waiting[0] ?? null;

  // Run labels (artifact names): read again when a run appears that isn't known yet.
  const runKey = runs.map((r) => r.id).join(",");
  useEffect(() => {
    let cancelled = false;
    void loadProductRuns(productId).then((list) => !cancelled && setRunInfo(list));
    return () => {
      cancelled = true;
    };
  }, [productId, runKey]);

  const loading = product === undefined || live.ads === undefined || live.runs === undefined;
  const composerOpen = create || (!loading && ads.length === 0 && waiting.length === 0);

  const started = async (runId: string, message: string) => {
    queueFirstMessage(runId, message);
    await live.reload();
    setPicked(runId);
    onCreate(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const newRun = async (parentRunId: string | null, ideasCount?: number) => {
    setStarting(true);
    const res = await startNextRun({ brandId, productId, parentRunId, ads, ideasCount });
    setStarting(false);
    if (!res.ok) return void toast.error(res.error);
    await started(res.runId, "");
  };

  if (product === null) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6">
        <Button variant="link" className="px-0" onClick={onBack}>
          <ArrowLeftIcon aria-hidden /> Products
        </Button>
        <p className="text-sm text-muted-foreground">This product wasn&apos;t found.</p>
      </div>
    );
  }

  const approved = ads.filter((a) => a.approved_version_id && !a.rejected_at);
  const toReview = ads.filter(isToReview).length;
  const price = product ? formatMoney(product.price, product.currency) : null;
  const zip = `/api/brands/${brandId}/approved?ids=${approved.map((a) => a.id).join(",")}`;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="space-y-3">
        <Button variant="link" className="h-auto px-0" onClick={onBack}>
          <ArrowLeftIcon aria-hidden /> Products
        </Button>
        <div className="flex flex-wrap items-center gap-4">
          {product?.packshot ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote store images
            <img src={product.packshot} alt="" className="size-16 rounded-lg border bg-muted object-contain" />
          ) : (
            <Skeleton className="size-16 rounded-lg" />
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            {product ? <h1 className="truncate text-xl font-semibold">{product.title}</h1> : <Skeleton className="h-6 w-64" />}
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              {price && <span className="text-foreground">{price}</span>}
              {product?.storeUrl && (
                <a href={product.storeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                  View in store <ExternalLinkIcon className="size-3" aria-hidden />
                </a>
              )}
              {!loading && ads.length > 0 && (
                <span>
                  {approved.length} approved · {toReview} to review
                </span>
              )}
            </p>
          </div>
          {/* Its own row on a phone, so the title keeps the width. */}
          <div className="flex w-full items-center gap-2 sm:w-auto">
            {approved.length > 0 ? (
              <Button variant="outline" asChild>
                <a href={zip} download>
                  <DownloadIcon aria-hidden /> Download approved ({approved.length})
                </a>
              </Button>
            ) : (
              <Button variant="outline" disabled>
                <DownloadIcon aria-hidden /> Download approved (0)
              </Button>
            )}
            {/* One run at a time on screen: no Create ad while one waits in review. */}
            {!loading && !composerOpen && !current && (
              <Button onClick={() => onCreate(true)}>
                <PlusIcon aria-hidden /> Create ad
              </Button>
            )}
          </div>
        </div>
      </header>

      {loading || !product ? (
        <Skeleton className="h-72 rounded-xl" />
      ) : (
        <>
          {composerOpen && (
            <ProductComposer
              brandId={brandId}
              product={product}
              onStarted={(runId, message) => void started(runId, message)}
              onClose={ads.length > 0 || waiting.length > 0 ? () => onCreate(false) : undefined}
              onManage={onManage}
            />
          )}
          {current && (
            <RunReview
              key={current.id}
              brandId={brandId}
              productId={productId}
              run={current}
              runInfo={runInfo}
              waiting={waiting}
              onSwitch={setPicked}
            />
          )}
          {ads.length > 0 && (
            <ProductAds
              ads={ads}
              runs={runInfo}
              filter={filter ?? defaultFilter(ads)}
              onFilter={onFilter}
              onOpenAd={onOpenAd}
              reload={live.reload}
              starting={starting}
              onMoreAngles={() => void newRun(runs[0]?.id ?? null)}
              onMakeAnother={(ad) => void newRun(ad.run_id, 1)}
            />
          )}
        </>
      )}
    </div>
  );
}
