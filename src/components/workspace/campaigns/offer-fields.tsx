"use client";

import { Input } from "@/components/ui/input";
import type { CampaignOffer } from "@/lib/campaigns/types";
import { LIMITS } from "@/lib/limits";

/** Offer text, code and end date (spec §1.5, §1.5b). Empty text means no offer. */
export function OfferFields({ offer, onChange }: { offer: CampaignOffer | null; onChange: (offer: CampaignOffer | null) => void }) {
  const o = offer ?? { text: "" };
  const set = (patch: Partial<CampaignOffer>) => {
    const next = { ...o, ...patch };
    onChange(next.text || next.code || next.ends_at ? next : null);
  };
  return (
    <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr]">
      <Input className="h-10 rounded-xl" aria-label="Offer" placeholder="20% off everything" maxLength={LIMITS.offerMaxChars} value={o.text} onChange={(e) => set({ text: e.currentTarget.value })} />
      <Input className="h-10 rounded-xl" aria-label="Offer code" placeholder="Code" maxLength={LIMITS.offerCodeMaxChars} value={o.code ?? ""} onChange={(e) => set({ code: e.currentTarget.value || undefined })} />
      <Input className="h-10 rounded-xl" aria-label="Offer end date" type="date" value={o.ends_at ?? ""} onChange={(e) => set({ ends_at: e.currentTarget.value || undefined })} />
    </div>
  );
}
