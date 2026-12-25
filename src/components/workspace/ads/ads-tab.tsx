"use client";

// Ads tab (spec §1.9): every ad of the brand, newest first, by decision, with
// Campaign, Product and Angle menus and Download approved.
import { DownloadIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isToReview, type BrandAd } from "@/lib/brand-live/types";
import { ANGLE_LABELS } from "@/lib/briefs/rules";
import { useBrandLive } from "../use-brand-live";
import type { AdFilter } from "../use-workspace-url";
import { AdCard, isRunning } from "./ad-card";
import { useDecide } from "./use-decide";

const ALL = "all";
const PILLS: { id: AdFilter; label: string; empty: string; test: (a: BrandAd) => boolean }[] = [
  { id: "to_review", label: "To review", empty: "Nothing to review.", test: isToReview },
  { id: "approved", label: "Approved", empty: "Nothing approved yet.", test: (a) => !!a.approved_version_id },
  { id: "rejected", label: "Rejected", empty: "Nothing rejected.", test: (a) => !!a.rejected_at },
];

export function AdsTab({
  brandId,
  filter,
  onFilter,
  onOpenAd,
}: {
  brandId: string;
  filter: AdFilter | null;
  onFilter: (f: AdFilter) => void;
  /** Opens the editor; `list` is the grid's order, for ← and →. */
  onOpenAd: (adId: string, list: string[]) => void;
}) {
  const { data, reload } = useBrandLive();
  const decide = useDecide(reload);
  const [campaign, setCampaign] = useState(ALL);
  const [product, setProduct] = useState(ALL);
  const [angle, setAngle] = useState(ALL);
  const ads = useMemo(() => [...(data?.ads ?? [])].reverse(), [data?.ads]);

  const inMenus = ads.filter((a) => (campaign === ALL || a.campaign_id === campaign) && (product === ALL || a.product_id === product) && (angle === ALL || a.angle === angle));
  const status = filter ?? (ads.some((a) => isToReview(a) && !isRunning(a)) || !ads.some((a) => a.approved_version_id) ? "to_review" : "approved");
  const pill = PILLS.find((p) => p.id === status)!;
  const shown = inMenus.filter(pill.test);
  const approved = inMenus.filter((a) => a.approved_version_id);
  const list = shown.map((a) => a.id);
  const whole = campaign === ALL && product === ALL && angle === ALL;
  const zip = `/api/brands/${brandId}/approved${whole ? "" : `?ids=${approved.map((a) => a.id).join(",")}`}`;

  const unique = (pairs: [string, string][]) => [...new Map(pairs)].sort((a, b) => a[1].localeCompare(b[1]));
  const campaigns = unique((data?.campaigns ?? []).filter((c) => ads.some((a) => a.campaign_id === c.id)).map((c) => [c.id, c.origin === "product" ? `${c.title} (product ads)` : c.title]));
  const products = unique(ads.map((a) => [a.product_id, a.product_title]));
  const angles = unique(ads.flatMap((a) => (a.angle ? [[a.angle, ANGLE_LABELS[a.angle]] as [string, string]] : [])));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 pb-16 sm:px-8 sm:pt-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-semibold tracking-tight">Ads</h1>
        {approved.length ? (
          <Button size="pill" variant="outline" className="bg-card" asChild>
            <a href={zip} download>
              <DownloadIcon aria-hidden /> Download approved · {approved.length}
            </a>
          </Button>
        ) : (
          <Button size="pill" variant="outline" disabled>
            <DownloadIcon aria-hidden /> Download approved
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Decision">
          {PILLS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={status === p.id}
              onClick={() => onFilter(p.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-medium transition-colors hover:border-foreground/30 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {p.label} <span className="tabular-nums opacity-60">{inMenus.filter(p.test).length}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Menu label="Campaign" all="All campaigns" value={campaign} onChange={setCampaign} options={campaigns} />
          <Menu label="Product" all="All products" value={product} onChange={setProduct} options={products} />
          <Menu label="Angle" all="All angles" value={angle} onChange={setAngle} options={angles} />
        </div>
      </div>
      {!data ? null : shown.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">{pill.empty}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {shown.map((ad, i) => (
            <li key={ad.id}>
              <AdCard ad={ad} slot={i} decide={decide} onOpen={() => onOpenAd(ad.id, list)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Menu({ label, all, value, onChange, options }: { label: string; all: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  if (options.length < 2) return null;
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 max-w-52 rounded-full bg-card" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{all}</SelectItem>
        {options.map(([id, name]) => (
          <SelectItem key={id} value={id}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
