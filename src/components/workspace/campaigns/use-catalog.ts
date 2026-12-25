"use client";

import { useEffect, useState } from "react";
import { loadCatalog } from "@/app/brands/[brandId]/catalog-actions";
import type { CatalogData } from "@/lib/products/catalog-types";
import type { CatalogCheck } from "@/lib/store/sync";

// One load and one freshness check per brand for the page's life: the
// Products tab and the pick-a-product sheet share them, so switching tabs
// doesn't refetch.
const loads = new Map<string, Promise<CatalogData | null>>();
const checks = new Map<string, Promise<boolean>>();

function load(brandId: string, fresh = false) {
  if (fresh || !loads.has(brandId)) {
    const loading = loadCatalog(brandId).catch(() => null);
    loads.set(brandId, loading);
    // A failure isn't kept, so opening the picker again tries again.
    void loading.then((d) => !d && loads.get(brandId) === loading && loads.delete(brandId));
  }
  return loads.get(brandId)!;
}

/** Re-reads a catalog over 24 h old (R7 D6); true when it changed, after the new list is loaded. */
function check(brandId: string) {
  if (!checks.has(brandId)) {
    checks.set(
      brandId,
      // A route, not an action, so the tab's other actions don't wait for it.
      fetch(`/api/brands/${brandId}/catalog/sync`, { method: "POST" })
        .then(async (res) => {
          if (!res.ok || ((await res.json()) as CatalogCheck).status !== "synced") return false;
          await load(brandId, true);
          return true;
        })
        .catch(() => false),
    );
  }
  return checks.get(brandId)!;
}

/**
 * The brand's catalog (spec §1.4a). The first time per page, a stale
 * catalog is re-read from Shopify in the background and the list reloads
 * when that finishes. `checking` is true meanwhile.
 */
export function useCatalog(brandId: string) {
  const [data, setData] = useState<CatalogData | null | undefined>(undefined);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void load(brandId).then((d) => !cancelled && setData(d));
    void check(brandId).then(async (changed) => {
      if (cancelled) return;
      if (changed) setData(await load(brandId));
      setChecking(false);
    });
    return () => {
      cancelled = true;
    };
  }, [brandId]);

  return { data, checking };
}
