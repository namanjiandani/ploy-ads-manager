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
import { LoadingLine, WAITS } from "../loading-line";
import { Counter } from "../setup/fields";
import { OfferFields } from "./offer-fields";
import { ProductChips } from "./product-picker";

export type PromptDraft = { text: string; productIds: string[]; offer: CampaignOffer | null };
type State = { step: "writing" } | { step: "failed"; error: string } | { step: "check"; brief: CampaignBrief };

/** The campaign brief's request, started by Generate brief and dropped by Cancel. */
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

/** Campaign brief, pause 2 (spec §1.5b): the brief to check. */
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
      <DialogContent className="max-h-[92dvh] gap-5 overflow-y-auto rounded-4xl p-6 sm:max-w-2xl sm:p-8" onInteractOutside={(e) => e.preventDefault()}>
        {state?.step === "writing" && (
          <>
            <DialogHeader>
              <DialogTitle className="text-2xl">Writing your brief</DialogTitle>
              <DialogDescription>Just a few seconds. You can change anything next.</DialogDescription>
            </DialogHeader>
            <LoadingLine lines={WAITS.brief} />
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
              <DialogTitle className="text-2xl">That didn&apos;t work</DialogTitle>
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
  const { id, note, ...initial } = brief;
  const [form, setForm] = useState<BriefInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const set = (patch: Partial<BriefInput>) => setForm((f) => ({ ...f, ...patch }));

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
        <DialogTitle className="text-2xl">Campaign brief</DialogTitle>
        <DialogDescription>Does this sound right? Change anything. Every ad follows it.</DialogDescription>
      </DialogHeader>
      {note && (
        <p role="note" className="rounded-2xl bg-muted px-4 py-3 text-sm">
          {note}
        </p>
      )}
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
        {form.offer && <p className="text-xs text-muted-foreground">Shown on all {LIMITS.adsPerCampaign} ads.</p>}
      </Row>
      <Row label="Products">
        <div className="flex flex-wrap items-center gap-2">
          <ProductChips brandId={brandId} picked={form.productIds} onChange={(productIds) => set({ productIds })} />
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
