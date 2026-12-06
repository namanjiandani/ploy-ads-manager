"use client";

import { useEffect, useState } from "react";
import { loadLatestCampaign } from "@/app/brands/[brandId]/setup-actions";
import { Button } from "@/components/ui/button";

type Campaign = NonNullable<Awaited<ReturnType<typeof loadLatestCampaign>>>;

/**
 * The work panel after pause 1 when no brief editor is open: the campaign,
 * its products and how many ads each has. The ads library (E7, #34)
 * replaces the product list; its "More for <product>" (spec §1.6) is here
 * until then and asks the agent in the chat.
 */
export function CampaignPanel({
  brandId,
  refreshKey,
  busy,
  onAsk,
}: {
  brandId: string;
  refreshKey: string;
  busy: boolean;
  onAsk: (text: string) => void;
}) {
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

  const ads = campaign.products.reduce((n, p) => n + p.ads, 0);
  const waiting = campaign.products.reduce((n, p) => n + p.proposedBriefs, 0);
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
        {campaign.products.map((p) => (
          <li key={p.id} className="space-y-2">
            <div className="aspect-square overflow-hidden rounded-lg border bg-muted">
              {p.image && (
                // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN, sizes vary
                <img src={p.image} alt="" className="size-full object-cover" />
              )}
            </div>
            <p className="line-clamp-2 text-sm">{p.title}</p>
            {p.ads > 0 && (
              <>
                <p className="text-xs text-muted-foreground">
                  {p.ads} ad{p.ads === 1 ? "" : "s"} queued
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  disabled={busy}
                  onClick={() => onAsk(`More ads for ${p.title}, please.`)}
                >
                  <span className="truncate">More for {p.title}</span>
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        {ads > 0
          ? `${ads} ad${ads === 1 ? " is" : "s are"} queued. Drawing the images comes in the next version.`
          : waiting > 0
            ? `${waiting} brief${waiting === 1 ? " is" : "s are"} waiting. Tell the agent what to change, or ask it to show them again for Generate.`
            : "Next, the agent writes ad briefs for you to check."}
      </p>
    </div>
  );
}

