"use client";

import Link from "next/link";
import { useState } from "react";
import type { ChatUIMessage } from "@/lib/chat/tools";
import type { SetupMode } from "@/lib/setup/types";
import type { BrandStatus, ResearchStep, StepState } from "@/lib/research/steps";
import { cn } from "@/lib/utils";
import { CampaignPanel } from "./campaign-panel";
import { ChatPanel } from "./chat-panel";
import { ResearchPanel } from "./research-panel";
import { SetupPanel } from "./setup/setup-panel";
import { useLiveBrand } from "./use-live-brand";
import { useWorkspaceChat } from "./use-workspace-chat";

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
  const chat = useWorkspaceChat(brand, initialMessages);
  const [tab, setTab] = useState<Tab>("chat");
  // Set by Confirm, before the brand row and the chat catch up.
  const [confirmed, setConfirmed] = useState<{ campaignId: string; callId: string | null } | null>(null);

  // What the work panel shows (spec §1.1). The setup screen is open while the
  // brand waits for confirmation (also after "Fill it in myself", where the
  // agent never called confirmSetup), or while a confirmSetup call waits for
  // its output (a later campaign, spec §2.4).
  const openCalls = openSetupCalls(chat.messages);
  const open = openCalls.at(-1) ?? null;
  const status = brand.research_status;
  const view: { kind: "research" } | { kind: "setup"; mode: SetupMode } | { kind: "campaign" } =
    status === "researching" || status === "research_failed"
      ? { kind: "research" }
      : status === "needs_confirmation" && !confirmed
        ? { kind: "setup", mode: "brand_and_campaign" }
        : open && open.toolCallId !== confirmed?.callId
          ? { kind: "setup", mode: status === "needs_confirmation" ? "brand_and_campaign" : open.mode }
          : { kind: "campaign" };

  // A pause switches phones to the tab that holds it (spec §1.1).
  // Adjusted during render when the setup screen opens (no effect needed).
  const setupOpen = view.kind === "setup";
  const [wasSetupOpen, setWasSetupOpen] = useState(setupOpen);
  if (setupOpen !== wasSetupOpen) {
    setWasSetupOpen(setupOpen);
    if (setupOpen) setTab("ads");
  }

  /**
   * The setup screen saved (the server action also closed the calls in the
   * stored chat). Resume the agent: the waiting call in the last message
   * gets its output, which sends it automatically (spec §2.1). With no call
   * there (the user chatted since, or filled the kit in by hand), a short
   * message tells the agent instead.
   */
  const onConfirmed = (campaignId: string) => {
    setConfirmed({ campaignId, callId: open?.toolCallId ?? null });
    const last = chat.messages.at(-1);
    const inLast =
      last?.role === "assistant" ? openCalls.find((c) => last.parts.some((p) => "toolCallId" in p && p.toolCallId === c.toolCallId)) : undefined;
    const older = openCalls.filter((c) => c !== inLast).map((c) => c.toolCallId);
    if (older.length) {
      chat.setMessages(
        chat.messages.map((m) => ({
          ...m,
          parts: m.parts.map((p) =>
            p.type === "tool-confirmSetup" && older.includes(p.toolCallId)
              ? ({ ...p, state: "output-available", output: { campaignId } } as typeof p)
              : p,
          ),
        })),
      );
    }
    if (inLast) {
      void chat.addToolOutput({ tool: "confirmSetup", toolCallId: inLast.toolCallId, output: { campaignId } });
    } else {
      void chat.sendMessage({ text: "I've confirmed the setup." });
    }
  };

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
          <ChatPanel brand={brand} chat={chat} onShowPanel={() => setTab("ads")} />
        </section>
        <section
          aria-label="Work panel"
          className={cn("min-h-0 flex-1 flex-col overflow-y-auto md:flex", tab === "ads" ? "flex" : "hidden")}
        >
          {view.kind === "research" && <ResearchPanel brand={brand} />}
          {view.kind === "setup" && (
            <SetupPanel
              // Not keyed by the call: it often arrives after the screen has
              // opened (the brand row changes first), and edits must survive.
              key={view.mode}
              brandId={brand.id}
              mode={view.mode}
              chatBusy={chat.busy}
              onConfirmed={onConfirmed}
            />
          )}
          {view.kind === "campaign" && <CampaignPanel brandId={brand.id} refreshKey={confirmed?.campaignId ?? ""} />}
        </section>
      </div>
    </div>
  );
}

/** confirmSetup calls still waiting for the user, oldest first. */
function openSetupCalls(messages: ChatUIMessage[]): { toolCallId: string; mode: SetupMode }[] {
  const out: { toolCallId: string; mode: SetupMode }[] = [];
  for (const m of messages) {
    for (const p of m.parts) {
      if (p.type === "tool-confirmSetup" && p.state === "input-available") {
        out.push({ toolCallId: p.toolCallId, mode: p.input.mode });
      }
    }
  }
  return out;
}
