"use client";

// The run view (spec §1.5a, #211): one run on the whole work panel. The
// composer (`?product=<id>&create=1`), then the brief review (`?run=<id>`),
// under a back link to where it was opened from.
import { ArrowLeftIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { loadProductPage, loadProductRuns, type ProductPageData, type ProductRun } from "@/app/brands/[brandId]/product-actions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBrandLive } from "../use-brand-live";
import { ProductComposer } from "./product-composer";
import { queueFirstMessage, RunReview } from "./run-review";

export type RunViewTarget = { create: string } | { run: string };

export function RunView({
  brandId,
  target,
  backLabel,
  onBack,
  onRunStarted,
  onGenerated,
  onDone,
  onGone,
  onManage,
}: {
  brandId: string;
  /** The product whose composer shows, or the run whose briefs show. */
  target: RunViewTarget;
  /** "Ads", "Products", or null for the product's title. */
  backLabel: string | null;
  onBack: () => void;
  /** Write briefs made the run: the URL becomes `?run=` (replace). */
  onRunStarted: (runId: string) => void;
  /** Generate here closed the run: to Ads → To review, where its ads draw in. */
  onGenerated: () => void;
  /** Discard run here closed the run: back to the back link's page. */
  onDone: () => void;
  /** The run closed elsewhere (its product page), or isn't the visitor's (null: Products). */
  onGone: (productId: string | null) => void;
  onManage: () => void;
}) {
  const live = useBrandLive();
  const runId = "run" in target ? target.run : null;
  const run = runId ? live.runs?.find((r) => r.id === runId) : undefined;
  const productId = "create" in target ? target.create : run?.product_id;
  const [product, setProduct] = useState<ProductPageData | null | undefined>(undefined);
  const [runInfo, setRunInfo] = useState<ProductRun[]>([]);
  const acted = useRef(false);

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    void loadProductPage(brandId, productId).then((p) => !cancelled && setProduct(p));
    return () => {
      cancelled = true;
    };
  }, [brandId, productId]);

  useEffect(() => {
    if (!productId || !runId) return;
    let cancelled = false;
    void loadProductRuns(productId).then((list) => !cancelled && setRunInfo(list));
    return () => {
      cancelled = true;
    };
  }, [productId, runId]);

  // A run that isn't (or is no longer) waiting: Generate here goes to Ads →
  // To review, Discard here back to the back link's page; a run closed
  // elsewhere goes to its product page.
  const status = run?.status;
  const runsLoaded = live.runs !== undefined;
  useEffect(() => {
    if (!runId || !runsLoaded) return;
    if (!status) return onGone(null);
    if (status === "generated" || status === "cancelled") {
      if (!acted.current) onGone(productId ?? null);
      else if (status === "generated") onGenerated();
      else onDone();
    }
  }, [runId, runsLoaded, status, productId, onGenerated, onDone, onGone]);

  const started = async (id: string, message: string) => {
    queueFirstMessage(id, message);
    // The composer stays locked until this navigates (#273), so a failed reload still goes on.
    await live.reload().catch(() => {});
    onRunStarted(id);
  };

  if (product === null) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-4 p-4 sm:p-6">
        <BackLink label={backLabel ?? "Products"} onClick={onBack} />
        <p className="text-sm text-muted-foreground">This product wasn&apos;t found.</p>
      </div>
    );
  }

  const open = run && (run.status === "briefing" || run.status === "review");

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      <header className="space-y-3">
        <BackLink label={backLabel ?? product?.title ?? "…"} onClick={onBack} />
        <div className="flex items-center gap-3">
          {product?.packshot ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote store images
            <img src={product.packshot} alt="" className="size-12 shrink-0 rounded-lg border bg-muted object-contain" />
          ) : (
            <Skeleton className="size-12 shrink-0 rounded-lg" />
          )}
          {product ? <h1 className="min-w-0 truncate text-lg font-semibold">{product.title}</h1> : <Skeleton className="h-6 w-64" />}
        </div>
      </header>

      {!product ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : "create" in target ? (
        <ProductComposer brandId={brandId} product={product} onStarted={(id, message) => void started(id, message)} onManage={onManage} />
      ) : open ? (
        <RunReview
          key={run.id}
          brandId={brandId}
          productId={product.id}
          run={run}
          runInfo={runInfo}
          onAct={() => {
            acted.current = true;
          }}
        />
      ) : (
        <Skeleton className="h-96 rounded-xl" />
      )}
    </div>
  );
}

function BackLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="link" className="h-auto max-w-full justify-start px-0" onClick={onClick}>
      <ArrowLeftIcon aria-hidden /> <span className="truncate">{label}</span>
    </Button>
  );
}
