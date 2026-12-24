"use client";

import { CheckIcon, CircleDashedIcon, MinusIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { fillInMyself, resumeResearch, retryResearch } from "@/app/brands/[brandId]/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import {
  FIRECRAWL_SKIPPED,
  RESEARCH_STALE_MS,
  RESEARCH_STEPS,
  stepIndex,
  type StepState,
} from "@/lib/research/steps";
import type { KitColors, KitFonts } from "@/lib/brand-kit";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { LiveBrand } from "./use-live-brand";
import { useNow } from "./use-now";

type RowStatus = "pending" | "running" | "done" | "skipped" | "failed";

/** What a run usually takes end to end (R6 §3.1); the header compares against it. */
const TYPICAL_RESEARCH_MS = 70_000;

/** The research checklist (spec §1.3), driven by `brands.research_step`. */
export function ResearchPanel({ brand }: { brand: LiveBrand }) {
  // Spec §5.4: opened on a researching brand, make sure something is running
  // it. The claim makes a repeat (a reload, two tabs, Strict Mode's second
  // mount) a no-op, and a run startBrand already began is left alone. Only
  // the status at open counts: Retry starts its own run.
  const [openedResearching] = useState(brand.research_status === "researching");
  const [startError, setStartError] = useState<string | null>(null);
  const resume = useCallback(
    () =>
      resumeResearch(brand.id)
        .then((res) => (res.ok ? null : res.error))
        .catch(() => "We couldn't reach the server. Try again.")
        .then(setStartError),
    [brand.id],
  );
  useEffect(() => {
    if (openedResearching) void resume();
  }, [openedResearching, resume]);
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

  const running = brand.research_status === "researching" && !stale;
  const results = useResearchResults(brand.id, current, finished);
  useTabTitle(running ? `Researching… · ${brand.domain}` : null);
  const doneCount = rows.filter((r) => r.status === "done" || r.status === "skipped").length;
  // Seen in this tab (or saved by the last run); a reload mid-run counts from there.
  const elapsed = rows.reduce((n, r) => n + (r.status !== "pending" && r.ms !== undefined ? r.ms : 0), 0);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 sm:p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">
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
            ? "We saved the catalog and what we could read from the site. You'll fill in the rest on the setup screen."
            : finished
            ? "Next: check your brand and pick products."
            : failed || stale
              ? "Something went wrong part of the way through. What we got so far is saved."
              : "You can leave this page; it keeps going."}
        </p>
      </div>

      {startError && running && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm">
          <p className="min-w-0 flex-1 text-destructive">{startError}</p>
          <Button size="sm" onClick={() => void resume()}>
            Try again
          </Button>
        </div>
      )}

      {(running || finished) && !filledInByUser && (
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-medium tabular-nums" suppressHydrationWarning>
              {clock(elapsed)}
              <span className="font-normal text-muted-foreground"> · usually about {clock(TYPICAL_RESEARCH_MS)}</span>
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {doneCount} of {RESEARCH_STEPS.length} steps
            </span>
          </div>
          <Progress value={(doneCount / RESEARCH_STEPS.length) * 100} aria-label="Research progress" />
        </div>
      )}

      <ol className="divide-y rounded-xl border bg-card shadow-card">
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
              <RowDetail row={row} brand={brand} stale={stale} results={results} />
            </div>
          </li>
        ))}
      </ol>

      {(failed || stale) && brand.research_step !== "inferring" && <RetryButtons brand={brand} />}
    </div>
  );
}

function RowDetail({
  row,
  brand,
  stale,
  results,
}: {
  row: { step: string; status: RowStatus };
  brand: LiveBrand;
  stale: boolean;
  results: ResearchResults;
}) {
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
      if (row.status === "done" && results.packshots.length > 0) {
        // The products as they arrived (R6 §3.1).
        return (
          <ul className="flex gap-1.5 overflow-hidden" aria-label="Product photos found">
            {results.packshots.map((url) => (
              <li key={url} className="size-11 shrink-0 overflow-hidden rounded-md border bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail */}
                <img src={url} alt="" className="size-full object-cover" loading="lazy" />
              </li>
            ))}
          </ul>
        );
      }
      return <p className={muted}>Product titles, prices, sale prices and images</p>;
    case "branding":
      if (row.status === "skipped") {
        // Calm, not an error: the next screen asks for colours instead (R6 §3.1).
        return (
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="check">Skipped</Badge>
            We couldn&apos;t read the site&apos;s styling. You&apos;ll pick colours next.
          </p>
        );
      }
      if (row.status === "done" && results.kit) return <BrandingResult colors={results.kit.colors} fonts={results.kit.fonts} />;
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

/** Swatches, and the font names set in their own faces when the browser has them. */
function BrandingResult({ colors, fonts }: { colors: KitColors; fonts: KitFonts }) {
  const swatches = Object.values(colors).filter((c): c is string => !!c);
  return (
    <div className="flex flex-wrap items-center gap-3">
      {swatches.length > 0 && (
        <span className="flex -space-x-1">
          {swatches.map((c, i) => (
            <span key={i} className="size-5 rounded-full border-2 border-card shadow-sm" style={{ backgroundColor: c }} title={c} />
          ))}
        </span>
      )}
      {fonts.heading && (
        <span className="text-sm font-semibold" style={{ fontFamily: `"${fonts.heading}", var(--font-sans)` }}>
          {fonts.heading}
        </span>
      )}
      {fonts.body && fonts.body !== fonts.heading && (
        <span className="text-sm text-muted-foreground" style={{ fontFamily: `"${fonts.body}", var(--font-sans)` }}>
          {fonts.body}
        </span>
      )}
    </div>
  );
}

type ResearchResults = { packshots: string[]; kit: { colors: KitColors; fonts: KitFonts } | null };

/**
 * What research found so far, read once each part exists: product photos
 * after the catalog step, colours and fonts once the kit is saved (at the
 * end of the run). Not Realtime: these tables aren't published, and one read
 * per step is enough.
 */
function useResearchResults(brandId: string, current: number, finished: boolean): ResearchResults {
  const [packshots, setPackshots] = useState<string[]>([]);
  const [kit, setKit] = useState<ResearchResults["kit"]>(null);
  const pastCatalog = finished || current > stepIndex("catalog");

  useEffect(() => {
    if (!pastCatalog) return;
    let cancelled = false;
    void createClient()
      .from("products")
      .select("images")
      .eq("brand_id", brandId)
      .limit(8)
      .then(({ data }) => {
        if (cancelled || !data) return;
        const urls = data
          .map((p) => (Array.isArray(p.images) ? (p.images as { url?: string }[]) : [])[0]?.url)
          .filter((u): u is string => !!u);
        setPackshots(urls);
      });
    return () => {
      cancelled = true;
    };
  }, [pastCatalog, brandId]);

  useEffect(() => {
    if (!finished) return;
    let cancelled = false;
    void createClient()
      .from("brand_kits")
      .select("colors, fonts")
      .eq("brand_id", brandId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data?.colors && data.fonts) {
          setKit({ colors: data.colors as KitColors, fonts: data.fonts as KitFonts });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [finished, brandId]);

  return { packshots, kit };
}

/** Sets the tab's title while `title` is given, and puts the old one back after. */
function useTabTitle(title: string | null) {
  useEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
}

function RetryButtons({ brand, fillIn = false }: { brand: LiveBrand; fillIn?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const retry = () =>
    startTransition(async () => {
      setError(null);
      const res = await retryResearch(brand.id).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      if (!res.ok) setError(res.error);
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
        <span className={cn(base, "bg-status-check text-status-check-foreground")} aria-label="Skipped">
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

/** "1:10" */
function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function seconds(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
