"use client";

import { CheckIcon, CircleDashedIcon, MinusIcon, XIcon } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { fillInMyself, retryResearch } from "@/app/brands/[brandId]/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  FIRECRAWL_SKIPPED,
  RESEARCH_STALE_MS,
  RESEARCH_STEPS,
  stepIndex,
  type StepState,
} from "@/lib/research/steps";
import { cn } from "@/lib/utils";
import { requestResearchRestart } from "./research-events";
import type { LiveBrand } from "./use-live-brand";

type RowStatus = "pending" | "running" | "done" | "skipped" | "failed";

/** The research checklist (spec §1.3), driven by `brands.research_step`. */
export function ResearchPanel({ brand }: { brand: LiveBrand }) {
  const now = useNow(brand.research_status === "researching");
  const stale = brand.research_status === "researching" && now - Date.parse(brand.updated_at) > RESEARCH_STALE_MS;
  const failed = brand.research_status === "research_failed";
  const finished = brand.research_status === "needs_confirmation" || brand.research_status === "ready";
  const current = stepIndex(brand.research_step);
  const filledInByUser = finished && brand.research_step !== "done";
  const skippedBranding = brand.research_warnings.includes(FIRECRAWL_SKIPPED);

  const rows = RESEARCH_STEPS.map(({ step, label }, i) => {
    let status: RowStatus;
    if (finished && brand.research_step !== "done" && i >= current) {
      // "Fill it in myself": research stopped at this step on purpose.
      status = i === current ? "failed" : "pending";
    } else if (finished || i < current) {
      status = step === "branding" && skippedBranding ? "skipped" : "done";
    } else if (i === current) {
      status = failed || stale ? "failed" : brand.research_status === "researching" ? "running" : "pending";
    } else {
      status = "pending";
    }
    // Saved times belong to the last finished run; don't show them during a new one.
    const saved =
      brand.research_status === "researching" ? undefined : brand.timings.find((t: StepState) => t.step === step)?.ms;
    const ms =
      status === "running" && step !== "detect" ? now - Date.parse(brand.updated_at) : (brand.liveTimings[step] ?? (status !== "pending" ? saved : undefined));
    return { step, label, status, ms };
  });

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 sm:p-8">
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">
          {filledInByUser
            ? "Over to you"
            : finished
              ? "Research done"
              : failed || stale
                ? "Research stopped"
                : "Researching your store"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {filledInByUser
            ? "We saved the catalog and what we could read from the site. You'll fill in the rest on the setup screen, which is on its way."
            : finished
            ? "Next: check your brand and pick products. The setup screen is on its way."
            : failed || stale
              ? "Something went wrong part of the way through. What we got so far is saved."
              : "This takes about a minute. You can leave this page; it keeps going."}
        </p>
      </div>

      <ol className="divide-y rounded-lg border">
        {rows.map((row) => (
          <li key={row.step} className="flex gap-3 p-4">
            <StatusIcon status={row.status} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className={cn("text-sm font-medium", row.status === "pending" && "text-muted-foreground")}>
                  {row.label}
                </span>
                {row.ms !== undefined && row.status !== "pending" && (
                  <span className="text-xs tabular-nums text-muted-foreground" suppressHydrationWarning>{seconds(row.ms)}</span>
                )}
              </div>
              <RowDetail row={row} brand={brand} stale={stale} />
            </div>
          </li>
        ))}
      </ol>

      {(failed || stale) && brand.research_step !== "inferring" && <RetryButtons brand={brand} />}
    </div>
  );
}

function RowDetail({ row, brand, stale }: { row: { step: string; status: RowStatus }; brand: LiveBrand; stale: boolean }) {
  const muted = "text-sm text-muted-foreground";
  switch (row.step) {
    case "detect":
      return (
        <p className={muted}>
          Shopify{brand.productsCount > 0 ? ` · ${brand.productsCount} products` : ""}
        </p>
      );
    case "catalog":
      if (row.status === "failed") return <p className="text-sm text-destructive">{brand.research_error ?? "Couldn't read the catalog."}</p>;
      return <p className={muted}>Product titles, prices, sale prices and images</p>;
    case "branding":
      if (row.status === "skipped") {
        return (
          <p className={muted}>
            Skipped: we couldn&apos;t read the site&apos;s styling. You&apos;ll pick colours on the next screen.
          </p>
        );
      }
      return <p className={muted}>Colours and fonts from the site</p>;
    case "inferring":
      if (row.status === "failed") {
        return (
          <div className="space-y-3">
            <p className="text-sm text-destructive">
              {stale ? "This took too long." : (brand.research_error ?? "We couldn't write your brand profile.")}
            </p>
            {brand.research_status !== "needs_confirmation" && <RetryButtons brand={brand} fillIn={!stale} />}
          </div>
        );
      }
      return (
        <p className={muted}>
          {row.status === "done" && brand.one_liner ? brand.one_liner : "Voice, audience and proof points, written from your site"}
        </p>
      );
    case "suggesting":
      return <p className={muted}>3 products to start with, each with a reason</p>;
    default:
      return null;
  }
}

function RetryButtons({ brand, fillIn = false }: { brand: LiveBrand; fillIn?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const retry = () =>
    startTransition(async () => {
      setError(null);
      const res = await retryResearch(brand.id);
      if (!res.ok) return setError(res.error);
      requestResearchRestart(); // the chat sends a message, which starts research
    });
  const fill = () =>
    startTransition(async () => {
      setError(null);
      const res = await fillInMyself(brand.id);
      if (!res.ok) setError(res.error);
    });

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={retry} disabled={pending}>
          Retry
        </Button>
        {fillIn && (
          <Button size="sm" variant="outline" onClick={fill} disabled={pending}>
            Fill it in myself
          </Button>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function StatusIcon({ status }: { status: RowStatus }) {
  const base = "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full";
  switch (status) {
    case "done":
      return (
        <span className={cn(base, "bg-foreground text-background")} aria-label="Done">
          <CheckIcon className="size-3" />
        </span>
      );
    case "running":
      return (
        <span className={base} aria-label="Running">
          <Spinner className="size-4" />
        </span>
      );
    case "skipped":
      return (
        <span className={cn(base, "border text-muted-foreground")} aria-label="Skipped">
          <MinusIcon className="size-3" />
        </span>
      );
    case "failed":
      return (
        <span className={cn(base, "bg-destructive text-white")} aria-label="Failed">
          <XIcon className="size-3" />
        </span>
      );
    default:
      return (
        <span className={cn(base, "text-muted-foreground")} aria-label="Waiting">
          <CircleDashedIcon className="size-4" />
        </span>
      );
  }
}

/** The current time, ticking every second while `active`. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

function seconds(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
