"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadAdsLibrary, loadLibraryAd } from "@/app/brands/[brandId]/ad-actions";
import type { LibraryAd, LibraryData } from "@/lib/jobs/library-types";
import { createClient } from "@/lib/supabase/client";

type AdRow = Omit<LibraryAd, "angle" | "headline" | "image_url" | "version_created_at">;
const AD_KEYS = [
  "status",
  "status_changed_at",
  "current_version_id",
  "approved_version_id",
  "rejected_at",
  "warning",
  "error",
] as const satisfies readonly (keyof AdRow)[];

/**
 * The open campaign (`campaignId`, or the newest when null) and its ads,
 * kept live over Realtime (spec §3.4):
 * `ads` INSERT and UPDATE for the campaign, `ad_versions` INSERT for its
 * ads. A full reload runs on load, whenever `refreshKey` changes and each
 * time the channel (re)subscribes, so events missed while disconnected
 * don't leave a card stale.
 */
export function useAdsLibrary(brandId: string, openCampaignId: string | null, refreshKey: string) {
  const [data, setData] = useState<LibraryData | null | undefined>(undefined);
  // Image URLs of versions seen over Realtime, by version id.
  const [versions, setVersions] = useState<Record<string, string>>({});
  const seq = useRef(0);
  const latest = useRef(data);
  useEffect(() => {
    latest.current = data;
  }, [data]);

  // A switch shows the skeleton, not the last campaign's cards, until the
  // new one loads. The channels below follow `data.campaign.id`.
  const [shownFor, setShownFor] = useState(openCampaignId);
  if (shownFor !== openCampaignId) {
    setShownFor(openCampaignId);
    setData(undefined);
  }

  const reload = useCallback(async () => {
    const n = ++seq.current;
    const next = await loadAdsLibrary(brandId, openCampaignId);
    if (n === seq.current) setData(next);
  }, [brandId, openCampaignId]);

  useEffect(() => {
    // The setState runs after the await, not synchronously in the effect.
    void reload();
  }, [reload, refreshKey]);

  const campaignId = data?.campaign.id ?? null;
  const adIds = useMemo(() => (data?.ads ?? []).map((a) => a.id).join(","), [data?.ads]);

  // ads: INSERT and UPDATE for this campaign.
  useEffect(() => {
    if (!campaignId) return;
    const supabase = createClient();
    const fetchOne = async (id: string) => {
      const ad = await loadLibraryAd(id);
      if (!ad) return;
      setData((prev) =>
        prev && prev.campaign.id === campaignId
          ? { ...prev, ads: prev.ads.some((a) => a.id === id) ? prev.ads.map((a) => (a.id === id ? ad : a)) : [...prev.ads, ad] }
          : prev,
      );
    };
    const channel = supabase
      .channel(`ads:${campaignId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "ads", filter: `campaign_id=eq.${campaignId}` },
        (payload) => {
          if (payload.eventType === "DELETE") return;
          const row = payload.new as AdRow;
          // Read from the last render: a setState updater may run later, so
          // flags set inside one can't be trusted here.
          const known = latest.current?.ads.find((a) => a.id === row.id);
          const unknown = !known;
          const newVersion = !!known && row.current_version_id !== undefined && known.current_version_id !== row.current_version_id;
          setData((prev) => {
            if (!prev || prev.campaign.id !== campaignId) return prev;
            if (!prev.ads.some((a) => a.id === row.id)) return prev;
            return {
              ...prev,
              ads: prev.ads.map((a) =>
                a.id !== row.id
                  ? a
                  : // A new current version: its image comes from `versions` (or a fetch).
                    {
                      ...a,
                      ...pick(row),
                      image_url: row.current_version_id === a.current_version_id ? a.image_url : null,
                      version_created_at: row.current_version_id === a.current_version_id ? a.version_created_at : null,
                    },
              ),
            };
          });
          // A new ad (from another tab, or More): its brief comes with a fetch.
          // So does a new current version (an edit or Restore can change the headline).
          if (unknown || newVersion) void fetchOne(row.id);
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void reload();
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [campaignId, reload]);

  // ad_versions: INSERT for the campaign's ads (the new image of a card).
  useEffect(() => {
    if (!adIds) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`ad_versions:${campaignId}:${adIds.length}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "ad_versions", filter: `ad_id=in.(${adIds})` },
        (payload) => {
          const v = payload.new as { id: string; image_url: string };
          setVersions((prev) => ({ ...prev, [v.id]: v.image_url }));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [adIds, campaignId]);

  // A card whose current version arrived before (or without) its INSERT event.
  const missing = useMemo(
    () =>
      (data?.ads ?? [])
        .filter((a) => a.current_version_id && !a.image_url && !versions[a.current_version_id])
        .map((a) => a.id)
        .join(","),
    [data?.ads, versions],
  );
  useEffect(() => {
    if (!missing) return;
    const t = setTimeout(() => {
      for (const id of missing.split(",")) {
        void loadLibraryAd(id).then((ad) => {
          if (ad?.image_url && ad.current_version_id) {
            setVersions((prev) => ({ ...prev, [ad.current_version_id!]: ad.image_url! }));
          }
        });
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [missing]);

  const withImages = useMemo(() => {
    if (!data) return data;
    return {
      ...data,
      ads: data.ads.map((a) => {
        const url = a.current_version_id ? (versions[a.current_version_id] ?? a.image_url) : null;
        return url === a.image_url ? a : { ...a, image_url: url };
      }),
    };
  }, [data, versions]);

  return { data: withImages, reload };
}

function pick(row: AdRow): Partial<LibraryAd> {
  const out: Partial<LibraryAd> = {};
  for (const key of AD_KEYS) {
    if (row[key] !== undefined) (out as Record<string, unknown>)[key] = row[key];
  }
  return out;
}
