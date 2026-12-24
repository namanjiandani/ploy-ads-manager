"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { loadBrandAd, loadBrandLive } from "@/app/brands/[brandId]/workspace-actions";
import type { BrandAd, BrandLiveData, BrandRun } from "@/lib/brand-live/types";
import { createClient } from "@/lib/supabase/client";

export type BrandLive = {
  /** Undefined until the first load, when the page didn't bring them. */
  ads: BrandAd[] | undefined;
  runs: BrandRun[] | undefined;
  reload: () => Promise<void>;
};

const AD_KEYS = ["status", "status_changed_at", "current_version_id", "approved_version_id", "rejected_at", "warning", "error"] as const;

/**
 * The brand's ads and runs, kept live over Realtime (spec §3.4, R10 D10):
 * `ads` and `ad_runs` INSERT and UPDATE filtered by `brand_id`. When an ad's
 * `current_version_id` changes (or an unknown ad arrives) that ad is fetched
 * again for its image and brief; `ad_versions` isn't subscribed. The page
 * brings the first copy (`initial`). Without one (the kit was just confirmed,
 * or the page's read failed) it loads here at once, so nothing depends on
 * Realtime connecting. A full reload runs whenever the channel
 * (re)subscribes, so events missed while disconnected don't leave anything
 * stale. A reload that fails keeps what's shown.
 *
 * One copy per workspace (`BrandLiveProvider`), so switching tabs or opening
 * a product or an ad reads the same data without fetching again.
 */
export function useBrandLiveState(brandId: string, enabled: boolean, initial: BrandLiveData | null): BrandLive {
  const [ads, setAds] = useState<BrandAd[] | undefined>(initial?.ads);
  const [runs, setRuns] = useState<BrandRun[] | undefined>(initial?.runs);
  const seq = useRef(0);
  const latest = useRef(ads);
  useEffect(() => {
    latest.current = ads;
  }, [ads]);

  const reload = useCallback(async () => {
    const n = ++seq.current;
    const next = await loadBrandLive(brandId);
    if (n !== seq.current) return;
    setAds((prev) => next?.ads ?? prev ?? []);
    setRuns((prev) => next?.runs ?? prev ?? []);
  }, [brandId]);

  useEffect(() => {
    if (!enabled) return;
    if (latest.current === undefined) void reload();
    const supabase = createClient();
    const fetchOne = async (id: string) => {
      const ad = await loadBrandAd(id);
      if (!ad) return;
      setAds((prev) => (prev ? (prev.some((a) => a.id === id) ? prev.map((a) => (a.id === id ? ad : a)) : [...prev, ad]) : prev));
    };
    const channel = supabase
      .channel(`brand-live:${brandId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "ads", filter: `brand_id=eq.${brandId}` }, (payload) => {
        if (payload.eventType === "DELETE") return;
        const row = payload.new as Partial<BrandAd> & { id: string };
        // Read from the last render: an updater may run later.
        const known = latest.current?.find((a) => a.id === row.id);
        const newVersion = !!known && row.current_version_id !== undefined && known.current_version_id !== row.current_version_id;
        if (known) {
          setAds((prev) =>
            prev?.map((a) => {
              if (a.id !== row.id) return a;
              const next = { ...a };
              for (const k of AD_KEYS) if (row[k] !== undefined) (next as Record<string, unknown>)[k] = row[k];
              return next;
            }),
          );
        }
        if (!known || newVersion) void fetchOne(row.id);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ad_runs", filter: `brand_id=eq.${brandId}` }, (payload) => {
        if (payload.eventType === "DELETE") return;
        const r = payload.new as BrandRun;
        const run: BrandRun = { id: r.id, product_id: r.product_id, status: r.status, artifact_id: r.artifact_id, created_at: r.created_at, ideas_count: r.ideas_count };
        setRuns((prev) => (prev ? (prev.some((x) => x.id === run.id) ? prev.map((x) => (x.id === run.id ? run : x)) : [...prev, run]) : prev));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void reload();
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [brandId, enabled, reload]);

  return { ads, runs, reload };
}

const BrandLiveContext = createContext<BrandLive | null>(null);
export const BrandLiveProvider = BrandLiveContext.Provider;

export function useBrandLive(): BrandLive {
  const live = useContext(BrandLiveContext);
  if (!live) throw new Error("useBrandLive outside BrandLiveProvider");
  return live;
}
