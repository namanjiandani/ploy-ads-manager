"use client";

import { CheckIcon, ChevronRightIcon, MinusIcon, XIcon } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import type { ChatUIMessage } from "@/lib/chat/tools";
import { RESEARCH_STEPS } from "@/lib/research/steps";

type ResearchPart = Extract<ChatUIMessage["parts"][number], { type: "tool-researchStore" }>;

/**
 * The research tool call in the chat (spec §1.3). The chat points, the panel
 * shows (R6): one line while it runs ("Researching loopycases.com · 3 of 5"),
 * then "Researched loopycases.com · 5 steps · 1:12" that opens to the step
 * lines. The checklist, colours and products are in the work panel.
 */
export function ResearchToolCard({ part, domain }: { part: ResearchPart; domain: string }) {
  if (part.state === "input-streaming" || part.state === "input-available") {
    return <Line icon={<Spinner className="size-3.5" />} text={`Researching ${domain}…`} boxed />;
  }
  if (part.state === "output-error") {
    return <Line icon={<XIcon className="size-3.5 text-destructive" />} text="Research stopped unexpectedly." boxed />;
  }
  if (part.state !== "output-available") return null;

  const out = part.output;
  const running = part.preliminary || out.status === "running";
  const total = RESEARCH_STEPS.length;

  if (running) {
    const next = RESEARCH_STEPS[out.steps.length]?.label;
    return (
      <Line
        icon={<Spinner className="size-3.5" />}
        text={`Researching ${domain} · ${Math.min(out.steps.length + 1, total)} of ${total}${next ? ` · ${next.toLowerCase()}` : ""}`}
        boxed
      />
    );
  }

  const failed = out.status === "failed";
  const skipped = out.steps.filter((s) => s.status === "skipped").length;
  const ms = out.steps.reduce((sum, s) => sum + s.ms, 0);
  const summary = failed
    ? `Research stopped after ${out.steps.length} of ${total} steps`
    : `Researched ${domain} · ${out.steps.length} steps${skipped ? ` · ${skipped} skipped` : ""}`;

  return (
    <Collapsible className="rounded-lg border bg-muted/40 text-sm">
      <CollapsibleTrigger className="group flex w-full items-center gap-2 px-3 py-2 text-left">
        <span className="shrink-0 text-muted-foreground">
          {failed ? <XIcon className="size-3.5 text-destructive" /> : <CheckIcon className="size-3.5" />}
        </span>
        <span className="min-w-0 flex-1">{summary}</span>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{duration(ms)}</span>
        <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-1.5 border-t px-3 py-2">
        {out.lines.map((line, i) => (
          <Line key={i} icon={stepIcon(out.steps[i]?.status)} text={line} />
        ))}
        {failed && out.reason && out.steps.at(-1)?.status !== "failed" && (
          <Line icon={<XIcon className="size-3.5 text-destructive" />} text={out.reason} />
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function duration(ms: number) {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function stepIcon(status: "done" | "skipped" | "failed" | undefined) {
  if (status === "skipped") return <MinusIcon className="size-3.5" />;
  if (status === "failed") return <XIcon className="size-3.5 text-destructive" />;
  return <CheckIcon className="size-3.5" />;
}

function Line({ icon, text, boxed = false }: { icon: React.ReactNode; text: string; boxed?: boolean }) {
  return (
    <div className={boxed ? "flex items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm" : "flex items-start gap-2 text-sm"}>
      <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span>
      <span className="min-w-0">{text}</span>
    </div>
  );
}
