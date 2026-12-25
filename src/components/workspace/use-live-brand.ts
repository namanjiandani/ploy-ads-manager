"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { WorkspaceBrand } from "./workspace";

export type LiveBrand = WorkspaceBrand;

const KEYS = ["research_status", "research_step", "research_error", "research_warnings", "updated_at", "screenshot_url"] as const;

/**
 * The brand row, kept current over Realtime (spec §3.4: `brands`, UPDATE,
 * `id=eq.{id}`). Drives the research screen. Realtime applies RLS, so this
 * only ever receives the visitor's own row. The row is read once more when
 * the channel connects, so a step that finished before it did isn't missed.
 */
export function useLiveBrand(initial: WorkspaceBrand): LiveBrand {
  const [brand, setBrand] = useState<LiveBrand>(initial);

  useEffect(() => {
    const supabase = createClient();
    const merge = (row: Partial<WorkspaceBrand>) =>
      setBrand((prev) =>
        // The read on connecting can arrive after a newer event.
        row.updated_at && Date.parse(row.updated_at) < Date.parse(prev.updated_at)
          ? prev
          : { ...prev, ...Object.fromEntries(KEYS.filter((k) => row[k] !== undefined).map((k) => [k, row[k]])) },
      );
    const channel = supabase
      .channel(`brand:${initial.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "brands", filter: `id=eq.${initial.id}` }, (payload) =>
        merge(payload.new as Partial<WorkspaceBrand>),
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        void supabase
          .from("brands")
          .select(KEYS.join(","))
          .eq("id", initial.id)
          .maybeSingle()
          .then(({ data }) => data && merge(data as unknown as Partial<WorkspaceBrand>));
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [initial.id]);

  // Counted once the catalog is read (products aren't a Realtime table).
  const pastCatalog = brand.research_step !== "detect" && brand.research_step !== "catalog";
  useEffect(() => {
    if (!pastCatalog) return;
    let cancelled = false;
    void createClient()
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("brand_id", initial.id)
      .then(({ count }) => {
        if (!cancelled && count != null) setBrand((prev) => ({ ...prev, productsCount: count }));
      });
    return () => {
      cancelled = true;
    };
  }, [pastCatalog, initial.id]);

  return brand;
}
