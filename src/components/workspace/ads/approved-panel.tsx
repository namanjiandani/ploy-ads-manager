"use client";

import { Download } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { loadLibraryAd } from "@/app/brands/[brandId]/ad-actions";
import { loadApprovedAds } from "@/app/brands/[brandId]/approved-actions";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ANGLE_LABELS } from "@/lib/briefs/rules";
import type { AdAngle, ApprovedAd } from "@/lib/jobs/library-types";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { AttachedAd } from "../use-workspace-chat";
import { AdCard } from "./ad-card";
import { AdDrawer } from "./ad-drawer";
import { useNow } from "../use-now";

const ALL = "all";

/**
 * The Approved tab (spec §1.9, R7 D7): every approved ad of the brand, newest
 * approval first, with filters, selection and a .zip of what's chosen.
 * Clicking a card opens the ad drawer; its Iterate in chat takes the ad to
 * its campaign with the ad attached to the chat box.
 */
export function ApprovedPanel({
  brandId,
  busy,
  onIterate,
}: {
  brandId: string;
  busy: boolean;
  /** Opens the ad's campaign with the ad attached to the chat box. */
  onIterate: (campaignId: string, ad: AttachedAd) => void;
}) {
  const [ads, setAds] = useState<ApprovedAd[] | null | undefined>(undefined);
  const [campaign, setCampaign] = useState(ALL);
  const [product, setProduct] = useState(ALL);
  const [angle, setAngle] = useState(ALL);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const now = useNow(false);

  const reload = useCallback(async () => setAds(await loadApprovedAds(brandId)), [brandId]);
  useEffect(() => {
    void loadApprovedAds(brandId).then(setAds);
  }, [brandId]);

  // An ad unapproved (or changed) in the drawer updates its card; it leaves
  // the list on the next load, not while the drawer still shows it.
  const ids = useMemo(() => (ads ?? []).map((a) => a.id).join(","), [ads]);
  useEffect(() => {
    if (!ids) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`approved:${brandId}:${ids.length}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "ads", filter: `id=in.(${ids})` }, (payload) => {
        const id = (payload.new as { id: string }).id;
        void loadLibraryAd(id).then((row) => {
          if (row) setAds((prev) => prev?.map((a) => (a.id === id ? { ...a, ...row, image_url: row.image_url ?? a.image_url } : a)));
        });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [ids, brandId]);

  const all = useMemo(() => ads ?? [], [ads]);
  const campaigns = useMemo(() => uniqueBy(all.map((a) => a.campaign), (c) => c.id), [all]);
  const products = useMemo(
    () => uniqueBy(all.map((a) => ({ id: a.product_id, title: a.product_title })), (p) => p.id).sort((a, b) => a.title.localeCompare(b.title)),
    [all],
  );
  const angles = useMemo(() => [...new Set(all.map((a) => a.angle).filter((x): x is AdAngle => !!x))], [all]);

  if (ads === undefined) {
    return (
      <div className="mx-auto w-full max-w-5xl p-4 sm:p-8">
        <div className="h-40 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }
  if (ads === null) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-3 p-4 sm:p-8">
        <p className="text-sm text-destructive">We couldn&apos;t load the approved ads.</p>
        <Button size="sm" onClick={() => void reload()}>
          Retry
        </Button>
      </div>
    );
  }

  const shown = ads.filter(
    (a) =>
      (campaign === ALL || a.campaign.id === campaign) &&
      (product === ALL || a.product_id === product) &&
      (angle === ALL || a.angle === angle),
  );
  const filtered = shown.length !== ads.length;
  const chosen = shown.filter((a) => selected.has(a.id));
  // The selection if any; otherwise everything shown. No ids means the whole brand.
  const downloadIds = selecting && chosen.length ? chosen.map((a) => a.id) : filtered ? shown.map((a) => a.id) : null;
  const downloadCount = downloadIds?.length ?? ads.length;
  const tooMany = downloadCount > 300;
  const href = `/api/brands/${brandId}/approved${downloadIds ? `?ids=${downloadIds.join(",")}` : ""}`;
  const openAd = open ? (ads.find((a) => a.id === open) ?? null) : null;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (ads.length === 0) {
    return (
      <div className="mx-auto w-full max-w-2xl p-4 sm:p-8">
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Nothing approved yet. Open an ad and click Approve when it&apos;s ready to run.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 sm:p-8">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="sr-only">Approved ads</h1>
        <Filter label="Campaign" value={campaign} onChange={setCampaign} options={campaigns.map((c) => ({ value: c.id, label: c.archived ? `${c.name} (archived)` : c.name }))} />
        <Filter label="Product" value={product} onChange={setProduct} options={products.map((p) => ({ value: p.id, label: p.title }))} />
        <Filter label="Angle" value={angle} onChange={setAngle} options={angles.map((a) => ({ value: a, label: ANGLE_LABELS[a] }))} />
        <div className="ml-auto flex gap-2">
          <Button
            size="sm"
            variant={selecting ? "secondary" : "ghost"}
            onClick={() => {
              setSelecting((s) => !s);
              setSelected(new Set());
            }}
          >
            {selecting ? "Done" : "Select"}
          </Button>
          {downloadCount > 0 && !tooMany ? (
            <Button size="sm" variant="outline" asChild>
              <a href={href} download>
                <Download aria-hidden /> Download {downloadCount} (.zip)
              </a>
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled title={tooMany ? "Select 300 or fewer" : "Nothing to download"}>
              <Download aria-hidden /> Download (.zip)
            </Button>
          )}
        </div>
      </div>
      <p className="text-sm text-muted-foreground tabular-nums">
        {selecting
          ? `${chosen.length} selected. Click cards to select them.`
          : `${shown.length} approved ad${shown.length === 1 ? "" : "s"}${filtered ? ` of ${ads.length}` : ""}, newest first.`}
      </p>

      {shown.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No approved ads match these filters.</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3">
          {shown.map((ad) => (
            <li key={ad.id} className="relative space-y-1">
              <AdCard
                ad={ad}
                now={0}
                pending={false}
                attached={selecting && selected.has(ad.id)}
                onRetry={() => {}}
                onDismiss={() => {}}
                onRewrite={() => {}}
                onOpen={() => (selecting ? toggle(ad.id) : setOpen(ad.id))}
              />
              {selecting && (
                <input
                  type="checkbox"
                  className="absolute top-2 left-2 z-[2] size-5 accent-primary"
                  checked={selected.has(ad.id)}
                  onChange={() => toggle(ad.id)}
                  aria-label={`Select ${ad.product_title}${ad.angle ? `, ${ANGLE_LABELS[ad.angle]}` : ""}`}
                />
              )}
              <p className={cn("truncate text-xs text-muted-foreground", ad.campaign.archived && "italic")}>
                {ad.campaign.name}
                {ad.approved_version_no ? ` · v${ad.approved_version_no}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}

      <AdDrawer
        ad={openAd}
        open={!!openAd}
        now={now}
        pending={false}
        busy={busy}
        feedbackDraft=""
        onClose={() => {
          setOpen(null);
          // Drops ads unapproved while the drawer was open.
          void reload();
        }}
        onRetry={() => {}}
        onDismiss={() => {}}
        onFeedback={() => {}}
        onIterate={
          openAd
            ? () =>
                onIterate(openAd.campaign.id, {
                  id: openAd.id,
                  label: [openAd.product_title, openAd.angle && ANGLE_LABELS[openAd.angle]].filter(Boolean).join(" · "),
                  image: openAd.image_url,
                })
            : undefined
        }
      />
    </div>
  );
}

function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" aria-label={label} className="max-w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{`All ${label === "Campaign" ? "campaigns" : label === "Product" ? "products" : "angles"}`}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function uniqueBy<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Map<string, T>();
  for (const t of items) if (!seen.has(key(t))) seen.set(key(t), t);
  return [...seen.values()];
}
