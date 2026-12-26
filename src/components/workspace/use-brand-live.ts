"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { loadBrandAd, loadBrandCampaign, loadBrandLive } from "@/app/brands/[brandId]/workspace-actions";
import type { BrandAd, BrandCampaign, BrandLiveData } from "@/lib/brand-live/types";
import { createClient } from "@/lib/supabase/client";

export type BrandLive = {
  /** Undefined until the first load, when the page didn't bring it. */
  data: BrandLiveData | undefined;
  /** The brand's button colour, for the ads' text layer (spec §4.4). */
  primary: string | null;
  /** The kit's colours, primary first, for frames still being drawn (`AdDrift`). */
  colors: string[];
  reload: () => Promise<void>;
  /** Show a change to an ad at once, before the server and Realtime confirm it. */
  patchAd: (id: string, patch: Partial<BrandAd>) => void;
  putCampaign: (campaign: BrandCampaign) => void;
};

const AD_KEYS = [
  "status", "status_changed_at", "current_version_id", "approved_version_id", "rejected_at", "warning", "error",
  "layered", "headline", "cta", "show_price", "text_tone", "text_font", "final_url", "text_updating_at", "text_before",
] as const;
const CAMPAIGN_KEYS = ["status", "title", "description", "goal", "offer", "error"] as const;

function pick<T extends object>(row: Partial<T>, keys: readonly (keyof T)[]): Partial<T> {
  return Object.fromEntries(keys.filter((k) => row[k] !== undefined).map((k) => [k, row[k]])) as Partial<T>;
}

function put<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

/**
 * The brand's campaigns and ads, kept live over Realtime (spec §3.4): `ads`
 * and `campaigns`, filtered by `brand_id`. A new picture, an unknown ad or a
 * new campaign is fetched for what its row doesn't hold (the picture's URL,
 * the products); `ad_versions` isn't subscribed. The page brings the first
 * copy. A full reload runs whenever the channel (re)subscribes, so events
 * missed while disconnected don't leave anything stale. A reload that fails
 * keeps what's shown.
 *
 * One copy per workspace (`BrandLiveProvider`), so switching tabs or opening
 * a campaign or an ad reads the same data without fetching again.
 */
export function useBrandLiveState(brandId: string, enabled: boolean, initial: BrandLiveData | null): Omit<BrandLive, "primary" | "colors"> {
  const [data, setData] = useState<BrandLiveData | undefined>(initial ?? undefined);
  const seq = useRef(0);
  const latest = useRef(data);
  useEffect(() => {
    latest.current = data;
  }, [data]);

  const reload = useCallback(async () => {
    const n = ++seq.current;
    const next = await loadBrandLive(brandId).catch(() => null);
    if (n === seq.current && next) setData(next);
  }, [brandId]);

  const patchAd = useCallback(
    (id: string, patch: Partial<BrandAd>) => setData((d) => d && { ...d, ads: d.ads.map((a) => (a.id === id ? { ...a, ...patch } : a)) }),
    [],
  );
  const putCampaign = useCallback((c: BrandCampaign) => setData((d) => d && { ...d, campaigns: put(d.campaigns, c) }), []);

  useEffect(() => {
    if (!enabled) return;
    if (latest.current === undefined) void reload();
    const supabase = createClient();
    const channel = supabase
      .channel(`brand-live:${brandId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "ads", filter: `brand_id=eq.${brandId}` }, (payload) => {
        if (payload.eventType === "DELETE") {
          const { id } = payload.old as { id?: string };
          setData((d) => d && { ...d, ads: d.ads.filter((a) => a.id !== id) });
          return;
        }
        const row = payload.new as Partial<BrandAd> & { id: string };
        // Read from the last render: an updater may run later.
        const known = latest.current?.ads.find((a) => a.id === row.id);
        if (known) patchAd(row.id, pick(row, AD_KEYS));
        if (!known || (row.current_version_id !== undefined && known.current_version_id !== row.current_version_id)) {
          void loadBrandAd(row.id).then((ad) => ad && setData((d) => d && { ...d, ads: put(d.ads, ad) }));
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "campaigns", filter: `brand_id=eq.${brandId}` }, (payload) => {
        if (payload.eventType === "DELETE") {
          const { id } = payload.old as { id?: string };
          setData((d) => d && { ...d, campaigns: d.campaigns.filter((c) => c.id !== id) });
          return;
        }
        const row = payload.new as Partial<BrandCampaign> & { id: string };
        const known = latest.current?.campaigns.find((c) => c.id === row.id);
        if (known) setData((d) => d && { ...d, campaigns: d.campaigns.map((c) => (c.id === row.id ? { ...c, ...pick(row, CAMPAIGN_KEYS) } : c)) });
        // A campaign is saved just before its products are linked to it.
        if (!known?.products.length) void loadBrandCampaign(row.id).then((c) => c && putCampaign(c));
        // The font arrives with the first ads, and isn't a Realtime table.
        if (row.status === "live" && !latest.current?.font) void reload();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void reload();
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [brandId, enabled, reload, patchAd, putCampaign]);

  // While something is being written or drawn, look again now and then. A reload also sweeps
  // work whose server died, so a card can't look busy forever in an open tab.
  const waiting =
    enabled &&
    !!data &&
    (data.campaigns.some((c) => c.status === "writing") || data.ads.some((a) => a.text_updating_at || (a.status !== "ready" && a.status !== "failed")));
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void reload(), 60_000);
    return () => clearInterval(timer);
  }, [waiting, reload]);

  return { data, reload, patchAd, putCampaign };
}

const BrandLiveContext = createContext<BrandLive | null>(null);
export const BrandLiveProvider = BrandLiveContext.Provider;

export function useBrandLive(): BrandLive {
  const live = useContext(BrandLiveContext);
  if (!live) throw new Error("useBrandLive outside BrandLiveProvider");
  return live;
}
