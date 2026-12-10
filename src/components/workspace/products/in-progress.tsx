"use client";

// In progress (spec §1.5, §1.9, #211): one row per open run, newest first.
// A run is open while it's writing briefs, waiting in review (a draft), or
// generated with any of its ads still queued, drawing or checking text.
// The product page lists its product's runs; the Ads tab lists the brand's.
import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { loadRunRows, type RunRowInfo } from "@/app/brands/[brandId]/workspace-actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { BrandAd, BrandRun } from "@/lib/brand-live/types";
import { cn } from "@/lib/utils";
import { isRunning } from "../ads/ad-card";
import { runLabel } from "./run-review";

export type OpenRun = { run: BrandRun; drawn: number; total: number };

/** The open runs among `runs`, newest first, with how many of each run's ads are done. */
export function openRuns(runs: BrandRun[] | undefined, ads: BrandAd[] | undefined): OpenRun[] {
  if (!runs || !ads) return [];
  const byRun = new Map<string, BrandAd[]>();
  for (const a of ads) if (a.run_id) byRun.set(a.run_id, [...(byRun.get(a.run_id) ?? []), a]);
  return runs
    .flatMap((run) => {
      const own = byRun.get(run.id) ?? [];
      const drawing = own.filter(isRunning).length;
      const open = run.status === "briefing" || run.status === "review" || (run.status === "generated" && drawing > 0);
      return open ? [{ run, drawn: own.length - drawing, total: own.length }] : [];
    })
    .sort((a, b) => b.run.created_at.localeCompare(a.run.created_at));
}

/** Drafts: runs waiting in review for the user (spec §1.1 "N drafts" chip). */
export function draftCount(runs: BrandRun[] | undefined): number {
  return runs?.filter((r) => r.status === "review").length ?? 0;
}

export function InProgress({
  rows,
  showProduct,
  max,
  onOpen,
}: {
  rows: OpenRun[];
  /** The Ads tab names each row's product; the product page already does. */
  showProduct: boolean;
  /** Rows shown before Show all (N). */
  max?: number;
  onOpen: (runId: string) => void;
}) {
  const [all, setAll] = useState(false);
  const [info, setInfo] = useState<Record<string, RunRowInfo>>({});

  // Product and artifact names: read again when a run shows up that isn't known yet.
  const missing = useMemo(
    () =>
      rows
        .map((r) => r.run.id)
        .filter((id) => !(id in info))
        .sort()
        .join(","),
    [rows, info],
  );
  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    void loadRunRows(missing.split(",")).then((more) => !cancelled && setInfo((i) => ({ ...i, ...more })));
    return () => {
      cancelled = true;
    };
  }, [missing]);

  if (!rows.length) return null;
  const drafts = rows.filter((r) => r.run.status === "review").length;
  const shown = max && !all ? rows.slice(0, max) : rows;

  return (
    <section aria-labelledby="in-progress-h" className="space-y-2">
      <div className="flex items-baseline gap-2">
        <h2 id="in-progress-h" className="text-sm font-semibold">
          In progress
        </h2>
        {drafts > 0 && (
          <p className="text-sm text-muted-foreground">
            {drafts} draft{drafts === 1 ? "" : "s"} waiting for you
          </p>
        )}
      </div>
      <ul className="divide-y rounded-xl border bg-card">
        {shown.map(({ run, drawn, total }) => {
          const i = info[run.id];
          // A run writing or waiting on its briefs opens on a click anywhere
          // in its row (#273); its Open button is the keyboard way in.
          const openable = run.status === "briefing" || run.status === "review";
          return (
            <li
              key={run.id}
              className={cn("flex min-h-14 items-center gap-3 px-3 py-2", openable && "cursor-pointer transition-colors hover:bg-muted/50")}
              onClick={openable ? () => onOpen(run.id) : undefined}
            >
              {showProduct &&
                (i?.packshot ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote store images
                  <img src={i.packshot} alt="" className="size-10 shrink-0 rounded-md border bg-muted object-contain" />
                ) : (
                  <span className="size-10 shrink-0 rounded-md border bg-muted" aria-hidden />
                ))}
              <div className="min-w-0 flex-1">
                {showProduct && <p className="truncate text-sm font-medium">{i?.productTitle ?? " "}</p>}
                <p className="truncate text-xs text-muted-foreground">{runLabel(i, run.created_at)}</p>
              </div>
              <RowState run={run} drawn={drawn} total={total} onOpen={() => onOpen(run.id)} />
            </li>
          );
        })}
      </ul>
      {max && rows.length > max && (
        <Button variant="link" size="sm" className="h-auto px-0" onClick={() => setAll((a) => !a)}>
          {all ? "Show fewer" : `Show all (${rows.length})`}
        </Button>
      )}
    </section>
  );
}

function RowState({ run, drawn, total, onOpen }: OpenRun & { onOpen: () => void }) {
  // The row opens the run too: the button stops its click there.
  const open = (e: MouseEvent) => {
    e.stopPropagation();
    onOpen();
  };
  if (run.status === "briefing") {
    return (
      <span className="flex shrink-0 items-center gap-3 text-sm">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Spinner className="size-3.5" /> Writing briefs…
        </span>
        <Button size="sm" variant="outline" onClick={open} aria-label="Open run: writing briefs">
          Open
        </Button>
      </span>
    );
  }
  if (run.status === "review") {
    const ads = `${run.ideas_count} ad${run.ideas_count === 1 ? "" : "s"}`;
    return (
      <span className="flex shrink-0 items-center gap-3 text-sm">
        <span className="hidden text-muted-foreground sm:inline">Check briefs · {ads}</span>
        <Button size="sm" onClick={open} aria-label={`Open draft: check briefs, ${ads}`}>
          Open
        </Button>
      </span>
    );
  }
  // Its ads are already in the grid: nothing to open.
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
      <span className="relative flex size-1.5" aria-hidden>
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:animate-none" />
        <span className="relative inline-flex size-1.5 rounded-full bg-current" />
      </span>
      Generating {drawn}/{total}
    </span>
  );
}
