"use client";

import { PackageIcon, TagIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { getIdeas, retryCampaign } from "@/app/brands/[brandId]/campaign-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { BrandAd, BrandCampaign } from "@/lib/brand-live/types";
import { offerLine, OfferInput, RETEXT_FAILED, type CampaignOffer } from "@/lib/campaigns/types";
import { LIMITS } from "@/lib/limits";
import { cn } from "@/lib/utils";
import { AdCanvas } from "../ads/ad-canvas";
import { AdShimmer } from "../ads/ad-card";
import { useBrandLive } from "../use-brand-live";
import { useNow } from "../use-now";
import { BrandNotes } from "./brand-notes";
import { BriefDialog, useBrief, type PromptDraft } from "./brief-dialog";
import { progress } from "./ideas-state";
import { OfferFields } from "./offer-fields";
import { ProductPicker } from "./product-picker";
import { useCatalog } from "./use-catalog";

export const EMPTY_PROMPT: PromptDraft = { text: "", productIds: [], offer: null };

/** Campaigns (spec §1.5): a prompt box, your campaigns, and ideas that already have ads. */
export function CampaignsTab({
  brandId,
  brandName,
  prompt,
  onPrompt,
  onOpen,
  ideasAskedAt,
  onIdeasAsked,
}: {
  brandId: string;
  brandName: string;
  /** Kept by the workspace, so switching tabs doesn't lose it. */
  prompt: PromptDraft;
  onPrompt: (p: PromptDraft) => void;
  onOpen: (campaignId: string) => void;
  /** When this tab asked for the first ideas (Looks good, Try again), before the server says so. */
  ideasAskedAt: number | null;
  onIdeasAsked: () => void;
}) {
  const { data, putCampaign, reload } = useBrandLive();
  const brief = useBrief(brandId);
  const { data: catalog } = useCatalog(brandId);
  const [picking, setPicking] = useState(false);
  const [offering, setOffering] = useState(false);
  const ads = data?.ads ?? [];
  // A brief still being checked isn't a campaign yet.
  const campaigns = (data?.campaigns ?? []).filter((c) => c.status !== "review");
  const approvedIn = new Set(ads.filter((a) => a.approved_version_id).map((a) => a.campaign_id));
  const mine = campaigns.filter((c) => c.origin === "prompt" || approvedIn.has(c.id)).reverse();
  const allIdeas = campaigns.filter((c) => c.origin === "suggested");
  const ideas = allIdeas.filter((c) => !approvedIn.has(c.id)).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const names = prompt.productIds.flatMap((id) => catalog?.products.find((p) => p.id === id)?.title ?? []);
  const canCreate = !!prompt.text.trim();

  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 p-4 pb-16 sm:px-6 sm:py-8">
      <div className="space-y-5">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">What do you want to advertise?</h1>
        <BrandNotes brandId={brandId} />
        <form
          className="rounded-3xl bg-card p-4 shadow-card sm:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (canCreate) void brief.start(prompt);
          }}
        >
          <textarea
            aria-label="Describe a campaign"
            placeholder="Describe a campaign, or pick an idea below"
            maxLength={LIMITS.campaignPromptMaxChars}
            rows={2}
            value={prompt.text}
            onChange={(e) => onPrompt({ ...prompt, text: e.currentTarget.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            className="field-sizing-content max-h-60 min-h-16 w-full resize-none bg-transparent px-1 text-lg outline-none placeholder:text-muted-foreground"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button type="button" size="pill" variant="outline" className="max-w-full" onClick={() => setPicking(true)}>
              <PackageIcon aria-hidden /> <span className="truncate">{names.length ? names.join(", ") : prompt.productIds.length ? `${prompt.productIds.length} products` : "Products"}</span>
            </Button>
            <Button type="button" size="pill" variant="outline" className="max-w-full" onClick={() => setOffering(true)}>
              <TagIcon aria-hidden /> <span className="truncate">{offerLine(prompt.offer) ?? "Offer"}</span>
            </Button>
            <Button type="submit" size="pill" className="ml-auto h-10 px-5" disabled={!canCreate}>
              Create campaign
            </Button>
          </div>
        </form>
      </div>

      {mine.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Your campaigns</h2>
          <Cards campaigns={mine} ads={ads} onOpen={onOpen} />
        </section>
      )}
      {data && (ideas.length > 0 || allIdeas.length === 0) && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Ideas for {brandName}</h2>
          {ideas.length > 0 ? (
            <Cards campaigns={ideas} ads={ads} onOpen={onOpen} />
          ) : (
            <NoIdeas brandId={brandId} claimedAt={data.starterClaimedAt} askedAt={ideasAskedAt} onAsked={onIdeasAsked} reload={reload} />
          )}
        </section>
      )}

      <ProductPicker
        brandId={brandId}
        open={picking}
        picked={prompt.productIds}
        onClose={() => setPicking(false)}
        onPick={(productIds) => {
          onPrompt({ ...prompt, productIds });
          setPicking(false);
        }}
      />
      {offering && (
        <OfferDialog
          offer={prompt.offer}
          onClose={() => setOffering(false)}
          onSave={(offer) => {
            onPrompt({ ...prompt, offer });
            setOffering(false);
          }}
        />
      )}
      <BriefDialog
        brandId={brandId}
        state={brief.state}
        onRetry={() => void brief.start(prompt)}
        onByHand={() => void brief.start(prompt, true)}
        onCancel={() => brief.close(true)}
        onConfirmed={(id, campaign) => {
          if (campaign) putCampaign(campaign);
          brief.close(false);
          onPrompt(EMPTY_PROMPT);
          onOpen(id);
        }}
      />
    </div>
  );
}

function OfferDialog({ offer, onClose, onSave }: { offer: CampaignOffer | null; onClose: () => void; onSave: (offer: CampaignOffer | null) => void }) {
  const [value, setValue] = useState(offer);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-5 rounded-2xl p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Add an offer</DialogTitle>
          <DialogDescription>Ads only state an offer you give them.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!value) return onSave(null);
            const parsed = OfferInput.safeParse(value);
            if (parsed.success) onSave(parsed.data);
            else setError(parsed.error.issues[0]?.message ?? "Check the offer.");
          }}
        >
          <OfferFields offer={value} onChange={setValue} />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            {offer && (
              <Button type="button" size="pill" variant="ghost" onClick={() => onSave(null)}>
                Remove
              </Button>
            )}
            <Button type="submit" size="pill">
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const GRID = "-mx-4 flex snap-x gap-5 overflow-x-auto px-4 pt-2 pb-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-7 sm:overflow-visible sm:px-0 *:w-[68%] *:shrink-0 *:snap-center sm:*:w-auto";

function Cards({ campaigns, ads, onOpen }: { campaigns: BrandCampaign[]; ads: BrandAd[]; onOpen: (id: string) => void }) {
  return (
    <ul className={GRID}>
      {campaigns.map((c) => (
        <li key={c.id}>
          <CampaignCard campaign={c} ads={ads.filter((a) => a.campaign_id === c.id)} onOpen={() => onOpen(c.id)} />
        </li>
      ))}
    </ul>
  );
}

/** A stack of the campaign's own ads with a real one on top (spec §1.5). */
function CampaignCard({ campaign: c, ads, onOpen }: { campaign: BrandCampaign; ads: BrandAd[]; onOpen: () => void }) {
  const { putCampaign } = useBrandLive();
  const [retrying, setRetrying] = useState(false);
  const top = ads.find((a) => a.image_url && !a.rejected_at) ?? ads.find((a) => a.image_url);
  const { ready, total } = progress(c, ads);
  const toReview = ads.filter((a) => a.image_url && !a.approved_version_id && !a.rejected_at).length;
  const approved = ads.filter((a) => a.approved_version_id).length;
  const error = c.error && c.error !== RETEXT_FAILED ? c.error : null;
  const line =
    c.status === "failed" ? null
    : ready < total ? `${ready} of ${total} ads ready`
    : total === 0 ? null
    : [toReview && `${toReview} ad${toReview === 1 ? "" : "s"} ready to review`, approved && `${approved} approved`].filter(Boolean).join(" · ") || "All rejected";
  const retry = async () => {
    setRetrying(true);
    const res = await retryCampaign(c.id).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
    putCampaign(res.ok ? { ...c, status: "writing", error: null } : { ...c, error: res.error });
    setRetrying(false);
  };
  return (
    <div className="group relative animate-in duration-300 fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none">
      <div className="relative mb-4 transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transition-none">
        {(top ? ads.length > 1 : c.status === "writing") && (
          <>
            <span aria-hidden className="absolute inset-0 translate-x-1.5 rotate-[2.4deg] rounded-2xl bg-foreground/10" />
            <span aria-hidden className="absolute inset-0 -translate-x-1 rotate-[-1.8deg] rounded-2xl bg-foreground/15" />
          </>
        )}
        {top ? (
          <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-muted shadow-card">
            <AdCanvas ad={top} sizes="(min-width: 640px) 370px, 68vw" eager />
          </div>
        ) : c.status === "writing" || ready < total ? (
          <AdShimmer label={ads.length ? "Drawing…" : "Writing…"} />
        ) : (
          <div className="flex aspect-[9/16] items-center justify-center rounded-2xl bg-muted p-6 text-center text-sm text-muted-foreground">{error ?? "No ads yet"}</div>
        )}
      </div>
      <button type="button" onClick={onOpen} className="block w-full rounded-lg text-left outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
        <span className="block font-semibold">{c.title}</span>
        <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{c.description}</span>
      </button>
      {line && <p className={cn("mt-1.5 text-sm", ready < total ? "text-muted-foreground" : "font-medium")}>{line}</p>}
      {c.status === "failed" && (
        <Button size="sm" variant="outline" className="relative z-[1] mt-2 rounded-full" disabled={retrying} onClick={() => void retry()}>
          Retry
        </Button>
      )}
    </div>
  );
}

/** Ideas are being thought up, or there are none and the user can ask for them. */
function NoIdeas({ brandId, claimedAt, askedAt, onAsked, reload }: { brandId: string; claimedAt: string | null; askedAt: number | null; onAsked: () => void; reload: () => Promise<void> }) {
  const now = useNow(true);
  const [error, setError] = useState<string | null>(null);
  // The claim says work started; asking a moment ago covers the gap before the server says so.
  const waiting = (!!claimedAt && now - Date.parse(claimedAt) < LIMITS.campaign.writingStaleMs) || (askedAt !== null && now - askedAt < 20_000);
  // The claim isn't a Realtime table: look now and then for it being given up.
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => void reload(), 8000);
    return () => clearInterval(id);
  }, [waiting, reload]);

  if (waiting && !error) {
    return (
      <div className="space-y-4" role="status">
        <p className="text-sm text-muted-foreground">Thinking up your first campaigns</p>
        <div className={GRID} aria-hidden>
          {Array.from({ length: LIMITS.starterCampaigns }, (_, i) => (
            <AdShimmer key={i} label="" />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-card p-5 text-sm shadow-card">
      <p className="flex-1">{error ?? (askedAt ? "We couldn't come up with ideas." : "We can come up with three campaigns, each with four finished ads.")}</p>
      <Button
        size="pill"
        onClick={() => {
          setError(null);
          onAsked();
          void getIdeas(brandId)
            .catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }))
            .then((res) => (res.ok ? reload() : setError(res.error)));
        }}
      >
        {askedAt ? "Try again" : "Get ideas"}
      </Button>
    </div>
  );
}
