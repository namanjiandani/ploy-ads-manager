"use client";

import { useEffect, useState } from "react";
import { loadLatestCampaign } from "@/app/brands/[brandId]/setup-actions";

type Campaign = NonNullable<Awaited<ReturnType<typeof loadLatestCampaign>>>;

/**
 * The work panel after pause 1: the confirmed campaign. The brief editor
 * (E5, #32) replaces this.
 */
export function CampaignPanel({ brandId, refreshKey }: { brandId: string; refreshKey: string }) {
  const [campaign, setCampaign] = useState<Campaign | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    void loadLatestCampaign(brandId).then((c) => {
      if (!cancelled) setCampaign(c);
    });
    return () => {
      cancelled = true;
    };
  }, [brandId, refreshKey]);

  if (campaign === undefined) {
    return (
      <div className="mx-auto w-full max-w-xl p-4 sm:p-8">
        <div className="h-40 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }
  if (campaign === null) {
    return (
      <div className="mx-auto w-full max-w-xl p-4 text-sm text-muted-foreground sm:p-8">
        No campaign yet. Ask the agent to start one.
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 sm:p-8">
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">Campaign</p>
        <h1 className="text-lg font-semibold">{campaign.name}</h1>
        {(campaign.goal || campaign.offer) && (
          <p className="text-sm text-muted-foreground">
            {[campaign.goal && `Goal: ${campaign.goal}`, campaign.offer && `Offer: ${campaign.offer}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {campaign.products.map((p, i) => (
          <li key={i} className="space-y-2">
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
        Next, the agent writes three ad briefs per product for you to check. That step is coming in the next
        version.
      </p>
    </div>
  );
}
