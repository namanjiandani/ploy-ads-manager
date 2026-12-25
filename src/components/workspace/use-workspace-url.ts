"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";

export type WorkspaceView = "campaigns" | "products" | "ads" | "kit";
export const AD_FILTERS = ["to_review", "approved", "rejected"] as const;
export type AdFilter = (typeof AD_FILTERS)[number];

/**
 * The workspace's URL state (spec §1.1): `?view`, `?campaign`,
 * `?product` (the product being given templates, R13), `?filter`, `?ad`. Changes go through `history.pushState`, which Next.js turns into a
 * router update: `useSearchParams` follows, Back works, and nothing is
 * fetched from the server or remounted.
 */
export type WorkspacePatch = {
  view: WorkspaceView;
  campaign: string | null;
  product: string | null;
  filter: AdFilter | null;
  ad: string | null;
};

/** Params from before R11. `?run` is read as the campaign that run became; the rest open Campaigns. */
const OLD = ["run", "create", "back"];

export function useWorkspaceUrl() {
  const params = useSearchParams();
  const v = params.get("view");
  const f = params.get("filter");
  const state = {
    view: (v === "ads" || v === "kit" || v === "products" ? v : "campaigns") as WorkspaceView,
    campaign: params.get("campaign") ?? params.get("run"),
    // Before R11 `?product` meant something else, on a view that is gone.
    product: v === "products" ? params.get("product") : null,
    filter: (AD_FILTERS as readonly string[]).includes(f ?? "") ? (f as AdFilter) : null,
    ad: params.get("ad"),
  };

  /** Set or clear params (null clears). The default view is written as absent. */
  const go = useCallback((patch: Partial<WorkspacePatch>, how: "push" | "replace" = "push") => {
    const next = new URLSearchParams(window.location.search);
    if (next.has("run") && !next.has("campaign")) next.set("campaign", next.get("run")!);
    for (const key of OLD) next.delete(key);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || (key === "view" && value === "campaigns")) next.delete(key);
      else next.set(key, value);
    }
    const query = next.toString();
    const url = query ? `?${query}` : window.location.pathname;
    if (url === (window.location.search || window.location.pathname)) return;
    if (how === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
  }, []);

  return { ...state, go };
}
