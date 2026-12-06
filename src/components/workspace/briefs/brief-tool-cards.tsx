"use client";

import { CheckIcon, FileTextIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ANGLE_LABELS } from "@/lib/briefs/rules";
import type { GeneratePart, WriteBriefsPart } from "./brief-calls";
import type { EditorStatus } from "./brief-editor";

/** The writeBriefs call in the chat: a spinner, then one line per product. */
export function WriteBriefsCard({ part }: { part: WriteBriefsPart }) {
  if (part.state === "input-streaming" || part.state === "input-available") {
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <Spinner className="size-3.5" /> Writing briefs…
      </div>
    );
  }
  if (part.state === "output-error") {
    return <p className="text-sm text-muted-foreground">Brief writing stopped unexpectedly.</p>;
  }
  if (part.state !== "output-available") return null;
  const out = part.output;
  return (
    <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3 text-sm">
      {out.perProduct.map((r) => (
        <div key={r.productId} className="flex items-start gap-2">
          {r.error ? (
            <XIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />
          ) : (
            <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span className="min-w-0">
            {r.error ?? `${r.title}: ${r.angles.map((a) => ANGLE_LABELS[a].toLowerCase()).join(", ")}`}
          </span>
        </div>
      ))}
      {out.error && <p className="text-destructive">{out.error}</p>}
    </div>
  );
}

/**
 * The generateAds call in the chat (pause 2, spec §1.5): "9 briefs ready for
 * 3 products" with Generate and Cancel while it waits; the editor is on the
 * right. Only the newest call gets buttons.
 */
export function GenerateAdsCard({
  part,
  current,
  status,
  busy,
  onGenerate,
  onCancel,
  onShowPanel,
}: {
  part: GeneratePart;
  current: boolean;
  status: EditorStatus | null;
  busy: boolean;
  onGenerate: () => void;
  onCancel: () => void;
  onShowPanel: () => void;
}) {
  if (part.state === "approval-requested") {
    if (!current) return <p className="text-sm text-muted-foreground">These briefs were replaced by a newer set.</p>;
    return (
      <div className="space-y-2 rounded-lg border bg-card p-3 text-sm shadow-card">
        <p className="eyebrow">Step 2 of 3 · Your input</p>
        <div className="flex items-start gap-2">
          <FileTextIcon className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {status ? `${status.count} brief${status.count === 1 ? "" : "s"} ready. ` : "Briefs ready. "}Review them on
            the right
            <span className="md:hidden"> (Ads tab)</span>.
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="pill" onClick={onGenerate} disabled={busy || !status?.canGenerate}>
            Generate
          </Button>
          <Button size="sm" variant="outline" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button size="sm" variant="ghost" className="md:hidden" onClick={onShowPanel}>
            Review →
          </Button>
        </div>
        {status?.reason && status.count > 0 && <p className="text-xs text-muted-foreground">{status.reason}</p>}
      </div>
    );
  }
  if (part.state === "approval-responded") {
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <Spinner className="size-3.5" /> {part.approval.approved ? "Starting the ads…" : "Cancelled"}
      </div>
    );
  }
  if (part.state === "output-denied") {
    return <p className="text-sm text-muted-foreground">Generate cancelled.</p>;
  }
  if (part.state === "output-error") {
    return <p className="text-sm text-muted-foreground">Starting the ads failed.</p>;
  }
  if (part.state === "output-available") {
    const out = part.output;
    if ("error" in out) return <p className="text-sm text-destructive">{out.error}</p>;
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <CheckIcon className="size-3.5 shrink-0" /> {out.adIds.length} ad{out.adIds.length === 1 ? "" : "s"} started
      </div>
    );
  }
  return null;
}
