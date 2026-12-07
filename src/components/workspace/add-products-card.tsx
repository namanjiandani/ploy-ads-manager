"use client";

import { CheckIcon, PackagePlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatUIMessage } from "@/lib/chat/tools";

type AddPart = Extract<ChatUIMessage["parts"][number], { type: "tool-addProducts" }>;

/**
 * The `addProducts` call in the chat (R9 D10). The picker sheet is in the
 * work panel; this card says so and points there.
 */
export function AddProductsCard({ part, onShowPanel }: { part: AddPart; onShowPanel: () => void }) {
  if (part.state === "output-available") {
    const { titles, cancelled } = part.output;
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
        <CheckIcon className="size-3.5 shrink-0" />
        <span>{cancelled || !titles.length ? "Closed without adding products" : `Added ${titles.join(", ")}`}</span>
      </div>
    );
  }
  if (part.state !== "input-available") return null;
  return (
    <div className="space-y-2 rounded-lg border bg-card p-3 text-sm shadow-card">
      <p className="eyebrow">Your input</p>
      <div className="flex items-start gap-2">
        <PackagePlusIcon className="mt-0.5 size-3.5 shrink-0" />
        <span>Check the products in the panel, then click Add.</span>
      </div>
      <Button size="sm" variant="outline" onClick={onShowPanel}>
        Review →
      </Button>
    </div>
  );
}
