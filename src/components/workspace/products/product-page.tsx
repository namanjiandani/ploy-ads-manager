"use client";

// Product page (spec §1.5). A minimal page for the workspace shell (R10-7);
// R10-9 (#163) builds the composer, brief editor, run session and ad grid.
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBrandLive } from "../use-brand-live";
import { AdThumb } from "../ads/ads-tab";

export function ProductPage({ productId, onBack, onOpenAd }: { productId: string; onBack: () => void; onOpenAd: (adId: string) => void }) {
  const { ads, runs } = useBrandLive();
  const mine = ads?.filter((a) => a.product_id === productId) ?? [];
  const productRuns = runs?.filter((r) => r.product_id === productId) ?? [];
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <Button variant="link" className="px-0" onClick={onBack}>
        <ArrowLeftIcon aria-hidden /> Products
      </Button>
      <p className="text-sm text-muted-foreground">
        {productRuns.length} runs · {mine.length} ads
      </p>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {mine.map((a) => (
          <li key={a.id}>
            <AdThumb ad={a} onOpen={() => onOpenAd(a.id)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
