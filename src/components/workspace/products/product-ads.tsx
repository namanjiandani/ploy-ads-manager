"use client";

// The product's ads (spec §1.5, §1.6): filter pills, grouped by run under a
// quiet label, decided from the card with Undo. More angles and Make another
// start new runs (§2.4).
import { LayersIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { dismissAdError, retryAd } from "@/app/brands/[brandId]/ad-actions";
import { approveAd, unapproveAd } from "@/app/brands/[brandId]/ad-detail-actions";
import type { ProductRun } from "@/app/brands/[brandId]/product-actions";
import { rejectAds, restoreAds } from "@/app/brands/[brandId]/review-actions";
import { Button } from "@/components/ui/button";
import { isToReview, type BrandAd } from "@/lib/brand-live/types";
import type { AdAngle } from "@/lib/jobs/library-types";
import { cn } from "@/lib/utils";
import { AdCard, isRunning } from "../ads/ad-card";
import type { AdFilter } from "../use-workspace-url";
import { useNow } from "../use-now";
import { runLabel } from "./run-review";

const FILTERS: { id: AdFilter; label: string }[] = [
  { id: "to_review", label: "To review" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "all", label: "All" },
];

const EMPTY: Record<AdFilter, string> = {
  to_review: "Nothing left to review.",
  approved: "Nothing approved yet. Open an ad and click Approve when it's ready to run.",
  rejected: "Nothing rejected.",
  all: "No ads yet.",
};

function matches(ad: BrandAd, f: AdFilter): boolean {
  if (f === "rejected") return !!ad.rejected_at;
  if (ad.rejected_at) return false;
  if (f === "approved") return !!ad.approved_version_id;
  if (f === "to_review") return isToReview(ad);
  return true;
}

/** R10: To review while anything is to review (running and failed included), else Approved. */
export function defaultFilter(ads: BrandAd[]): AdFilter {
  return ads.some(isToReview) ? "to_review" : "approved";
}

export function ProductAds({
  ads,
  runs,
  filter,
  onFilter,
  onOpenAd,
  reload,
  onMoreAngles,
  onMakeAnother,
  starting,
}: {
  ads: BrandAd[];
  runs: ProductRun[];
  filter: AdFilter;
  onFilter: (f: AdFilter) => void;
  onOpenAd: (adId: string) => void;
  reload: () => Promise<void>;
  /** A new run with the same settings and every angle used so far excluded. */
  onMoreAngles: () => void;
  /** A new 1-variation run from the rejected ad's run, with an untried angle (R8 D8). */
  onMakeAnother: (ad: BrandAd) => void;
  /** A More angles or Make another run is being created. */
  starting: boolean;
}) {
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [sweeping, setSweeping] = useState(false);
  const now = useNow(ads.some(isRunning));

  const act = async (adId: string, fn: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>) => {
    setPending((p) => ({ ...p, [adId]: true }));
    const res = await fn(adId).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
    if (!res.ok) toast.error(res.error);
    // Wait for fresh rows, so a decided card leaves before its toast shows.
    await reload();
    setPending((p) => Object.fromEntries(Object.entries(p).filter(([id]) => id !== adId)));
    return res.ok;
  };

  const approve = async (ad: BrandAd) => {
    if (await act(ad.id, approveAd)) toast("Approved", { action: { label: "Undo", onClick: () => void act(ad.id, unapproveAd) } });
  };
  const reject = async (ad: BrandAd) => {
    if (!(await act(ad.id, (id) => rejectAds([id])))) return;
    toast("Rejected", {
      description: "It's kept under Rejected.",
      action: { label: "Undo", onClick: () => void act(ad.id, (id) => restoreAds([id])) },
      cancel: { label: "Make another", onClick: () => onMakeAnother(ad) },
    });
  };

  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, ads.filter((a) => matches(a, f.id)).length])) as Record<AdFilter, number>;
  const shown = ads.filter((a) => matches(a, filter));
  const leftOver = ads.filter((a) => isToReview(a) && !isRunning(a));
  const anyApproved = counts.approved > 0;

  const rejectRest = async () => {
    setSweeping(true);
    const res = await rejectAds(leftOver.map((a) => a.id));
    await reload();
    setSweeping(false);
    if (!res.ok) return void toast.error(res.error);
    const n = res.ids.length;
    toast(`Rejected ${n} ad${n === 1 ? "" : "s"}`, {
      description: "They're kept under Rejected.",
      action: {
        label: "Undo",
        onClick: async () => {
          const back = await restoreAds(res.ids);
          void reload();
          if (!back.ok) toast.error(back.error);
        },
      },
    });
  };

  // Newest run first; ads from before runs (campaigns) last.
  const order = new Map(runs.map((r, i) => [r.id, i]));
  const groups = new Map<string, BrandAd[]>();
  for (const ad of shown) {
    const key = ad.run_id ?? "none";
    groups.set(key, [...(groups.get(key) ?? []), ad]);
  }
  const sorted = [...groups.entries()].sort(([a], [b]) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity));

  return (
    <section aria-label="Ads" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter ads">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => onFilter(f.id)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
                filter === f.id ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-muted",
              )}
            >
              {f.label}
              <span className="tabular-nums opacity-60">{counts[f.id]}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          {anyApproved && leftOver.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => void rejectRest()} disabled={sweeping}>
              Reject the rest
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onMoreAngles} disabled={starting}>
            <LayersIcon aria-hidden /> More angles
          </Button>
        </div>
      </div>

      {sorted.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{EMPTY[filter]}</p>
      ) : (
        sorted.map(([key, group]) => {
          const info = runs.find((r) => r.id === key);
          return (
            <div key={key} className="space-y-2">
              <h3 className="text-xs text-muted-foreground">{key === "none" ? "Earlier ads" : runLabel(info, group[0].created_at)}</h3>
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {group.map((ad) => (
                  <li key={ad.id}>
                    <AdCard
                      ad={ad}
                      now={now}
                      pending={!!pending[ad.id]}
                      onRetry={() => void act(ad.id, retryAd)}
                      onDismiss={() => void act(ad.id, dismissAdError)}
                      onRewrite={() => onOpenAd(ad.id)}
                      onOpen={() => onOpenAd(ad.id)}
                      review={{
                        busy: !!pending[ad.id],
                        onApprove: () => void approve(ad),
                        onReject: () => void reject(ad),
                        onRestore: () => void act(ad.id, (id) => restoreAds([id])),
                      }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          );
        })
      )}
    </section>
  );
}

/** Every angle this product's ads have used, for More angles and Make another. */
export function anglesUsed(ads: BrandAd[]): AdAngle[] {
  return [...new Set(ads.flatMap((a) => (a.angle ? [a.angle] : [])))];
}
