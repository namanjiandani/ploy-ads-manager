"use client";

import Link from "next/link";
import { useState } from "react";
import type { ChatUIMessage } from "@/lib/chat/tools";
import type { BrandStatus, ResearchStep, StepState } from "@/lib/research/steps";
import { cn } from "@/lib/utils";
import { ChatPanel } from "./chat-panel";
import { ResearchPanel } from "./research-panel";
import { useLiveBrand } from "./use-live-brand";

export type WorkspaceBrand = {
  id: string;
  domain: string;
  store_url: string;
  research_status: BrandStatus;
  research_step: ResearchStep;
  research_error: string | null;
  research_warnings: string[];
  updated_at: string;
  name: string | null;
  one_liner: string | null;
  productsCount: number;
  /** Step times saved by the last finished research run. */
  timings: StepState[];
};

type Tab = "chat" | "ads";

/**
 * Two panes (spec §1.1): chat on the left at about 400 px, the work panel on
 * the right. Below `md` they become two tabs; both stay mounted so the chat
 * keeps streaming while the other tab is open.
 */
export function Workspace({ brand: initial, initialMessages }: { brand: WorkspaceBrand; initialMessages: ChatUIMessage[] }) {
  const brand = useLiveBrand(initial);
  const [tab, setTab] = useState<Tab>("chat");

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← Brands
        </Link>
        <span className="truncate font-medium">{brand.name ?? brand.domain}</span>
        <a
          href={brand.store_url}
          target="_blank"
          rel="noreferrer"
          className="hidden truncate text-sm text-muted-foreground hover:underline sm:inline"
        >
          {brand.domain}
        </a>
      </header>

      <nav className="flex shrink-0 border-b md:hidden" aria-label="Workspace">
        {(["chat", "ads"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            aria-pressed={tab === t}
            className={cn(
              "flex-1 py-2 text-sm font-medium capitalize",
              tab === t ? "border-b-2 border-foreground" : "text-muted-foreground",
            )}
          >
            {t}
          </button>
        ))}
      </nav>

      <div className="flex min-h-0 flex-1">
        <section
          aria-label="Chat"
          className={cn("min-h-0 w-full flex-col border-r md:flex md:w-[400px] md:shrink-0", tab === "chat" ? "flex" : "hidden")}
        >
          <ChatPanel brand={brand} initialMessages={initialMessages} />
        </section>
        <section
          aria-label="Work panel"
          className={cn("min-h-0 flex-1 flex-col overflow-y-auto md:flex", tab === "ads" ? "flex" : "hidden")}
        >
          <ResearchPanel brand={brand} />
        </section>
      </div>
    </div>
  );
}
