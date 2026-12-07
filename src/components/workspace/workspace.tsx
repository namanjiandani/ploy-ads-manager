"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeftIcon, PlusIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { loadKitSummary } from "@/app/brands/[brandId]/kit-actions";
import { cancelSetupCalls } from "@/app/brands/[brandId]/setup-actions";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ChatUIMessage } from "@/lib/chat/tools";
import type { KitSummary } from "@/lib/kit-summary";
import type { SetupMode } from "@/lib/setup/types";
import type { BrandStatus, ResearchStep, StepState } from "@/lib/research/steps";
import { cn } from "@/lib/utils";
import { markProductRetried } from "@/lib/briefs/chat-patch";
import { failedBriefs, writingBriefs } from "./briefs/brief-calls";
import { GenerateConfirm } from "./briefs/generate-confirm";
import { BriefEditor } from "./briefs/brief-editor";
import { ApprovedPanel } from "./ads/approved-panel";
import { BrandKitPanel } from "./brand-kit-panel";
import { BrandTabs, KitChip } from "./brand-tabs";
import { usePauseTwo } from "./briefs/pause-two";
import { AdsLibrary } from "./ads/ads-library";
import { CampaignSwitcher } from "./campaign-switcher";
import { ChatPanel } from "./chat-panel";
import { NotesList } from "./notes-list";
import { ResearchPanel } from "./research-panel";
import { SetupPanel } from "./setup/setup-panel";
import { useLiveBrand } from "./use-live-brand";
import { useNoteApproval } from "./use-note-approval";
import { useWorkspaceChat, type AttachedAd } from "./use-workspace-chat";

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
  /** The kit's approval state and glance fields (R7 D8). Not live: it changes only through this tab's own actions. */
  kit: KitSummary;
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
  const noteApproval = useNoteApproval(chat, brand.id);
  // Brand → Notes (spec §2.3), opened from the header over the ads library.
  const [notesOpen, setNotesOpen] = useState(false);
  // New campaign (spec §2.4) opens the setup screen here, without waiting
  // for the agent; Confirm then resumes the agent with the campaign id.
  // Home's New campaign links here with `?new=1` (spec §1.2, R7 D1).
  const startNew = useSearchParams().get("new") === "1";
  const [newCampaign, setNewCampaign] = useState(startNew);
  useEffect(() => {
    if (!startNew) return;
    // Once only: a reload or Back shouldn't open the screen again.
    const params = new URLSearchParams(window.location.search);
    params.delete("new");
    const query = params.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }, [startNew]);
  // The ad attached to the next chat message (spec §2.2): set by clicking a
  // card, cleared when a message is sent or the chip is removed.
  const [attached, setAttached] = useState<AttachedAd | null>(null);
  // A suggested message for the chat box (Rewrite brief on a failed card).
  // The open campaign is in the URL (`?campaign=<id>`, spec §1.1), so a
  // reload or a shared link opens it. None means the newest.
  const searchParams = useSearchParams();
  const openCampaignId = searchParams.get("campaign");
  // R7 D1: the brand-level tab is in the URL too (`?view=approved|kit`).
  const viewParam = searchParams.get("view");
  const brandTab: BrandTab = viewParam === "approved" || viewParam === "kit" ? viewParam : "campaigns";
  // The kit opened from the new-campaign screen's kit line: shown over it,
  // with the screen kept mounted so its edits survive (spec §1.4a).
  const [kitOverSetup, setKitOverSetup] = useState(false);
  // The last finished batch of renders, shown as a line at the end of the
  // chat until the next message (R6 §3). Tied to the message count so it
  // disappears without an effect once anything is sent.
  const [batchDone, setBatchDone] = useState<{ ready: number; failed: number; at: number } | null>(null);

  // What the work panel shows (spec §1.1). The setup screen is open while the
  // brand waits for confirmation (also after "Fill it in myself", where the
  // agent never called confirmSetup), or while a confirmSetup call waits for
  // its output (a later campaign, spec §2.4).
  const openCalls = openSetupCalls(chat.messages);
  // R9 D10: a waiting addProducts call opens the picker sheet on its campaign.
  const pendingAdd = openAddProductsCall(chat.messages);
  const pendingAddCampaign = pendingAdd?.campaignId ?? null;
  useEffect(() => {
    if (pendingAddCampaign) openCampaign(pendingAddCampaign, "push");
  }, [pendingAddCampaign]);
  const open = openCalls.at(-1) ?? null;
  const status = brand.research_status;
  // After setup: the brief editor while a generateAds approval waits
  // (pause 2), a "writing briefs" state while writeBriefs runs, else the
  // campaign.
  const writing = writingBriefs(chat.messages);
  // R7 D2, D9: which setup screen opens comes from the kit's own state, never
  // from the mode the agent passed (old saved calls may still carry one).
  // A Confirm in this tab approves the kit before the page reloads.
  const [kit, setKit] = useState(brand.kit);
  const kitApproved = kit.status === "approved" || confirmed !== null;
  const setupMode: SetupMode = kitApproved ? "campaign_only" : "brand_and_campaign";
  type View =
    | { kind: "research" }
    | { kind: "setup"; mode: SetupMode }
    | { kind: "briefs"; campaignId: string }
    | { kind: "writing" }
    | { kind: "notes" }
    | { kind: "kit" }
    | { kind: "approved" }
    | { kind: "campaign" };
  const view: View =
    status === "researching" || status === "research_failed"
      ? { kind: "research" }
      : status === "needs_confirmation" && !confirmed
        ? { kind: "setup", mode: "brand_and_campaign" }
        : open && open.toolCallId !== confirmed?.callId
          ? { kind: "setup", mode: setupMode }
          : newCampaign && status === "ready"
            ? { kind: "setup", mode: setupMode }
            : pauseTwo.pending
            ? { kind: "briefs", campaignId: pauseTwo.pending.campaignId }
            : writing
              ? { kind: "writing" }
              : notesOpen
                ? { kind: "notes" }
                : kitApproved && brandTab !== "campaigns"
                  ? { kind: brandTab === "kit" ? "kit" : "approved" }
                  : { kind: "campaign" };
  // The brand-level tabs show whenever no pause or agent step holds the panel.
  const showBrandTabs =
    kitApproved && (view.kind === "campaign" || view.kind === "notes" || view.kind === "kit" || view.kind === "approved");
  // Opens the setup screen in campaign-only mode at once (spec §2.4).
  const startNewCampaign = () => {
    setNewCampaign(true);
    setKitOverSetup(false);
    setNotesOpen(false);
    setTab("ads");
  };

  const goToTab = (next: BrandTab) => {
    setNotesOpen(false);
    setTab("ads");
    setBrandTab(next);
  };

  // A pause switches phones to the tab that holds it (spec §1.1).
  // Adjusted during render when a pause opens (no effect needed).
  const pauseOpen = view.kind === "setup" || view.kind === "briefs" ? view.kind : null;
  const [wasPauseOpen, setWasPauseOpen] = useState(pauseOpen);
  if (pauseOpen !== wasPauseOpen) {
    setWasPauseOpen(pauseOpen);
    if (pauseOpen) setTab("ads");
  }

  // A pause opening (R6 §2.3): the work panel goes back to its top and its
  // edge pulses once, so the eye moves from the chat to where the input is.
  const panelRef = useRef<HTMLElement>(null);
  const focusPanel = useCallback(() => {
    // After the tab switch has rendered on a phone.
    requestAnimationFrame(() => {
      const el = panelRef.current;
      if (!el) return;
      el.scrollTo({ top: 0 });
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      el.animate(
        [{ boxShadow: "inset 0 0 0 3px color-mix(in oklch, var(--foreground) 45%, transparent)" }, { boxShadow: "inset 0 0 0 3px transparent" }],
        { duration: 900, easing: "ease-out" },
      );
    });
  }, []);
  useEffect(() => {
    if (pauseOpen) focusPanel();
  }, [pauseOpen, focusPanel]);

  // Pause 2 for another campaign (e.g. "More" asked in chat for it) opens
  // that campaign, so its ads show once the editor closes.
  const pendingCampaignId = pauseTwo.pending?.campaignId ?? null;
  useEffect(() => {
    if (pendingCampaignId) openCampaign(pendingCampaignId, "replace");
  }, [pendingCampaignId]);

  /**
   * The setup screen saved (the server action also closed the calls in the
   * stored chat). Resume the agent: the waiting call in the last message
   * gets its output, which sends it automatically (spec §2.1). With no call
   * there (the user chatted since, the agent never opened the screen as
   * after "Fill it in myself", or a brand researched before E4), a
   * `confirmSetup` call is added at the end of the chat and answered the
   * same way, so the agent always resumes from the tool's result (#48).
   */
  const onConfirmed = (campaignId: string, campaignName: string) => {
    setNewCampaign(false);
    if (kit.status !== "approved") {
      // Approved at once; then the saved kit (logo, colours) for the kit line.
      const now = new Date().toISOString();
      setKit((k) => ({ ...k, status: "approved", confirmedAt: now, updatedAt: now }));
      void loadKitSummary(brand.id).then((k) => k && setKit(k));
    }
    openCampaign(campaignId, "push");
    // Opened by the header button: no agent call waits, so tell the agent in
    // words. The request carries the URL's campaign (now the new one).
    if (newCampaign && !open) {
      void chat.sendMessage({ text: `I set up a new campaign, "${campaignName}". Please write its briefs.` });
      return;
    }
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
          input: { brandId: brand.id },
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

  /**
   * Cancel on a new-campaign screen the agent opened: every waiting call
   * gets { cancelled: true } (saved by the server action too). A call in the
   * last message resumes the agent; an older one just closes.
   */
  const cancelSetup = () => {
    const last = chat.messages.at(-1);
    const inLast =
      last?.role === "assistant" ? openCalls.find((c) => last.parts.some((p) => "toolCallId" in p && p.toolCallId === c.toolCallId)) : undefined;
    const older = openCalls.map((c) => c.toolCallId).filter((id) => id !== inLast?.toolCallId);
    void cancelSetupCalls(brand.id);
    if (older.length) {
      chat.setMessages(
        chat.messages.map((m) => ({
          ...m,
          parts: m.parts.map((p) =>
            p.type === "tool-confirmSetup" && older.includes(p.toolCallId)
              ? ({ ...p, state: "output-available", output: { cancelled: true } } as typeof p)
              : p,
          ),
        })),
      );
    }
    if (inLast) void chat.addToolOutput({ tool: "confirmSetup", toolCallId: inLast.toolCallId, output: { cancelled: true } });
  };

  const refreshKey = `${confirmed?.campaignId ?? ""}:${chat.messages.length}:${chat.status}`;

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-card px-4">
        {/* One line on a phone too (R6 §2.3): the back link is an icon there and the name truncates. */}
        <Link href="/" className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground hover:text-foreground" aria-label="All brands">
          <ArrowLeftIcon className="size-4" aria-hidden />
          <span className="hidden sm:inline">Brands</span>
        </Link>
        {kitApproved ? (
          <KitChip
            kit={kit}
            fallbackName={brand.name ?? brand.domain}
            active={view.kind === "kit" || kitOverSetup}
            disabled={view.kind === "briefs" || view.kind === "writing"}
            onClick={() => (view.kind === "setup" ? setKitOverSetup(true) : goToTab("kit"))}
          />
        ) : (
          <span className="min-w-0 truncate font-medium">{brand.name ?? brand.domain}</span>
        )}
        <a
          href={brand.store_url}
          target="_blank"
          rel="noreferrer"
          className="hidden truncate text-sm text-muted-foreground hover:underline sm:inline"
        >
          {brand.domain}
        </a>
        {status === "ready" && (
          <Button
            size="sm"
            variant={view.kind === "notes" ? "secondary" : "ghost"}
            className="ml-auto shrink-0"
            aria-pressed={view.kind === "notes"}
            disabled={!showBrandTabs && view.kind !== "campaign"}
            onClick={() => {
              setBrandTab("campaigns");
              setNotesOpen((o) => !o);
              setTab("ads");
            }}
          >
            Notes
          </Button>
        )}
        {status === "ready" && (
          <Button
            size="sm"
            variant="outline"
            className="shrink-0"
            // Opens the setup screen in campaign-only mode at once (spec §2.4).
            disabled={!showBrandTabs && view.kind !== "campaign"}
            onClick={startNewCampaign}
          >
            <PlusIcon aria-hidden className="sm:hidden" />
            <span className="sr-only sm:not-sr-only">New campaign</span>
          </Button>
        )}
      </header>

      {/* Phones: two tabs (spec §1.1). Both panes stay mounted (forceMount) so
          the chat keeps streaming; from md both show side by side. */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="min-h-0 flex-1 gap-0">
        <TabsList variant="line" className="h-10 w-full shrink-0 rounded-none border-b bg-card px-2 md:hidden">
          <TabsTrigger value="chat">Chat</TabsTrigger>
          <TabsTrigger value="ads">
            Ads
            {pauseOpen && tab !== "ads" && (
              <span className="size-1.5 rounded-full bg-status-missing-foreground" aria-label="waiting for your input" />
            )}
          </TabsTrigger>
        </TabsList>

        <div className="flex min-h-0 flex-1">
          <TabsContent value="chat" forceMount asChild>
            <section
              aria-label="Chat"
              className={cn("min-h-0 w-full flex-none flex-col border-r bg-card text-base md:flex md:w-[400px] md:shrink-0", tab === "chat" ? "flex" : "hidden")}
            >
              <ChatPanel
                brand={brand}
                chat={chat}
                onShowPanel={() => {
                  setTab("ads");
                  focusPanel();
                }}
                pauseWaiting={pauseOpen !== null}
                kitApproved={kitApproved}
                pauseTwo={pauseTwo}
                notes={noteApproval}
                attached={attached}
                onDetach={() => setAttached(null)}
                batchDone={batchDone && batchDone.at === chat.messages.length ? batchDone : null}
              />
            </section>
          </TabsContent>
          <TabsContent value="ads" forceMount asChild>
            <section
              ref={panelRef}
              aria-label="Work panel"
              className={cn("min-h-0 flex-1 flex-col overflow-y-auto text-base md:flex", tab === "ads" ? "flex" : "hidden")}
            >
              {showBrandTabs && (
                <BrandTabs value={view.kind === "kit" ? "kit" : view.kind === "approved" ? "approved" : "campaigns"} onChange={goToTab} />
              )}
              {(view.kind === "campaign" || view.kind === "briefs" || view.kind === "writing") && (
                <CampaignSwitcher
                  brandId={brand.id}
                  openId={view.kind === "briefs" ? view.campaignId : openCampaignId}
                  refreshKey={refreshKey}
                  disabled={view.kind !== "campaign"}
                  onSwitch={(id) => openCampaign(id, "push")}
                />
              )}
              {view.kind === "research" && <ResearchPanel brand={brand} />}
              {view.kind === "setup" && kitOverSetup && (
                <BrandKitPanel brandId={brand.id} onSaved={setKit} onBack={() => setKitOverSetup(false)} />
              )}
              {view.kind === "setup" && (
                <div className={kitOverSetup ? "hidden" : "contents"}>
                <SetupPanel
                  // Not keyed by the call: it often arrives after the screen has
                  // opened (the brand row changes first), and edits must survive.
                  key={view.mode}
                  brandId={brand.id}
                  mode={view.mode}
                  named={open?.products}
                  kit={kit}
                  onEditKit={() => setKitOverSetup(true)}
                  chatBusy={chat.busy}
                  onConfirmed={(id, name) => {
                    setKitOverSetup(false);
                    onConfirmed(id, name);
                  }}
                  // The header button's screen just closes. One the agent opened is a
                  // waiting call: Cancel answers it (R9 D10), but only for a new
                  // campaign; the first setup (kit not approved) has no way out.
                  onCancel={newCampaign && !open ? () => setNewCampaign(false) : open && kitApproved ? cancelSetup : undefined}
                />
                </div>
              )}
              {view.kind === "kit" && <BrandKitPanel brandId={brand.id} onSaved={setKit} />}
              {view.kind === "approved" && (
                <ApprovedPanel
                  brandId={brand.id}
                  busy={chat.busy}
                  onIterate={(campaignId, ad) => {
                    // Spec §1.9: the ad's campaign, with the ad on the chat box.
                    openCampaign(campaignId, "push");
                    setAttached(ad);
                  }}
                />
              )}
              {view.kind === "briefs" && (
                <BriefEditor
                  key={pauseTwo.pending?.toolCallId}
                  brandId={brand.id}
                  campaignId={view.campaignId}
                  productIds={pauseTwo.pending?.productIds}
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
              <GenerateConfirm pauseTwo={pauseTwo} />
              {view.kind === "writing" && (
                <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-8" aria-busy>
                  <p className="text-sm text-muted-foreground">Writing briefs. This takes about 10-30 seconds.</p>
                  <div className="h-48 animate-pulse rounded-lg bg-muted" />
                  <div className="h-48 animate-pulse rounded-lg bg-muted" />
                </div>
              )}
              {view.kind === "notes" && (
                <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-8">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Brand</p>
                      <h1 className="text-xl font-semibold tracking-tight">Notes</h1>
                    </div>
                    <Button size="sm" variant="link" onClick={() => setNotesOpen(false)}>
                      Back to ads
                    </Button>
                  </div>
                  <NotesList brandId={brand.id} refreshKey={refreshKey} />
                </div>
              )}
              {view.kind === "campaign" && (
                <AdsLibrary
                  brandId={brand.id}
                  campaignId={openCampaignId}
                  refreshKey={refreshKey}
                  busy={chat.busy}
                  onAsk={(text) => void chat.sendMessage({ text })}
                  onSelectAd={setAttached}
                  attachedId={attached?.id ?? null}
                  kitUpdatedAt={kit.updatedAt}
                  onBatchDone={(counts) => setBatchDone({ ...counts, at: chat.messages.length })}
                  onOpenApproved={() => goToTab("approved")}
                  onNewCampaign={startNewCampaign}
                  agentAdd={pendingAdd}
                  onAgentAdd={(toolCallId, output) => void chat.addToolOutput({ tool: "addProducts", toolCallId, output })}
                  onFeedback={(ad, text) => {
                    // The drawer's Feedback box (spec §1.7, §2.2): sent with the ad attached.
                    setAttached(null);
                    void chat.sendMessage({ text, metadata: { adId: ad.id, adLabel: ad.label } });
                    setTab("chat");
                  }}
                />
              )}
            </section>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}

/** confirmSetup calls still waiting for the user, oldest first. */
function openSetupCalls(messages: ChatUIMessage[]): { toolCallId: string; products?: string[] }[] {
  const out: { toolCallId: string; products?: string[] }[] = [];
  for (const m of messages) {
    for (const p of m.parts) {
      if (p.type === "tool-confirmSetup" && p.state === "input-available") {
        out.push({ toolCallId: p.toolCallId, products: p.input.products });
      }
    }
  }
  return out;
}

/** The newest addProducts call still waiting for the user's Add (R9 D10). */
function openAddProductsCall(messages: ChatUIMessage[]): { toolCallId: string; campaignId: string; products: string[] } | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    for (const p of messages[i].parts) {
      if (p.type === "tool-addProducts" && p.state === "input-available") {
        return { toolCallId: p.toolCallId, campaignId: p.input.campaignId, products: p.input.products };
      }
    }
  }
  return null;
}

/**
 * Open a campaign in the work panel by putting it in the URL. Next.js turns
 * `pushState` into a router update, so `useSearchParams` follows and Back
 * returns to the previous campaign; nothing is fetched from the server.
 */
function openCampaign(campaignId: string, how: "push" | "replace") {
  const params = new URLSearchParams(window.location.search);
  if (params.get("campaign") === campaignId && !params.has("view")) return;
  params.set("campaign", campaignId);
  // A campaign shows on the Campaigns tab (R7 D1).
  params.delete("view");
  if (how === "push") window.history.pushState(null, "", `?${params}`);
  else window.history.replaceState(null, "", `?${params}`);
}

/** The work panel's brand-level tabs (spec §1.1, R7 D1). */
type BrandTab = "campaigns" | "approved" | "kit";

/** Switch the brand-level tab through the URL, like `openCampaign`. */
function setBrandTab(next: BrandTab) {
  const params = new URLSearchParams(window.location.search);
  if ((params.get("view") ?? "campaigns") === next) return;
  if (next === "campaigns") params.delete("view");
  else params.set("view", next);
  const query = params.toString();
  window.history.pushState(null, "", query ? `?${query}` : window.location.pathname);
}
