"use client";

// Ads tab (spec §1.9). A live grid for the workspace shell (R10-7); R10-10
// (#164) builds the filters, decisions, select and downloads.
import { PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { BrandAd } from "@/lib/brand-live/types";
import { PickProductSheet } from "../products/pick-product-sheet";
import { useBrandLive } from "../use-brand-live";

export function AdsTab({
  brandId,
  onOpenAd,
  onCreate,
}: {
  brandId: string;
  onOpenAd: (adId: string) => void;
  /** A product was picked in the sheet (spec §1.4b). */
  onCreate: (productId: string) => void;
}) {
  const { ads } = useBrandLive();
  const [picking, setPicking] = useState(false);
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Ads</h1>
        <Button className="ml-auto" onClick={() => setPicking(true)}>
          <PlusIcon /> Create ad
        </Button>
      </div>
      <PickProductSheet brandId={brandId} open={picking} onOpenChange={setPicking} onPick={(id) => onCreate(id)} />
      {ads?.length === 0 && <p className="text-sm text-muted-foreground">No ads yet.</p>}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {[...(ads ?? [])].reverse().map((a) => (
          <li key={a.id}>
            <AdThumb ad={a} onOpen={() => onOpenAd(a.id)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AdThumb({ ad, onOpen }: { ad: BrandAd; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="w-full space-y-1 text-left" data-ad={ad.id}>
      {ad.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage image
        <img src={ad.image_url} alt={ad.headline ?? ""} className="aspect-[9/16] w-full rounded-lg border bg-muted object-cover" />
      ) : (
        <div className="aspect-[9/16] w-full animate-pulse rounded-lg bg-muted" />
      )}
      <p className="truncate text-xs text-muted-foreground">
        {ad.angle ?? "ad"} · <span data-status>{statusWord(ad)}</span>
      </p>
    </button>
  );
}

function statusWord(a: BrandAd): string {
  if (a.approved_version_id) return "approved";
  if (a.rejected_at) return "rejected";
  return a.status;
}

/** The ad drawer (spec §1.7), opened by `?ad=` over any screen. R10-10 (#164) builds it out. */
export function AdDrawerShell({ adId, onClose }: { adId: string; onClose: () => void }) {
  const { ads } = useBrandLive();
  const ad = ads?.find((a) => a.id === adId);
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/20" onClick={onClose}>
      <aside
        role="dialog"
        aria-label="Ad"
        className="h-full w-full max-w-[500px] space-y-4 overflow-y-auto border-l bg-card p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">{ad?.headline ?? "Ad"}</p>
          <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close">
            <XIcon />
          </Button>
        </div>
        {ad ? <AdThumb ad={ad} onOpen={() => {}} /> : <p className="text-sm text-muted-foreground">Loading…</p>}
      </aside>
    </div>
  );
}
