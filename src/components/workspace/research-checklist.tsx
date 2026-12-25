"use client";

import { CheckIcon, CircleDashedIcon, MinusIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import type { ResearchStep, StepState } from "@/lib/research/steps";
import { cn } from "@/lib/utils";
import { ResearchHeadline } from "./research-headline";

export type RowStatus = "pending" | "running" | "done" | "skipped" | "failed";
export type ChecklistRow = { step: StepState["step"]; label: string; status: RowStatus; detail: ReactNode };

/** Past this, "about a minute" looks wrong, so the page says it knows. About one run in ten gets here. */
const SLOW_RESEARCH_MS = 75_000;

export const RESEARCH_HINT = "You can leave this page; it keeps going.";

const WAITING: Record<StepState["step"], string> = {
  detect: "Shopify",
  catalog: "Product titles, prices, sale prices and images",
  branding: "Colours and fonts from the site",
  inferring: "Voice, audience and proof points, written from your site",
  suggesting: "3 products to start with, each with a reason",
};

/** What a step is about, until it has something to show. */
export const waitingDetail = (step: StepState["step"]) => <p className="text-sm text-muted-foreground">{WAITING[step]}</p>;

/**
 * The research page's look (spec §1.3): a headline, an estimate and bar, and one
 * row per step. Drawn from the click on, before there is a brand to follow, and
 * by the research panel after that. `running` null means research stopped.
 * `elapsed` (ms) only decides when to say it is running late; null hides the
 * estimate and bar.
 */
export function ResearchChecklist({ domain, running, hint, elapsed, rows, notice, children }: { domain: string; running: ResearchStep | null; hint: string; elapsed: number | null; rows: ChecklistRow[]; notice?: ReactNode; children?: ReactNode }) {
  const done = rows.filter((r) => r.status === "done" || r.status === "skipped").length;
  const percent = (done / rows.length) * 100;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 pt-10 sm:p-8 sm:pt-16">
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">{domain}</p>
        {running ? <ResearchHeadline step={running} /> : <h1 className="text-xl font-semibold tracking-tight">Research stopped</h1>}
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {notice}
      {elapsed !== null && (
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="text-muted-foreground" suppressHydrationWarning>
              {elapsed > SLOW_RESEARCH_MS ? "Taking a little longer than usual" : "Usually about a minute"}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {done} of {rows.length} steps
            </span>
          </div>
          <div className="relative">
            <Progress value={percent} aria-label="Research progress" />
            {/* A light over the filled part only: a long step still looks alive, and the bar claims no progress it hasn't made. */}
            {running && running !== "done" && (
              <div aria-hidden className="absolute inset-y-0 left-0 overflow-hidden rounded-full transition-[width] duration-500 ease-snap" style={{ width: `${percent}%` }}>
                <div className="size-full sweep" />
              </div>
            )}
          </div>
        </div>
      )}
      <ol className="divide-y rounded-xl border bg-card shadow-card dark:shadow-none">
        {rows.map((row) => (
          <li key={row.step} className="flex gap-3 p-4">
            <span key={row.status} className="h-fit animate-in duration-250 ease-snap fade-in-0 zoom-in-50 motion-reduce:animate-none">
              <StatusIcon status={row.status} />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className={cn("text-sm font-medium", row.status === "pending" && "text-muted-foreground")}>{row.label}</p>
              <div key={row.status} className="animate-in duration-250 ease-snap fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none">
                {row.detail}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {children}
    </div>
  );
}

function StatusIcon({ status }: { status: RowStatus }) {
  const base = "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full";
  switch (status) {
    case "done":
      return (
        <span className={cn(base, "bg-foreground text-background")} role="img" aria-label="Done">
          <CheckIcon className="size-3" />
        </span>
      );
    case "running":
      return (
        <span className={base} role="img" aria-label="Running">
          <Spinner className="size-5" />
        </span>
      );
    case "skipped":
      return (
        <span className={cn(base, "bg-status-check text-status-check-foreground")} role="img" aria-label="Skipped">
          <MinusIcon className="size-3" />
        </span>
      );
    case "failed":
      return (
        <span className={cn(base, "bg-destructive text-white")} role="img" aria-label="Failed">
          <XIcon className="size-3" />
        </span>
      );
    default:
      return (
        <span className={cn(base, "text-muted-foreground")} role="img" aria-label="Waiting">
          <CircleDashedIcon className="size-4" />
        </span>
      );
  }
}
