"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";

export type WorkspaceView = "products" | "ads" | "kit";
export const AD_FILTERS = ["to_review", "approved", "rejected", "all"] as const;
export type AdFilter = (typeof AD_FILTERS)[number];

/**
 * The workspace's URL state (spec §1.1): `?view`, `?product`, `?create`,
 * `?filter`, `?ad`. Changes go through `history.pushState`, which Next.js
 * turns into a router update: `useSearchParams` follows, Back works, and
 * nothing is fetched from the server or remounted.
 */
export function useWorkspaceUrl() {
  const params = useSearchParams();
  const v = params.get("view");
  const f = params.get("filter");
  const state = {
    view: (v === "ads" || v === "kit" ? v : "products") as WorkspaceView,
    product: params.get("product"),
    create: params.get("create") === "1",
    filter: (AD_FILTERS as readonly string[]).includes(f ?? "") ? (f as AdFilter) : null,
    ad: params.get("ad"),
  };

  /** Set or clear params (null clears). `view` other than products, and false `create`, are written as absent. */
  const go = useCallback(
    (patch: Partial<{ view: WorkspaceView; product: string | null; create: boolean; filter: AdFilter | null; ad: string | null }>, how: "push" | "replace" = "push") => {
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === false || (key === "view" && value === "products")) next.delete(key);
        else next.set(key, value === true ? "1" : String(value));
      }
      const query = next.toString();
      const url = query ? `?${query}` : window.location.pathname;
      if (url === (window.location.search || window.location.pathname)) return;
      if (how === "push") window.history.pushState(null, "", url);
      else window.history.replaceState(null, "", url);
    },
    [],
  );

  return { ...state, go };
}
