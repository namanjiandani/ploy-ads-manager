"use client";

import { CheckIcon, MinusIcon, XIcon } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import type { ChatUIMessage } from "@/lib/chat/tools";

type ResearchPart = Extract<ChatUIMessage["parts"][number], { type: "tool-researchStore" }>;

/**
 * The research tool call in the chat: one line per finished step, from the
 * tool's preliminary results (spec §1.3). The checklist with times is in the
 * work panel.
 */
export function ResearchToolCard({ part }: { part: ResearchPart }) {
  if (part.state === "input-streaming" || part.state === "input-available") {
    return <Line icon={<Spinner className="size-3.5" />} text="Starting research…" />;
  }
  if (part.state === "output-error") {
    return <Line icon={<XIcon className="size-3.5 text-destructive" />} text="Research stopped unexpectedly." />;
  }
  if (part.state !== "output-available") return null;

  const out = part.output;
  const running = part.preliminary || out.status === "running";
  return (
    <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3">
      {out.lines.map((line, i) => (
        <Line key={i} icon={stepIcon(out.steps[i]?.status)} text={line} />
      ))}
      {running && <Line icon={<Spinner className="size-3.5" />} text="Working…" />}
      {out.status === "failed" && out.reason && out.steps.at(-1)?.status !== "failed" && (
        <Line icon={<XIcon className="size-3.5 text-destructive" />} text={out.reason} />
      )}
    </div>
  );
}

function stepIcon(status: "done" | "skipped" | "failed" | undefined) {
  if (status === "skipped") return <MinusIcon className="size-3.5" />;
  if (status === "failed") return <XIcon className="size-3.5 text-destructive" />;
  return <CheckIcon className="size-3.5" />;
}

function Line({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span>
      <span className="min-w-0">{text}</span>
    </div>
  );
}
