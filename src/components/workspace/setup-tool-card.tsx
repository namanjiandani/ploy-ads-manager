"use client";

import { CheckIcon, ClipboardListIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatUIMessage } from "@/lib/chat/tools";

type SetupPart = Extract<ChatUIMessage["parts"][number], { type: "tool-confirmSetup" }>;

/**
 * The `confirmSetup` call in the chat (pause 1, spec §2.1). The screen itself
 * is in the work panel; this card says so, and Review takes the eye there
 * (on a phone, by switching tabs).
 */
export function SetupToolCard({
  part,
  kitApproved,
  onShowPanel,
}: {
  part: SetupPart;
  /** R7 D2: an approved kit means this call opens only the new campaign. */
  kitApproved: boolean;
  onShowPanel: () => void;
}) {
  if (part.state === "output-available") {
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <CheckIcon className="size-3.5 shrink-0" />
        <span>{part.output.cancelled ? "Closed without creating a campaign" : "Setup confirmed"}</span>
      </div>
    );
  }
  if (part.state === "output-error") {
    return <p className="text-sm text-muted-foreground">Setup was closed without confirming.</p>;
  }
  const campaignOnly = kitApproved;
  return (
    <div className="space-y-2 rounded-lg border bg-card p-3 text-sm shadow-card">
      <p className="eyebrow">{campaignOnly ? "New campaign · Your input" : "Step 1 of 3 · Your input"}</p>
      <div className="flex items-start gap-2">
        <ClipboardListIcon className="mt-0.5 size-3.5 shrink-0" />
        <span>
          {campaignOnly
            ? "Set up the new campaign in the panel, then click Confirm."
            : "Check your brand and products in the panel, then click Confirm."}
        </span>
      </div>
      <Button size="sm" variant="outline" onClick={onShowPanel}>
        Review →
      </Button>
    </div>
  );
}
