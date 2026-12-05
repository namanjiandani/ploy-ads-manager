"use client";

import { useEffect, useRef, useState } from "react";
import type { StepState } from "@/lib/research/steps";
import { createClient } from "@/lib/supabase/client";
import type { WorkspaceBrand } from "./workspace";

export type LiveBrand = WorkspaceBrand & {
  /** Step durations seen live in this tab: research_step changes stamped with updated_at. */
  liveTimings: Partial<Record<StepState["step"], number>>;
};

/**
 * The brand row, kept current over Realtime (spec §3.4: `brands`, UPDATE,
 * `id=eq.{id}`). Drives the research checklist. Realtime applies RLS, so
 * this only ever receives the visitor's own row.
 */
export function useLiveBrand(initial: WorkspaceBrand): LiveBrand {
  const [brand, setBrand] = useState<LiveBrand>({ ...initial, liveTimings: {} });
  const stepStartedAt = useRef<{ step: string; at: number } | null>(
    initial.research_status === "researching" ? { step: initial.research_step, at: Date.parse(initial.updated_at) } : null,
  );

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`brand:${initial.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "brands", filter: `id=eq.${initial.id}` },
        (payload) => {
          const row = payload.new as Partial<WorkspaceBrand>;
          setBrand((prev) => {
            const next = { ...prev, ...pick(row) };
            // Time a step from the update that entered it to the one that left it.
            const at = row.updated_at ? Date.parse(row.updated_at) : Date.now();
            const started = stepStartedAt.current;
            // "detect" ran in startBrand; its row time would be the wait before research began.
            if (row.research_step && started && started.step !== row.research_step && started.step !== "detect") {
              next.liveTimings = { ...prev.liveTimings, [started.step]: at - started.at };
            }
            if (row.research_step && started?.step !== row.research_step) {
              stepStartedAt.current = { step: row.research_step, at };
            }
            if (row.research_step === "detect") next.liveTimings = {}; // a Retry started over
            return next;
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [initial.id]);

  // Products are counted once the catalog step is past (not a Realtime table).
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

  // When research ends, read what it saved: the kit's name and one-liner,
  // and the step times it recorded.
  const researching = brand.research_status === "researching";
  useEffect(() => {
    if (researching) return;
    let cancelled = false;
    void createClient()
      .from("brand_kits")
      .select("name, one_liner, sources")
      .eq("brand_id", initial.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        const timings = (data.sources as { research_timings?: StepState[] } | null)?.research_timings;
        setBrand((prev) => ({
          ...prev,
          name: data.name ?? prev.name,
          one_liner: data.one_liner,
          timings: Array.isArray(timings) ? timings : prev.timings,
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [researching, initial.id]);

  return brand;
}

function pick(row: Partial<WorkspaceBrand>): Partial<WorkspaceBrand> {
  const out: Partial<WorkspaceBrand> = {};
  for (const key of ["research_status", "research_step", "research_error", "research_warnings", "updated_at"] as const) {
    if (row[key] !== undefined) (out as Record<string, unknown>)[key] = row[key];
  }
  return out;
}
