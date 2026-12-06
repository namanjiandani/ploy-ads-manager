"use client";

import Link from "next/link";
import { useState } from "react";
import type { ChatUIMessage } from "@/lib/chat/tools";
import type { SetupMode } from "@/lib/setup/types";
import type { BrandStatus, ResearchStep, StepState } from "@/lib/research/steps";
import { cn } from "@/lib/utils";
import { markProductRetried } from "@/lib/briefs/chat-patch";
import { failedBriefs, writingBriefs } from "./briefs/brief-calls";
import { BriefEditor } from "./briefs/brief-editor";
import { usePauseTwo } from "./briefs/pause-two";
import { AdsLibrary } from "./ads/ads-library";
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
  const pauseTwo = usePauseTwo(chat, brand.id);
  // A suggested message for the chat box (Rewrite brief on a failed card).
  const [draft, setDraft] = useState<{ text: string; n: number } | null>(null);

  // What the work panel shows (spec §1.1). The setup screen is open while the
  // brand waits for confirmation (also after "Fill it in myself", where the
  // agent never called confirmSetup), or while a confirmSetup call waits for
  // its output (a later campaign, spec §2.4).
  const openCalls = openSetupCalls(chat.messages);
  const open = openCalls.at(-1) ?? null;
  const status = brand.research_status;
  // After setup: the brief editor while a generateAds approval waits
  // (pause 2), a "writing briefs" state while writeBriefs runs, else the
  // campaign.
  const writing = writingBriefs(chat.messages);
  type View =
    | { kind: "research" }
    | { kind: "setup"; mode: SetupMode }
    | { kind: "briefs"; campaignId: string }
    | { kind: "writing" }
    | { kind: "campaign" };
  const view: View =
    status === "researching" || status === "research_failed"
      ? { kind: "research" }
      : status === "needs_confirmation" && !confirmed
        ? { kind: "setup", mode: "brand_and_campaign" }
        : open && open.toolCallId !== confirmed?.callId
          ? { kind: "setup", mode: status === "needs_confirmation" ? "brand_and_campaign" : open.mode }
          : pauseTwo.pending
            ? { kind: "briefs", campaignId: pauseTwo.pending.campaignId }
            : writing
              ? { kind: "writing" }
              : { kind: "campaign" };

  // A pause switches phones to the tab that holds it (spec §1.1).
  // Adjusted during render when a pause opens (no effect needed).
  const pauseOpen = view.kind === "setup" || view.kind === "briefs" ? view.kind : null;
  const [wasPauseOpen, setWasPauseOpen] = useState(pauseOpen);
  if (pauseOpen !== wasPauseOpen) {
    setWasPauseOpen(pauseOpen);
    if (pauseOpen) setTab("ads");
  }

  /**
   * The setup screen saved (the server action also closed the calls in the
   * stored chat). Resume the agent: the waiting call in the last message
   * gets its output, which sends it automatically (spec §2.1). With no call
   * there (the user chatted since, the agent never opened the screen as
   * after "Fill it in myself", or a brand researched before E4), a
   * `confirmSetup` call is added at the end of the chat and answered the
   * same way, so the agent always resumes from the tool's result (#48).
   */
  const onConfirmed = (campaignId: string) => {
    const last = chat.messages.at(-1);
    const inLast =
      last?.role === "assistant" ? openCalls.find((c) => last.parts.some((p) => "toolCallId" in p && p.toolCallId === c.toolCallId)) : undefined;
    if (inLast) {
      setConfirmed({ campaignId, callId: inLast.toolCallId });
      void chat.addToolOutput({ tool: "confirmSetup", toolCallId: inLast.toolCallId, output: { campaignId } });
      return;
    }
    const older = openCalls.map((c) => c.toolCallId);
    // Derived from the campaign id, so a second Confirm of the same campaign
    // can't add a second call.
    const toolCallId = `confirm-${campaignId}`;
    setConfirmed({ campaignId, callId: toolCallId });
    const added: ChatUIMessage = {
      id: `msg-confirm-${campaignId}`,
      role: "assistant",
      parts: [
        {
          type: "tool-confirmSetup",
          toolCallId,
          state: "input-available",
          input: { brandId: brand.id, mode: open?.mode ?? "brand_and_campaign" },
        },
      ],
    };
    chat.setMessages([
      ...chat.messages.map((m) => ({
        ...m,
        parts: m.parts.map((p) =>
          p.type === "tool-confirmSetup" && older.includes(p.toolCallId)
            ? ({ ...p, state: "output-available", output: { campaignId } } as typeof p)
            : p,
        ),
      })),
      ...(chat.messages.some((m) => m.id === added.id) ? [] : [added]),
    ]);
    void chat.addToolOutput({ tool: "confirmSetup", toolCallId, output: { campaignId } });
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
          <ChatPanel brand={brand} chat={chat} onShowPanel={() => setTab("ads")} pauseTwo={pauseTwo} draft={draft} />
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
          {view.kind === "briefs" && (
            <BriefEditor
              key={pauseTwo.pending?.toolCallId}
              brandId={brand.id}
              campaignId={view.campaignId}
              failed={failedBriefs(chat.messages, view.campaignId)}
              busy={chat.busy || pauseTwo.answering}
              error={pauseTwo.error}
              flushRef={pauseTwo.flushRef}
              onStatus={pauseTwo.setStatus}
              onRetried={(productId, retried) =>
                // The browser's copy too: Generate sends the newest message
                // back, and it must not undo the server's fix.
                chat.setMessages((ms) => markProductRetried(ms, view.campaignId, productId, retried).messages)
              }
              onGenerate={pauseTwo.generate}
              onCancel={pauseTwo.cancel}
            />
          )}
          {view.kind === "writing" && (
            <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-8" aria-busy>
              <p className="text-sm text-muted-foreground">Writing briefs. This takes about 10-30 seconds.</p>
              <div className="h-48 animate-pulse rounded-lg bg-muted" />
              <div className="h-48 animate-pulse rounded-lg bg-muted" />
            </div>
          )}
          {view.kind === "campaign" && (
            <AdsLibrary
              brandId={brand.id}
              refreshKey={`${confirmed?.campaignId ?? ""}:${chat.messages.length}:${chat.status}`}
              busy={chat.busy}
              onAsk={(text) => void chat.sendMessage({ text })}
              onDraft={(text) => {
                setDraft((d) => ({ text, n: (d?.n ?? 0) + 1 }));
                setTab("chat");
              }}
            />
          )}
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
