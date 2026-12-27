"use client";

import { SparklesIcon, TagIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getIdeas, retryCampaign } from "@/app/brands/[brandId]/campaign-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { BrandAd, BrandCampaign } from "@/lib/brand-live/types";
import { offerLine, OfferInput, RETEXT_FAILED, type CampaignOffer } from "@/lib/campaigns/types";
import { LIMITS } from "@/lib/limits";
import { cn } from "@/lib/utils";
import { AdCanvas } from "../ads/ad-canvas";
import { AdDrift, AdPlaceholder } from "../ads/ad-drift";
import { useBrandLive } from "../use-brand-live";
import { LoadingLine, WAITS } from "../loading-line";
import { useNow } from "../use-now";
import { BrandNotes } from "./brand-notes";
import { BriefDialog, useBrief, type PromptDraft } from "./brief-dialog";
import { progress } from "./ideas-state";
import { OfferFields } from "./offer-fields";
import { ProductChips } from "./product-picker";

export const EMPTY_PROMPT: PromptDraft = { text: "", productIds: [], offer: null };

/** Ideas that work for any store: a customer and their moment, which is what the brief writer does best with. */
const EXAMPLES = ["Gifts for someone who's hard to shop for", "First-time buyers who aren't sure it's worth it", "Busy mornings when everything takes too long"];

/** Campaigns (spec §1.5): a prompt box, recent campaigns, and suggestions that already have ads. */
export function CampaignsTab({
  brandId,
  prompt,
  onPrompt,
  onOpen,
  ideasAskedAt,
  onIdeasAsked,
}: {
  brandId: string;
  /** Kept by the workspace, so switching tabs doesn't lose it. */
  prompt: PromptDraft;
  onPrompt: (p: PromptDraft) => void;
  onOpen: (campaignId: string) => void;
  /** When this tab asked for the first ideas (Let's go, Try again), before the server says so. */
  ideasAskedAt: number | null;
  onIdeasAsked: () => void;
}) {
  const { data, putCampaign, reload } = useBrandLive();
  const brief = useBrief(brandId);
  const [offering, setOffering] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const ads = data?.ads ?? [];
  // A brief still being checked isn't a campaign yet.
  const campaigns = (data?.campaigns ?? []).filter((c) => c.status !== "review" && c.origin !== "product");
  const approvedIn = new Set(ads.filter((a) => a.approved_version_id).map((a) => a.campaign_id));
  const mine = campaigns.filter((c) => c.origin === "prompt" || approvedIn.has(c.id)).reverse();
  const allIdeas = campaigns.filter((c) => c.origin === "suggested");
  const ideas = allIdeas.filter((c) => !approvedIn.has(c.id)).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const canCreate = !!prompt.text.trim() || prompt.productIds.length > 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-14 p-4 pb-16 sm:px-8 sm:pt-16">
      <div className="glow mx-auto max-w-3xl space-y-8">
        <div className="space-y-2 text-center">
          <h1 className="page-title text-4xl sm:text-5xl">Campaigns</h1>
          <p className="text-muted-foreground">Start from our suggestions, or describe a new campaign.</p>
        </div>
        <BrandNotes brandId={brandId} />
        <form
          className="rounded-4xl bg-card p-5 shadow-[0_8px_32px_rgb(33_33_33/0.1)] dark:shadow-card transition-shadow focus-within:ring-2 focus-within:ring-foreground/15"
          onSubmit={(e) => {
            e.preventDefault();
            if (canCreate) void brief.start(prompt);
          }}
        >
          <textarea
            ref={box}
            aria-label="Describe a campaign"
            placeholder="Who is it for, and what's going on in their life?"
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
            <ProductChips brandId={brandId} picked={prompt.productIds} onChange={(productIds) => onPrompt({ ...prompt, productIds })} />
            <Button type="button" size="pill" variant="secondary" className="max-w-full" onClick={() => setOffering(true)}>
              <TagIcon aria-hidden /> <span className="truncate">{offerLine(prompt.offer) ?? "Offer"}</span>
            </Button>
            <Button type="submit" size="pill" className="ml-auto h-10 px-5" disabled={!canCreate}>
              <SparklesIcon aria-hidden /> Generate brief
            </Button>
          </div>
        </form>
        <div className="-mt-3 space-y-3 text-center text-sm text-muted-foreground">
          <p>You&apos;ll get {LIMITS.adsPerCampaign} image ads. You check the brief first.</p>
          {/* Keeps its room once there is an idea, so the page doesn't jump while typing. */}
          <div className={cn("flex flex-wrap justify-center gap-2", (prompt.text || prompt.productIds.length > 0) && "invisible")}>
            {EXAMPLES.map((text) => (
              <button
                key={text}
                type="button"
                className="rounded-full border px-3 py-1.5 transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                onClick={() => {
                  onPrompt({ ...prompt, text });
                  box.current?.focus();
                }}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mine.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Recent campaigns</h2>
          <Cards campaigns={mine} ads={ads} onOpen={onOpen} />
        </section>
      )}
      {data && (ideas.length > 0 || allIdeas.length === 0) && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Suggestions based on your brand kit</h2>
          {ideas.length > 0 ? (
            <Cards campaigns={ideas} ads={ads} onOpen={onOpen} />
          ) : (
            <NoIdeas brandId={brandId} claimedAt={data.starterClaimedAt} askedAt={ideasAskedAt} onAsked={onIdeasAsked} reload={reload} />
          )}
        </section>
      )}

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
          <DialogDescription>It goes on every ad, with its code and end date.</DialogDescription>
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

const GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
const FRAME = "relative mx-auto aspect-[9/16] w-44 overflow-hidden rounded-xl";

function Cards({ campaigns, ads, onOpen }: { campaigns: BrandCampaign[]; ads: BrandAd[]; onOpen: (id: string) => void }) {
  return (
    <ul className={GRID}>
      {campaigns.map((c, i) => (
        <li key={c.id} className="flex">
          <CampaignCard campaign={c} slot={i} ads={ads.filter((a) => a.campaign_id === c.id)} onOpen={() => onOpen(c.id)} />
        </li>
      ))}
    </ul>
  );
}

/** One of the campaign's own ads, its title and its whole idea (spec §1.5). */
function CampaignCard({ campaign: c, slot, ads, onOpen }: { campaign: BrandCampaign; slot: number; ads: BrandAd[]; onOpen: () => void }) {
  const { putCampaign } = useBrandLive();
  const [retrying, setRetrying] = useState(false);
  const top = ads.find((a) => a.image_url && !a.rejected_at) ?? ads.find((a) => a.image_url);
  const { ready, total } = progress(c, ads);
  // The first picture stays covered until it has loaded, then the cover fades.
  const [loaded, setLoaded] = useState(!!top);
  const waiting = top ? !loaded : c.status === "writing" || ready < total;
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
    <div className="group relative flex w-full animate-in flex-col rounded-3xl bg-card p-6 shadow-card transition-shadow duration-200 ease-snap fade-in-0 slide-in-from-bottom-2 hover:shadow-[0_12px_32px_rgb(33_33_33/0.14)] dark:hover:shadow-float motion-reduce:animate-none">
      <div className={cn(FRAME, "mb-6 bg-muted transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none")}>
        {top && <AdCanvas ad={top} sizes="180px" eager onLoad={() => setLoaded(true)} />}
        <AdDrift show={waiting} slot={slot} phase={ads.length ? "drawing" : "writing"} />
        {!top && !waiting && (
          <div className="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground">{error ?? "No ads yet"}</div>
        )}
      </div>
      <button type="button" onClick={onOpen} className="block w-full text-left outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
        <span className="block text-lg leading-snug font-semibold">{c.title}</span>
        <span className="mt-1.5 block text-[15px] text-muted-foreground">{c.description}</span>
      </button>
      {line && <p className={cn("mt-auto pt-4 text-sm", ready < total ? "text-muted-foreground" : "font-medium")}>{line}</p>}
      {c.status === "failed" && (
        <Button size="sm" variant="outline" className="relative z-[1] mt-4 self-start rounded-full" disabled={retrying} onClick={() => void retry()}>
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
      <div className="space-y-4" aria-busy>
        <LoadingLine lines={WAITS.ideas} />
        <div className={GRID} aria-hidden>
          {Array.from({ length: LIMITS.starterCampaigns }, (_, i) => (
            <div key={i} className="rounded-3xl bg-card p-6 shadow-card">
              <AdPlaceholder slot={i} className="mx-auto mb-6 w-44 rounded-xl shadow-none" />
              <div className="sweep h-5 w-2/3 rounded-full bg-muted" />
              <div className="sweep mt-3 h-12 rounded-xl bg-muted" />
            </div>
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
