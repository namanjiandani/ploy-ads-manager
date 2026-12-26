"use client";

import { ArrowLeftIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { addAds, deleteCampaign, retryCampaign, updateCampaign } from "@/app/brands/[brandId]/campaign-actions";
import { rejectAds, restoreAds } from "@/app/brands/[brandId]/review-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { BrandCampaign } from "@/lib/brand-live/types";
import { offerLine, RETEXT_FAILED } from "@/lib/campaigns/types";
import { LIMITS } from "@/lib/limits";
import { AdCard, isRunning } from "../ads/ad-card";
import { AdPlaceholder } from "../ads/ad-drift";
import { useDecide } from "../ads/use-decide";
import { kindOf } from "@/lib/product-ads/templates";
import { TemplateThumb, useFindTemplate } from "../product-ads/template-thumb";
import { useBrandLive } from "../use-brand-live";
import { BrandNotes } from "./brand-notes";

const UNREACHABLE = { ok: false as const, error: "We couldn't reach the server. Try again." };

/** One campaign and its ads (spec §1.5a), or a product's set of template ads (§1.5c). */
export function CampaignPage({
  brandId,
  campaignId,
  backLabel,
  onBack,
  onOpenAd,
  onMoreTemplates,
}: {
  brandId: string;
  campaignId: string;
  backLabel: string;
  onBack: () => void;
  onOpenAd: (adId: string, list: string[]) => void;
  /** Product sets: pick other templates for the same product. */
  onMoreTemplates: (productId: string) => void;
}) {
  const live = useBrandLive();
  const findTemplate = useFindTemplate();
  const decide = useDecide(live.reload);
  const [dialog, setDialog] = useState<"add" | "delete" | null>(null);
  // How many ads there were when Add ads was pressed, for the right number of empty frames.
  const [base, setBase] = useState<number | null>(null);
  const [rejecting, startReject] = useTransition();
  const campaign = live.data?.campaigns.find((c) => c.id === campaignId);

  const back = (
    <Button variant="outline" size="pill" className="bg-card" onClick={onBack}>
      <ArrowLeftIcon aria-hidden /> Back to {backLabel}
    </Button>
  );
  if (!live.data) return null;
  if (!campaign) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:px-6 sm:py-8">
        {back}
        <p className="text-muted-foreground">{backLabel === "Campaigns" ? "This campaign isn't" : "These ads aren't"} here any more.</p>
      </div>
    );
  }

  // A product set keeps the order its templates were picked in.
  const isSet = campaign.origin === "product";
  const kind = kindOf(campaign.products[0] ?? { productType: null, title: "" });
  const place = (template: string | null) => (template ? campaign.templates.indexOf(template) : -1);
  const ads = live.data.ads.filter((a) => a.campaign_id === campaignId).sort((a, b) => place(a.template) - place(b.template));
  const missing = isSet ? campaign.templates.filter((t) => !ads.some((a) => a.template === t)) : [];
  const shown = ads.filter((a) => !a.rejected_at);
  const rejected = ads.length - shown.length;
  const list = shown.map((a) => a.id);
  const writing = campaign.status === "writing";
  const expected = base !== null ? base + LIMITS.addAds : ads.length < LIMITS.adsPerCampaign ? LIMITS.adsPerCampaign : ads.length + 1;
  const coming = !writing ? 0 : isSet ? missing.length : Math.max(0, expected - ads.length);
  const rest = shown.filter((a) => a.status === "ready" && !a.approved_version_id);
  const approved = shown.filter((a) => a.approved_version_id).length;
  const offer = offerLine(campaign.offer);
  const error = campaign.error && campaign.error !== RETEXT_FAILED ? campaign.error : null;
  const canRetry = campaign.status === "failed" || (!!error && missing.length > 0);

  const start = async (fn: () => Promise<{ ok: true } | { ok: false; error: string }>) => {
    setBase(campaign.status === "live" ? ads.length : null);
    live.putCampaign({ ...campaign, status: "writing", error: null });
    const res = await fn().catch(() => UNREACHABLE);
    // There may have been nothing left to do: show what the server has.
    if (res.ok) return void live.reload();
    toast.error(res.error);
    live.putCampaign(campaign);
  };
  const rejectRest = () =>
    startReject(async () => {
      const res = await rejectAds(rest.map((a) => a.id)).catch(() => UNREACHABLE);
      if (!res.ok) return void toast.error(res.error);
      await live.reload();
      toast(`Rejected ${res.ids.length}`, { action: { label: "Undo", onClick: () => void restoreAds(res.ids).then(live.reload) } });
    });

  return (
    <div className="mx-auto w-full max-w-[1600px] p-4 sm:px-8 sm:py-6">
      {back}
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-5 rounded-3xl bg-card p-5 shadow-card lg:sticky lg:top-6">
          <Details key={campaign.id} campaign={campaign} />
          <div className="space-y-2">
            <h2 className="text-sm font-semibold">{campaign.products.length === 1 ? "Product" : "Products"}</h2>
            <ul className="space-y-2">
              {campaign.products.map((p) => (
                <li key={p.id} className="flex items-center gap-3 text-sm">
                  <span className="size-12 shrink-0 overflow-hidden rounded-xl bg-muted dark:bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail */}
                    {p.image && <img src={p.image} alt="" className="size-full object-contain mix-blend-multiply" />}
                  </span>
                  <span className="line-clamp-2">{p.title}</span>
                </li>
              ))}
            </ul>
          </div>
          {isSet && (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Templates</h2>
              <ul className="grid grid-cols-6 gap-2 lg:grid-cols-3">
                {campaign.templates.map((t) => (
                  <li key={t} className="relative aspect-[4/5] overflow-hidden rounded-lg bg-muted" title={findTemplate(t)?.name}>
                    <TemplateThumb id={t} kind={kind} photo={ads.find((a) => a.template === t)?.image_url ?? campaign.products[0]?.image} alt={findTemplate(t)?.name} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {offer && (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Offer</h2>
              <span className="inline-block rounded-full bg-status-info px-3 py-1.5 text-[13px] text-status-info-foreground">{offer}</span>
            </div>
          )}
          <Button size="sm" variant="ghost" className="-ml-2 rounded-full text-muted-foreground" disabled={writing || ads.some(isRunning)} onClick={() => setDialog("delete")}>
            <Trash2Icon aria-hidden /> {isSet ? "Delete these ads" : "Delete campaign"}
          </Button>
        </aside>

        <div className="space-y-6">
          <div className="space-y-1.5 text-center">
            <h1 className="page-title text-4xl">{isSet ? "Product ads" : "Campaign"}</h1>
            <p className="text-muted-foreground">{!shown.some((a) => a.image_url) && (writing || shown.some((a) => a.status !== "failed"))
                ? "Making your ads. The first take about a minute, and each one appears as soon as it's ready."
                : `Here are your ads. Click one to change it, approve the ones you like, or ${isSet ? "try other templates" : "add more"}.`}</p>
          </div>
          <BrandNotes brandId={brandId} />
          {error && (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-card p-4 text-sm shadow-card">
              <p className="flex-1">{error}</p>
              {canRetry && (
                <Button size="pill" onClick={() => void start(() => retryCampaign(campaign.id))}>
                  Retry
                </Button>
              )}
            </div>
          )}
          <ul className="grid grid-cols-2 gap-4 xl:grid-cols-3 2xl:grid-cols-4">
            {shown.map((ad, i) => (
              <li key={ad.id}>
                <AdCard ad={ad} slot={i} decide={decide} onOpen={() => onOpenAd(ad.id, list)} />
              </li>
            ))}
            {Array.from({ length: coming }, (_, i) => (
              <li key={`coming-${i}`}>
                <AdPlaceholder phase="writing" slot={shown.length + i} />
              </li>
            ))}
          </ul>
          {rejected > 0 && <p className="text-sm text-muted-foreground">{rejected} rejected. Find {rejected === 1 ? "it" : "them"} under Ads.</p>}
          {campaign.status !== "failed" && (
            <div className="pointer-events-none sticky bottom-4 z-20 flex justify-center gap-2 pt-2 *:pointer-events-auto sm:bottom-6">
              {approved > 0 && rest.length > 0 && (
                <Button size="pill" variant="outline" className="h-12 bg-card px-5 shadow-[0_8px_32px_rgb(33_33_33/0.2)] dark:shadow-float" disabled={rejecting} onClick={rejectRest}>
                  {rejecting && <Spinner />} Reject the rest
                </Button>
              )}
              <Button size="pill" className="h-12 px-6 text-base shadow-[0_8px_32px_rgb(33_33_33/0.25)] dark:shadow-float disabled:opacity-100 disabled:[&>*]:opacity-60" disabled={writing} onClick={() => (isSet && campaign.products[0] ? onMoreTemplates(campaign.products[0].id) : setDialog("add"))}>
                <PlusIcon aria-hidden /> <span>{isSet ? "Other templates" : "Add ads"}</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      {dialog === "add" && (
        <AddDialog
          onClose={() => setDialog(null)}
          onAdd={(note) => {
            setDialog(null);
            void start(() => addAds(campaign.id, note));
          }}
        />
      )}
      {dialog === "delete" && (
        <DeleteDialog
          campaign={campaign}
          total={ads.length}
          approved={approved}
          onClose={() => setDialog(null)}
          onDeleted={() => {
            onBack();
            void live.reload();
          }}
        />
      )}
    </div>
  );
}

/** The title and description, edited in place: saved on leaving the field. */
function Details({ campaign }: { campaign: BrandCampaign }) {
  const { putCampaign } = useBrandLive();
  const title = useRef<HTMLTextAreaElement>(null);
  const about = useRef<HTMLTextAreaElement>(null);
  const save = async () => {
    const next = { title: title.current!.value.trim(), description: about.current!.value.trim() };
    if (!next.title) title.current!.value = next.title = campaign.title;
    if (next.title === campaign.title && next.description === campaign.description) return;
    putCampaign({ ...campaign, ...next });
    const res = await updateCampaign(campaign.id, next).catch(() => UNREACHABLE);
    if (!res.ok) {
      toast.error(res.error);
      putCampaign(campaign);
    }
  };
  const field = "-mx-2 block w-full rounded-lg bg-transparent px-2 outline-none hover:bg-foreground/5 focus:ring-2 focus:ring-ring";
  return (
    <div className="min-w-0 space-y-1">
      <h2>
        <textarea
          ref={title}
          rows={1}
          aria-label="Campaign title"
          defaultValue={campaign.title}
          maxLength={LIMITS.campaignTitleMaxChars}
          onBlur={() => void save()}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            e.currentTarget.blur();
          }}
          className={`${field} field-sizing-content resize-none text-lg leading-snug font-semibold`}
        />
      </h2>
      <textarea
        ref={about}
        hidden={campaign.origin === "product"}
        aria-label="What the campaign is about"
        defaultValue={campaign.description}
        maxLength={LIMITS.campaignDescriptionMaxChars}
        rows={1}
        placeholder="What it's about"
        onBlur={() => void save()}
        className={`${field} field-sizing-content resize-none text-[15px] text-muted-foreground`}
      />
    </div>
  );
}

function AddDialog({ onClose, onAdd }: { onClose: () => void; onAdd: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-5 rounded-2xl p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Anything specific?</DialogTitle>
          <DialogDescription>We&apos;ll make {LIMITS.addAds} more ads, with new angles where we can.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onAdd(note);
          }}
        >
          <Input aria-label="Anything specific" className="h-11 rounded-xl" placeholder="Optional, like “outdoors, at sunset”" maxLength={500} value={note} onChange={(e) => setNote(e.currentTarget.value)} />
          <div className="flex justify-end">
            <Button type="submit" size="pill">
              Make {LIMITS.addAds} ads
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ campaign, total, approved, onClose, onDeleted }: { campaign: BrandCampaign; total: number; approved: number; onClose: () => void; onDeleted: () => void }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="gap-5 rounded-2xl p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Delete {campaign.title}?</DialogTitle>
          <DialogDescription>
            {total ? `This deletes its ${total} ad${total === 1 ? "" : "s"}${approved ? ` (${approved} approved)` : ""}. ` : ""}This can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button size="pill" variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="pill"
            variant="destructive"
            disabled={busy}
            onClick={() =>
              start(async () => {
                const res = await deleteCampaign(campaign.id).catch(() => UNREACHABLE);
                if (res.ok) onDeleted();
                else setError(res.error);
              })
            }
          >
            {busy && <Spinner />} Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
