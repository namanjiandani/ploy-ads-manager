"use client";

// Deciding from a card or the editor (spec §1.6, R8 D1, D3): Approve and
// Reject with an Undo toast, Restore, Retry and Dismiss. Shared by the
// campaign page, the Ads tab and the ad editor.
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { dismissAdError, retryAd } from "@/app/brands/[brandId]/ad-actions";
import { approveAd, tryDifferentPicture, unapproveAd } from "@/app/brands/[brandId]/ad-detail-actions";
import { rejectAds, restoreAds } from "@/app/brands/[brandId]/review-actions";
import type { BrandAd } from "@/lib/brand-live/types";
import { useBrandLive } from "../use-brand-live";

type Result = { ok: true } | { ok: false; error: string };

export function useDecide() {
  const { reload, startAd } = useBrandLive();
  const [pending, setPending] = useState<Record<string, boolean>>({});

  const act = useCallback(
    async (adId: string, fn: (id: string) => Promise<Result>, starting?: string) => {
      setPending((p) => ({ ...p, [adId]: true }));
      const run = () => fn(adId).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      const res = await (starting ? startAd(adId, starting, run) : run());
      if (!res.ok) toast.error(res.error);
      // Wait for fresh rows, so a decided card leaves before its toast shows.
      if (!starting) await reload();
      setPending((p) => Object.fromEntries(Object.entries(p).filter(([id]) => id !== adId)));
      return res.ok;
    },
    [reload, startAd],
  );

  const approve = async (ad: BrandAd) => {
    const ok = await act(ad.id, approveAd);
    if (ok) toast("Approved", { action: { label: "Undo", onClick: () => void act(ad.id, unapproveAd) } });
    return ok;
  };
  const reject = async (ad: BrandAd) => {
    const ok = await act(ad.id, (id) => rejectAds([id]));
    if (ok) {
      toast("Rejected", {
        description: "It's kept under Ads, in Rejected.",
        action: { label: "Undo", onClick: () => void act(ad.id, (id) => restoreAds([id])) },
      });
    }
    return ok;
  };

  return {
    pending,
    act,
    approve,
    reject,
    restore: (ad: BrandAd) => act(ad.id, (id) => restoreAds([id])),
    unapprove: (ad: BrandAd) => act(ad.id, unapproveAd),
    retry: (ad: BrandAd) => act(ad.id, retryAd, "Trying again"),
    newPicture: (ad: BrandAd) => act(ad.id, tryDifferentPicture, "Planning a new picture"),
    dismiss: (ad: BrandAd) => act(ad.id, dismissAdError),
  };
}

export type Decide = ReturnType<typeof useDecide>;
