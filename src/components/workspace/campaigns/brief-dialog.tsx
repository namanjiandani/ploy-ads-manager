"use client";

import { useRef, useState, useTransition } from "react";
import { confirmCampaign, discardCampaignBrief } from "@/app/brands/[brandId]/campaign-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { BrandCampaign } from "@/lib/brand-live/types";
import { BriefInput, type CampaignBrief, type CampaignOffer } from "@/lib/campaigns/types";
import { LIMITS } from "@/lib/limits";
import { Counter } from "../setup/fields";
import { OfferFields } from "./offer-fields";
import { ProductPicker } from "./product-picker";
import { useCatalog } from "./use-catalog";

export type PromptDraft = { text: string; productIds: string[]; offer: CampaignOffer | null };
type State = { step: "writing" } | { step: "failed"; error: string } | { step: "check"; brief: CampaignBrief };

/** The campaign brief's request, started by Create campaign and dropped by Cancel. */
export function useBrief(brandId: string) {
  const [state, setState] = useState<State | null>(null);
  const run = useRef(0);
  const start = async (draft: PromptDraft, byHand = false) => {
    const n = ++run.current;
    setState({ step: "writing" });
    const res = await fetch("/api/campaigns/brief", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ brandId, prompt: draft.text, productIds: draft.productIds, offer: draft.offer, ...(byHand ? { byHand } : {}) }),
    })
      .then(async (r) => ({ ok: r.ok, body: (await r.json()) as CampaignBrief & { error?: string } }))
      .catch(() => ({ ok: false, body: { error: "We couldn't reach the server." } as CampaignBrief & { error?: string } }));
    // Cancelled meanwhile: don't leave its row behind.
    if (n !== run.current) return void (res.ok && discardCampaignBrief(res.body.id));
    setState(res.ok ? { step: "check", brief: res.body } : { step: "failed", error: res.body.error ?? "We couldn't write the brief." });
  };
  const close = (discard: boolean) => {
    run.current++;
    if (discard && state?.step === "check") void discardCampaignBrief(state.brief.id);
    setState(null);
  };
  return { state, start, close };
}

/** Campaign brief, pause 2 (spec §1.5b): "Does this sound right?" */
export function BriefDialog({
  brandId,
  state,
  onRetry,
  onByHand,
  onCancel,
  onConfirmed,
}: {
  brandId: string;
  state: State | null;
  onRetry: () => void;
  onByHand: () => void;
  onCancel: () => void;
  onConfirmed: (id: string, campaign: BrandCampaign | null) => void;
}) {
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-h-[92dvh] gap-5 overflow-y-auto rounded-2xl p-6 sm:max-w-xl" onInteractOutside={(e) => e.preventDefault()}>
        {state?.step === "writing" && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl">Writing your brief</DialogTitle>
              <DialogDescription>Usually about 10 seconds. You can change anything next.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3" aria-busy>
              {["h-10", "h-24", "h-10"].map((h, i) => (
                <div key={i} className={`sweep rounded-xl bg-muted ${h}`} />
              ))}
            </div>
          </>
        )}
        {state?.step === "failed" && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl">That didn&apos;t work</DialogTitle>
              <DialogDescription>{state.error}</DialogDescription>
            </DialogHeader>
            <div className="flex justify-end gap-2">
              <Button size="pill" variant="outline" onClick={onByHand}>
                Fill it in myself
              </Button>
              <Button size="pill" onClick={onRetry}>
                Retry
              </Button>
            </div>
          </>
        )}
        {state?.step === "check" && <BriefForm key={state.brief.id} brandId={brandId} brief={state.brief} onCancel={onCancel} onConfirmed={onConfirmed} />}
      </DialogContent>
    </Dialog>
  );
}

function BriefForm({ brandId, brief, onCancel, onConfirmed }: { brandId: string; brief: CampaignBrief; onCancel: () => void; onConfirmed: (id: string, campaign: BrandCampaign | null) => void }) {
  const { id, ...initial } = brief;
  const [form, setForm] = useState<BriefInput>(initial);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const { data: catalog } = useCatalog(brandId);
  const set = (patch: Partial<BriefInput>) => setForm((f) => ({ ...f, ...patch }));
  const products = form.productIds.flatMap((p) => catalog?.products.find((x) => x.id === p) ?? []);

  const submit = () => {
    const parsed = BriefInput.safeParse(form);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check the brief.");
    setError(null);
    start(async () => {
      const res = await confirmCampaign(id, parsed.data).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      if (!res.ok) return setError(res.error);
      onConfirmed(id, res.campaign);
    });
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <DialogHeader>
        <DialogTitle className="text-xl">Does this sound right?</DialogTitle>
        <DialogDescription>Every ad in this campaign follows it.</DialogDescription>
      </DialogHeader>
      <Row label="Title" htmlFor="brief-title" count={<Counter value={form.title} max={LIMITS.campaignTitleMaxChars} />}>
        <Input id="brief-title" className="h-10 rounded-xl" value={form.title} maxLength={LIMITS.campaignTitleMaxChars} onChange={(e) => set({ title: e.currentTarget.value })} />
      </Row>
      <Row label="What it's about" htmlFor="brief-about" count={<Counter value={form.description} max={LIMITS.campaignDescriptionMaxChars} />}>
        <Textarea id="brief-about" rows={3} className="rounded-xl" value={form.description} maxLength={LIMITS.campaignDescriptionMaxChars} onChange={(e) => set({ description: e.currentTarget.value })} />
      </Row>
      <Row label="Goal" htmlFor="brief-goal" count={<Counter value={form.goal} max={LIMITS.goalMaxChars} />}>
        <Input id="brief-goal" className="h-10 rounded-xl" placeholder="Optional" value={form.goal} maxLength={LIMITS.goalMaxChars} onChange={(e) => set({ goal: e.currentTarget.value })} />
      </Row>
      <Row label="Offer">
        <OfferFields offer={form.offer} onChange={(offer) => set({ offer })} />
      </Row>
      <Row label="Products">
        <div className="flex flex-wrap items-center gap-2">
          {products.map((p) => (
            <ProductPill key={p.id} title={p.title} image={p.image} />
          ))}
          <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => setPicking(true)}>
            {form.productIds.length ? "Change" : "Pick products"}
          </Button>
        </div>
      </Row>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" size="pill" variant="ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" size="pill" disabled={saving}>
          {saving && <Spinner />} Make {LIMITS.adsPerCampaign} ads
        </Button>
      </div>
      <ProductPicker
        brandId={brandId}
        open={picking}
        picked={form.productIds}
        onClose={() => setPicking(false)}
        onPick={(productIds) => {
          // "Let us choose" with nothing picked keeps what the brief chose.
          if (productIds.length) set({ productIds });
          setPicking(false);
        }}
      />
    </form>
  );
}

function Row({ label, htmlFor, count, children }: { label: string; htmlFor?: string; count?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        <span className="text-xs text-muted-foreground">{count}</span>
      </div>
      {children}
    </div>
  );
}

export function ProductPill({ title, image }: { title: string; image: string | null }) {
  return (
    <span className="inline-flex max-w-64 items-center gap-2 rounded-full bg-card py-1 pr-3 pl-1 text-[13px] shadow-card">
      <span className="size-7 shrink-0 overflow-hidden rounded-full bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail */}
        {image && <img src={image} alt="" className="size-full object-contain" />}
      </span>
      <span className="truncate">{title}</span>
    </span>
  );
}
