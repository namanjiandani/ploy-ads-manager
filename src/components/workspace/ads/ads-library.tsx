"use client";

import { CheckCircle2, Download, MinusCircle, PlusIcon, MoreHorizontal, RotateCcw, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { dismissAdError, retryAd } from "@/app/brands/[brandId]/ad-actions";
import { approveAd, unapproveAd } from "@/app/brands/[brandId]/ad-detail-actions";
import { addProductsToCampaign, loadCampaignPicker, type CampaignPicker } from "@/app/brands/[brandId]/campaign-product-actions";
import {
  rejectAds,
  removeProductFromCampaign,
  restoreAds,
  restoreProductToCampaign,
} from "@/app/brands/[brandId]/review-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ANGLE_LABELS } from "@/lib/briefs/rules";
import { LIMITS } from "@/lib/limits";
import { isCampaignDone, type LibraryAd } from "@/lib/jobs/library-types";
import { PickerSheet } from "../products/picker-sheet";
import { useNow } from "../use-now";
import type { AttachedAd } from "../use-workspace-chat";
import { AdCard, isRunning } from "./ad-card";
import { AdDrawer, type DrawerReview } from "./ad-drawer";
import { useAdsLibrary } from "./use-ads-library";

type Filter = "review" | "approved" | "rejected" | "all";

/** R8 D2: no decision yet. Running and failed ads count, since they still need you. */
const toReview = (a: LibraryAd) => !a.approved_version_id && !a.rejected_at;

const FILTERS: { key: Filter; label: string; test: (a: LibraryAd) => boolean }[] = [
  { key: "review", label: "To review", test: toReview },
  { key: "approved", label: "Approved", test: (a) => !!a.approved_version_id },
  { key: "rejected", label: "Rejected", test: (a) => !!a.rejected_at },
  // Rejected ads leave every view but their own (R8 D1).
  { key: "all", label: "All", test: (a) => !a.rejected_at },
];

/** The jump bar shows from this many product sections (R9 D7). */
const JUMP_BAR_FROM = 4;

const EMPTY: Record<Filter, string> = {
  review: "Nothing left to review.",
  approved: "Nothing approved yet. Click ✓ on an ad, or open it and click Approve.",
  rejected: "No rejected ads.",
  all: "No ads yet.",
};

/**
 * The work panel after setup (spec §1.6): the open campaign's ads, grouped
 * by product, live over Realtime. Before any ad exists it shows the
 * campaign's products and what comes next.
 */
export function AdsLibrary({
  brandId,
  campaignId,
  refreshKey,
  busy,
  onAsk,
  onSelectAd,
  onFeedback,
  onBatchDone,
  attachedId,
  kitUpdatedAt = null,
  onOpenApproved,
  onNewCampaign,
  agentAdd = null,
  onAgentAdd,
}: {
  brandId: string;
  /** The open campaign; null shows the newest. */
  campaignId: string | null;
  refreshKey: string;
  /** The agent is answering: buttons that message it wait. */
  busy: boolean;
  /** Sends a chat message to the agent. */
  onAsk: (text: string) => void;
  /** A card was clicked: attach it to the next chat message (spec §2.2). */
  onSelectAd: (ad: AttachedAd) => void;
  /** The drawer's Feedback box: a chat message with this ad attached. */
  onFeedback: (ad: AttachedAd, text: string) => void;
  /** Every running ad has settled: the chat says so in one line (R6 §3). */
  onBatchDone?: (counts: { ready: number; failed: number }) => void;
  /** The kit's last approved edit (R7 D4): ready ads made before it say "Older kit". */
  kitUpdatedAt?: string | null;
  /** The ad attached to the next chat message, ringed in the grid. */
  attachedId: string | null;
  /** The done card's Open in Approved (R8 D6). */
  onOpenApproved?: () => void;
  /** The done card's New campaign. */
  onNewCampaign?: () => void;
  /** A waiting `addProducts` call (R9 D10): opens the picker sheet with its products selected. */
  agentAdd?: { toolCallId: string; campaignId: string; products: string[] } | null;
  /** Answers that call: what was added, or cancelled. */
  onAgentAdd?: (toolCallId: string, output: { productIds: string[]; titles: string[]; cancelled?: boolean }) => void;
}) {
  const { data, reload } = useAdsLibrary(brandId, campaignId, refreshKey);
  const [filter, setFilter] = useState<Filter>("review");
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  // R9 D8: Add products' picker sheet.
  const [picker, setPicker] = useState<CampaignPicker | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loadingPicker, setLoadingPicker] = useState(false);
  // The addProducts call the open sheet answers, if the agent opened it.
  const [agentCall, setAgentCall] = useState<string | null>(null);
  const handledCalls = useRef(new Set<string>());
  // The open drawer (spec §1.7) and any feedback prefilled by Rewrite brief.
  // `shown` stays true until closed; the id stays so the sheet keeps its content while it animates out.
  const [open, setOpen] = useState<{ id: string; feedback: string; shown: boolean } | null>(null);
  // The drawer's U key takes this back (R8 D3).
  const [sweeping, setSweeping] = useState(false);
  // The product whose Remove from campaign dialog is open (R8 D5).
  const [removing, setRemoving] = useState<{ id: string; title: string } | null>(null);
  const [lastDecision, setLastDecision] = useState<{ id: string; kind: "approve" | "reject" } | null>(null);
  const anyRunning = !!data?.ads.some(isRunning);
  const openAd = open ? (data?.ads.find((a) => a.id === open.id) ?? null) : null;
  const now = useNow(anyRunning);

  // A batch is the ads that were running together. When the last one
  // settles, count how those ended (not the whole campaign).
  const batch = useRef<Set<string>>(new Set());
  const runningIds = data?.ads.filter(isRunning).map((a) => a.id).join(",") ?? "";
  useEffect(() => {
    if (!data) return;
    for (const a of data.ads) if (isRunning(a)) batch.current.add(a.id);
    if (anyRunning || batch.current.size === 0) return;
    const ended = data.ads.filter((a) => batch.current.has(a.id));
    batch.current = new Set();
    // Ads from another campaign (switched away mid-batch) aren't here.
    if (ended.length === 0) return;
    onBatchDone?.({
      ready: ended.filter((a) => a.status === "ready").length,
      failed: ended.filter((a) => a.status === "failed").length,
    });
    // runningIds stands in for data: only a change in what runs matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runningIds, anyRunning]);

  const openPicker = async (campaignId: string, named: string[] = [], callId: string | null = null) => {
    setLoadingPicker(true);
    const res = await loadCampaignPicker(brandId, campaignId, named).catch(() => ({
      ok: false as const,
      error: "We couldn't load the catalog. Try again.",
    }));
    setLoadingPicker(false);
    if (!res.ok) {
      if (callId) onAgentAdd?.(callId, { productIds: [], titles: [], cancelled: true });
      return void toast.error(res.error);
    }
    setPicker(res.data);
    setAgentCall(callId);
    setPickerOpen(true);
  };
  // The agent's addProducts call opens the sheet once it's on this campaign
  // (above the early returns: hooks run on every render).
  const agentCallId = agentAdd && data && agentAdd.campaignId === data.campaign.id ? agentAdd.toolCallId : null;
  useEffect(() => {
    if (!agentAdd || !agentCallId || handledCalls.current.has(agentCallId)) return;
    handledCalls.current.add(agentCallId);
    void openPicker(agentAdd.campaignId, agentAdd.products, agentCallId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per call
  }, [agentCallId]);

  if (data === undefined) {
    return (
      <div className="mx-auto w-full max-w-5xl p-4 sm:p-8">
        <div className="h-40 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }
  if (data === null) {
    return (
      <div className="mx-auto w-full max-w-xl p-4 text-sm text-muted-foreground sm:p-8">
        Confirm your brand to start your first campaign. Ask the agent if the setup screen isn&apos;t open.
      </div>
    );
  }

  const act = async (adId: string, action: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>) => {
    setPending((p) => ({ ...p, [adId]: true }));
    setErrors((e) => without(e, adId));
    const res = await action(adId);
    if (!res.ok) setErrors((e) => ({ ...e, [adId]: res.error }));
    // Wait for fresh rows, so a decided card leaves before its toast shows.
    await reload();
    setPending((p) => without(p, adId));
    return res.ok;
  };

  // R8 D1, D3, D8: a decided card leaves To review, so each decision says
  // what happened and offers Undo. Reject also offers one replacement ad.
  const approve = async (ad: LibraryAd) => {
    if (!(await act(ad.id, approveAd))) return false;
    setLastDecision({ id: ad.id, kind: "approve" });
    toast("Approved", { action: { label: "Undo", onClick: () => void act(ad.id, unapproveAd) } });
    return true;
  };
  const reject = async (ad: LibraryAd, productTitle: string) => {
    if (!(await act(ad.id, (id) => rejectAds([id])))) return false;
    setLastDecision({ id: ad.id, kind: "reject" });
    toast("Rejected", {
      description: "It's kept under Rejected.",
      action: { label: "Undo", onClick: () => void act(ad.id, (id) => restoreAds([id])) },
      cancel: {
        label: "Make another",
        // Never runs on its own: the agent writes a brief and Generate waits for you (pause 2).
        onClick: () => onAsk(`Make one more ad for ${productTitle} with an angle not tried yet.`),
      },
    });
    return true;
  };

  const { campaign, products, ads } = data;
  const active = FILTERS.find((f) => f.key === filter)!;
  const shown = ads.filter(active.test);
  const waiting = products.reduce((n, p) => n + p.proposedBriefs, 0);
  const approvedCount = ads.filter((a) => a.approved_version_id).length;
  const reviewed = ads.filter((a) => !toReview(a)).length;
  const titleOf = (ad: LibraryAd) => products.find((p) => p.id === ad.product_id)?.title ?? "Ad";

  // The drawer walks the grid in the order it's drawn: by product, then as listed.
  // Products with a section under this filter: ads in it, or (All) any ads.
  const sections = products.filter(
    (p) => shown.some((a) => a.product_id === p.id) || (filter === "all" && ads.some((a) => a.product_id === p.id)),
  );
  const inOrder = (list: LibraryAd[]) => products.flatMap((p) => list.filter((a) => a.product_id === p.id));
  const visible = inOrder(shown);
  const openInDrawer = (ad: LibraryAd) => {
    setOpen({ id: ad.id, feedback: "", shown: true });
    onSelectAd(chipFor(ad, titleOf(ad)));
  };
  const closeDrawer = () => setOpen((o) => (o ? { ...o, shown: false } : o));

  /** The next ready ad still to review after this one, wrapping around (R8 D3). */
  const nextToReview = (fromId: string) => {
    const all = inOrder(ads);
    const i = all.findIndex((a) => a.id === fromId);
    const after = [...all.slice(i + 1), ...all.slice(0, Math.max(i, 0))];
    return after.find((a) => toReview(a) && a.status === "ready") ?? null;
  };

  // A decision in the drawer moves on to the next ad to review, or closes it
  // when there's none left (the grid then says "Nothing left to review").
  const decideInDrawer = async (ad: LibraryAd, kind: "approve" | "reject") => {
    const next = nextToReview(ad.id);
    const ok = kind === "approve" ? await approve(ad) : await reject(ad, titleOf(ad));
    if (!ok) return;
    if (next) openInDrawer(next);
    else closeDrawer();
  };
  const undoLast = async () => {
    const last = lastDecision;
    if (!last) return;
    setLastDecision(null);
    const ok = await act(last.id, last.kind === "approve" ? unapproveAd : (id) => restoreAds([id]));
    const ad = ads.find((a) => a.id === last.id);
    if (ok && ad) openInDrawer(ad);
  };
  /**
   * R8 D4: once something is approved, reject every other ad still to review
   * in the scope (a product or the campaign). Running ads are left alone.
   * One toast, whose Undo restores exactly the ads it changed.
   */
  const leftOver = (scope: LibraryAd[]) =>
    scope.some((a) => a.approved_version_id)
      ? scope.filter((a) => toReview(a) && (a.status === "ready" || a.status === "failed"))
      : [];
  const rejectRest = async (scope: LibraryAd[]) => {
    const ids = leftOver(scope).map((a) => a.id);
    if (!ids.length) return;
    setSweeping(true);
    const res = await rejectAds(ids);
    await reload();
    setSweeping(false);
    if (!res.ok) return void toast.error(res.error);
    const n = res.ids.length;
    toast(`Rejected ${n} ad${n === 1 ? "" : "s"}`, {
      description: "They're kept under Rejected.",
      action: {
        label: "Undo",
        onClick: async () => {
          const back = await restoreAds(res.ids);
          void reload();
          if (!back.ok) toast.error(back.error);
        },
      },
    });
  };
  const campaignRest = leftOver(ads).length;
  const activeProducts = products.filter((p) => !p.removedAt).length;
  const done = isCampaignDone({ toReview: ads.filter(toReview).length, approved: approvedCount });

  // R8 D5: approved ads stay; the rest are rejected; Undo puts it all back.
  const removeProduct = async (productId: string, title: string) => {
    setSweeping(true);
    const res = await removeProductFromCampaign(campaign.id, productId);
    await reload();
    setSweeping(false);
    setRemoving(null);
    if (!res.ok) return void toast.error(res.error);
    toast(`Removed ${title}`, {
      description: res.rejected ? `${res.rejected} ad${res.rejected === 1 ? "" : "s"} moved to Rejected.` : undefined,
      action: { label: "Undo", onClick: () => void putBack(productId, res.briefIds) },
    });
  };
  // R9 D8: Add products opens the picker sheet over the catalog. Added
  // products get rows here; the agent then writes briefs for just those,
  // and pause 2 opens as usual. Existing ads aren't touched.
  // Closing the sheet without adding answers the agent's call as cancelled.
  const closePicker = (open: boolean) => {
    setPickerOpen(open);
    if (!open && agentCall) {
      onAgentAdd?.(agentCall, { productIds: [], titles: [], cancelled: true });
      setAgentCall(null);
    }
  };
  const addProducts = async (ids: string[]) => {
    const callId = agentCall;
    setAgentCall(null);
    setPickerOpen(false);
    setSweeping(true);
    const res = await addProductsToCampaign(brandId, campaign.id, ids).catch(() => ({
      ok: false as const,
      error: "We couldn't add them. Try again.",
    }));
    await reload();
    setSweeping(false);
    if (!res.ok) {
      if (callId) onAgentAdd?.(callId, { productIds: [], titles: [], cancelled: true });
      return void toast.error(res.error);
    }
    // Opened by the agent: its call gets the result and it writes the briefs.
    if (callId) return void onAgentAdd?.(callId, { productIds: ids, titles: res.titles });
    const names = res.titles.length === 1 ? res.titles[0] : `${res.titles.slice(0, -1).join(", ")} and ${res.titles.at(-1)}`;
    onAsk(`I added ${names} to "${campaign.name}". Please write ${res.titles.length === 1 ? "its" : "their"} briefs.`);
  };

  const putBack = async (productId: string, briefIds: string[] = []) => {
    setSweeping(true);
    const res = await restoreProductToCampaign(campaign.id, productId, briefIds);
    await reload();
    setSweeping(false);
    if (!res.ok) toast.error(res.error);
  };

  const drawerReview = (): DrawerReview | undefined => {
    if (!openAd) return undefined;
    const i = visible.findIndex((a) => a.id === openAd.id);
    return {
      onApprove: () => void decideInDrawer(openAd, "approve"),
      onReject: () => void decideInDrawer(openAd, "reject"),
      onRestore: () => void act(openAd.id, (id) => restoreAds([id])),
      onUndo: () => void undoLast(),
      onPrev: i > 0 ? () => openInDrawer(visible[i - 1]) : null,
      onNext: i >= 0 && i < visible.length - 1 ? () => openInDrawer(visible[i + 1]) : null,
      position: i >= 0 ? `${i + 1} of ${visible.length}` : null,
    };
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          {/* The name is shown by the campaign switcher above. */}
          <h1 className="sr-only">{campaign.name}</h1>
          {ads.length > 0 && (
            // R8 D2: how much is decided, not just how much exists.
            <p className="text-sm font-medium tabular-nums">
              {reviewed} of {ads.length} reviewed · {approvedCount} approved
              {/* R9 D4: while a batch runs, how much is still drawing. */}
              {ads.some(isRunning) && <span className="text-muted-foreground"> · {ads.filter(isRunning).length} drawing</span>}
            </p>
          )}
          {(campaign.goal || campaign.offer) && (
            <p className="text-sm text-muted-foreground">
              {[campaign.goal && `Goal: ${campaign.goal}`, campaign.offer && `Offer: ${campaign.offer}`].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={sweeping || busy || loadingPicker || activeProducts >= LIMITS.productsPerCampaign.max}
          title={activeProducts >= LIMITS.productsPerCampaign.max ? `Up to ${LIMITS.productsPerCampaign.max} products` : undefined}
          onClick={() => void openPicker(campaign.id)}
        >
          <PlusIcon aria-hidden /> Add products
        </Button>
        {campaignRest > 0 && (
          <Button size="sm" variant="outline" disabled={sweeping} onClick={() => void rejectRest(ads)}>
            <XCircle aria-hidden /> Reject the rest ({campaignRest})
          </Button>
        )}
        {ads.length > 0 &&
          (approvedCount > 0 ? (
            <Button size="sm" variant="outline" asChild>
              <a href={`/api/campaigns/${campaign.id}/approved`} download>
                <Download aria-hidden /> Download approved (.zip)
              </a>
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled title="Approve an ad first">
              <Download aria-hidden /> Download approved (.zip)
            </Button>
          ))}
      </div>

      {ads.length === 0 ? (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {products.filter((p) => !p.removedAt).map((p) => (
              <li key={p.id} className="space-y-2">
                <div className="aspect-square overflow-hidden rounded-lg border bg-muted">
                  {p.image && (
                    // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN, sizes vary
                    <img src={p.image} alt="" className="size-full object-cover" />
                  )}
                </div>
                <p className="line-clamp-2 text-sm">{p.title}</p>
              </li>
            ))}
          </ul>
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            {waiting > 0
              ? `${waiting} brief${waiting === 1 ? " is" : "s are"} waiting. Tell the agent what to change, or ask it to show them again for Generate.`
              : "Next, the agent writes ad briefs for you to check."}
          </p>
        </>
      ) : (
        <>
          {done && (
            <DoneCard
              campaignId={campaign.id}
              approved={ads.filter((a) => a.approved_version_id)}
              products={products}
              waiting={waiting}
              onOpenApproved={onOpenApproved}
              onNewCampaign={onNewCampaign}
            />
          )}

          {/* One row that scrolls sideways on a phone instead of wrapping (R6 §3.4). */}
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <ToggleGroup
              type="single"
              value={filter}
              onValueChange={(v) => v && setFilter(v as Filter)}
              aria-label="Filter ads"
              spacing={1}
              className="rounded-full border bg-card p-0.5"
            >
              {FILTERS.map((f) => {
                const count = ads.filter(f.test).length;
                return (
                  <ToggleGroupItem
                    key={f.key}
                    value={f.key}
                    size="sm"
                    className="rounded-full px-3 data-[state=on]:bg-foreground data-[state=on]:text-background"
                  >
                    {f.label}
                    {f.key !== "all" && <span className="tabular-nums opacity-60">{count}</span>}
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
          </div>

          {/* R9 D7: from 4 products up, one chip per product section shown
              under this filter; a click scrolls to it. */}
          {sections.length >= JUMP_BAR_FROM && (
            <nav aria-label="Jump to a product" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <ul className="flex gap-1.5">
                {sections.map((p) => {
                  const all = ads.filter((a) => a.product_id === p.id);
                  const approved = all.filter((a) => a.approved_version_id).length;
                  return (
                    <li key={p.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => document.getElementById(`product-${p.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                        className="flex max-w-48 items-center gap-1.5 rounded-full border bg-card py-0.5 pr-2.5 pl-0.5 text-xs hover:bg-muted"
                        title={`${p.title}: ${approved} of ${all.length} ads approved`}
                      >
                        {p.image ? (
                          // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail
                          <img src={p.image} alt="" className="size-6 rounded-full object-cover" />
                        ) : (
                          <span className="size-6 rounded-full bg-muted" />
                        )}
                        <span className="truncate">{p.title}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {approved}/{all.length}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}

          {shown.length === 0 && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{EMPTY[filter]}</p>}

          {sections.map((p) => {
            const productAds = shown.filter((a) => a.product_id === p.id);
            const all = ads.filter((a) => a.product_id === p.id);
            return (
              <section key={p.id} id={`product-${p.id}`} className="scroll-mt-2 space-y-3" aria-label={p.title}>
                {/* Sticks under the campaign bar while this product's ads scroll by. */}
                <div className="sticky top-0 z-10 -mx-4 flex items-center gap-3 bg-background/95 px-4 py-2 backdrop-blur sm:-mx-8 sm:px-8">
                  {p.image && (
                    // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail
                    <img src={p.image} alt="" className="size-8 rounded-md border bg-card object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-semibold">{p.title}</h2>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {p.removedAt ? "Removed from this campaign · " : ""}
                      {productCounts(all)}
                    </p>
                  </div>
                  {p.removedAt ? (
                    <Button size="sm" variant="outline" className="shrink-0" disabled={sweeping} onClick={() => void putBack(p.id)}>
                      <RotateCcw aria-hidden /> Put back<span className="sr-only"> {p.title}</span>
                    </Button>
                  ) : (filter === "all" || filter === "review") && (
                    <Button size="sm" variant="outline" className="shrink-0" disabled={busy} onClick={() => onAsk(`More ads for ${p.title}, please.`)}>
                      More<span className="sr-only"> for {p.title}</span>
                    </Button>
                  )}
                  {!p.removedAt && (
                    <ProductMenu
                      title={p.title}
                      rest={leftOver(all).length}
                      disabled={sweeping}
                      onRejectRest={() => void rejectRest(all)}
                      canRemove={activeProducts > 1}
                      onRemove={() => setRemoving({ id: p.id, title: p.title })}
                    />
                  )}
                </div>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3">
                  {productAds.map((ad) => (
                    <li key={ad.id}>
                      <AdCard
                        ad={ad}
                        now={now}
                        pending={!!pending[ad.id]}
                        attached={ad.id === attachedId}
                        olderKit={isOlderKit(ad, kitUpdatedAt)}
                        onRetry={() => void act(ad.id, retryAd)}
                        onDismiss={() => void act(ad.id, dismissAdError)}
                        review={{
                          busy: !!pending[ad.id],
                          onApprove: () => void approve(ad),
                          onReject: () => void reject(ad, p.title),
                          onRestore: () => void act(ad.id, (id) => restoreAds([id])),
                        }}
                        onOpen={() => openInDrawer(ad)}
                        // Spec §4.4: opens the drawer's feedback with a suggestion.
                        onRewrite={() =>
                          setOpen({
                            id: ad.id,
                            feedback: `${ad.error ?? "It failed."} Rewrite the brief with a different scene: `,
                            shown: true,
                          })
                        }
                      />
                      {errors[ad.id] && <p className="mt-1 text-xs text-destructive">{errors[ad.id]}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}

      <RemoveProductDialog
        product={removing}
        ads={removing ? ads.filter((a) => a.product_id === removing.id) : []}
        busy={sweeping}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && void removeProduct(removing.id, removing.title)}
      />

      {picker && (
        <PickerSheet
          open={pickerOpen}
          onOpenChange={closePicker}
          products={picker.products}
          recommendedIds={picker.recommendedIds}
          inCampaignIds={picker.inCampaignIds}
          removedIds={picker.removedIds}
          room={LIMITS.productsPerCampaign.max - picker.inCampaignIds.length}
          ideasPerProduct={picker.ideasPerProduct}
          currency={picker.currency}
          onAdd={(ids) => void addProducts(ids)}
          onPutBack={(id) => {
            closePicker(false);
            void putBack(id);
          }}
          initialPicked={picker.preselectIds}
          initialQuery={picker.searchQuery}
        />
      )}
      <AdDrawer
        ad={openAd}
        open={!!open?.shown && !!openAd}
        now={now}
        pending={!!(openAd && pending[openAd.id])}
        busy={busy}
        feedbackDraft={open?.feedback ?? ""}
        onClose={closeDrawer}
        review={drawerReview()}
        onRetry={() => openAd && void act(openAd.id, retryAd)}
        onDismiss={() => openAd && void act(openAd.id, dismissAdError)}
        onFeedback={(text) => {
          if (!openAd) return;
          onFeedback(chipFor(openAd, titleOf(openAd)), text);
          setOpen((o) => (o ? { ...o, shown: false } : o));
        }}
      />
    </div>
  );
}

/**
 * R8 D6: shown at the top once the campaign is done. What was approved, per
 * product, and the three ways on: download, the brand's Approved tab, or a new
 * campaign.
 */
function DoneCard({
  campaignId,
  approved,
  products,
  waiting,
  onOpenApproved,
  onNewCampaign,
}: {
  campaignId: string;
  approved: LibraryAd[];
  products: { id: string; title: string }[];
  /** Briefs still waiting for Generate (pause 2), e.g. after a cancelled Generate. */
  waiting: number;
  onOpenApproved?: () => void;
  onNewCampaign?: () => void;
}) {
  const groups = products
    .map((p) => ({ ...p, ads: approved.filter((a) => a.product_id === p.id) }))
    .filter((g) => g.ads.length > 0);
  return (
    <section aria-label="Campaign done" className="space-y-4 rounded-xl border bg-card p-4 shadow-card">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="size-5 text-status-ok-foreground" aria-hidden />
        <h2 className="font-semibold">
          Campaign done · {approved.length} approved
        </h2>
      </div>
      <ul className="space-y-3">
        {groups.map((g) => (
          <li key={g.id} className="space-y-1.5">
            <p className="text-sm text-muted-foreground">
              {g.title} · {g.ads.length}
            </p>
            <div className="flex gap-2 overflow-x-auto">
              {g.ads.map((a) =>
                a.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL
                  <img key={a.id} src={a.image_url} alt={a.headline ?? ""} className="aspect-[9/16] h-24 shrink-0 rounded-md border object-cover" />
                ) : null,
              )}
            </div>
          </li>
        ))}
      </ul>
      {waiting > 0 && (
        <p className="text-sm text-muted-foreground">
          {waiting} brief{waiting === 1 ? " is" : "s are"} still waiting for Generate. Ask the agent to show{" "}
          {waiting === 1 ? "it" : "them"} again if you want more ads.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" asChild>
          <a href={`/api/campaigns/${campaignId}/approved`} download>
            <Download aria-hidden /> Download ({approved.length})
          </a>
        </Button>
        {onOpenApproved && (
          <Button size="sm" variant="outline" onClick={onOpenApproved}>
            Open in Approved
          </Button>
        )}
        {onNewCampaign && (
          <Button size="sm" variant="outline" onClick={onNewCampaign}>
            <PlusIcon aria-hidden /> New campaign
          </Button>
        )}
      </div>
    </section>
  );
}

/** A product header's ⋯ menu (R8 D4, D5). */
function ProductMenu({
  title,
  rest,
  disabled,
  onRejectRest,
  canRemove,
  onRemove,
}: {
  title: string;
  /** Ads Reject the rest would reject; 0 until one of the product's ads is approved. */
  rest: number;
  disabled: boolean;
  onRejectRest: () => void;
  /** False for the campaign's last product. */
  canRemove: boolean;
  onRemove: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" className="shrink-0" aria-label={`More actions for ${title}`}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {rest > 0 && (
          <DropdownMenuItem disabled={disabled} onSelect={onRejectRest}>
            <XCircle aria-hidden /> Reject the rest ({rest})
          </DropdownMenuItem>
        )}
        <DropdownMenuItem disabled={disabled || !canRemove} onSelect={onRemove}>
          <MinusCircle aria-hidden /> {canRemove ? "Remove from campaign" : "Remove (it's the last product)"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Says what Remove from campaign keeps and what it rejects before it runs (R8 D5). */
function RemoveProductDialog({
  product,
  ads,
  busy,
  onCancel,
  onConfirm,
}: {
  product: { id: string; title: string } | null;
  ads: LibraryAd[];
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const approved = ads.filter((a) => a.approved_version_id).length;
  const others = ads.filter((a) => !a.approved_version_id && !a.rejected_at).length;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return (
    <Dialog open={!!product} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-6">Remove {product?.title} from this campaign?</DialogTitle>
          <DialogDescription>
            {[
              approved > 0 && `${plural(approved, "approved ad")} stay${approved === 1 ? "s" : ""} approved and in the download.`,
              others > 0 && `${plural(others, "other ad")} will be rejected. You can restore ${others === 1 ? "it" : "them"} under Rejected.`,
              "Briefs waiting for Generate are discarded, and the agent won't write more for it here.",
            ]
              .filter(Boolean)
              .join(" ")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="destructive" disabled={busy} onClick={onConfirm}>
            Remove product
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "1 approved · 2 to review · 1 drawing" for a product's header (R8 D2). */
function productCounts(ads: LibraryAd[]): string {
  const open = ads.filter(toReview);
  const approved = ads.filter((a) => a.approved_version_id).length;
  const ready = open.filter((a) => a.status === "ready").length;
  const drawing = open.filter(isRunning).length;
  const failed = open.filter((a) => a.status === "failed").length;
  const rejected = ads.filter((a) => a.rejected_at).length;
  const parts = [
    approved && `${approved} approved`,
    ready && `${ready} to review`,
    drawing && `${drawing} drawing`,
    failed && `${failed} failed`,
    rejected && `${rejected} rejected`,
  ].filter(Boolean);
  return parts.join(" · ") || `${ads.length} ad${ads.length === 1 ? "" : "s"}`;
}

/** The chip label (spec §2.2): "Leopard · Problem-solution". */
function chipFor(ad: LibraryAd, productTitle: string): AttachedAd {
  return { id: ad.id, label: [productTitle, ad.angle && ANGLE_LABELS[ad.angle]].filter(Boolean).join(" · "), image: ad.image_url };
}

function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

/** R7 D4: a ready, unapproved ad whose current version predates the kit's last edit. */
function isOlderKit(ad: LibraryAd, kitUpdatedAt: string | null): boolean {
  return (
    !!kitUpdatedAt &&
    ad.status === "ready" &&
    !ad.approved_version_id &&
    !!ad.version_created_at &&
    // Parsed: the database and the browser write ISO strings differently.
    Date.parse(ad.version_created_at) < Date.parse(kitUpdatedAt)
  );
}
