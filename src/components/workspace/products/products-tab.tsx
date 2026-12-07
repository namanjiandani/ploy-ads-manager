"use client";

// Products tab (spec §1.4a). A plain list for the workspace shell (R10-7);
// R10-8 (#162) builds the real tab: search, chips, suggestions, multi-select.
import { useEffect, useState } from "react";
import { loadProductList, type ProductLite } from "@/app/brands/[brandId]/workspace-actions";
import { useBrandLive } from "../use-brand-live";

export function ProductsTab({ brandId, onOpen }: { brandId: string; onOpen: (productId: string) => void }) {
  const [list, setList] = useState<{ products: ProductLite[]; total: number } | null>(null);
  const { ads } = useBrandLive();
  useEffect(() => {
    let cancelled = false;
    void loadProductList(brandId).then((r) => !cancelled && setList(r));
    return () => {
      cancelled = true;
    };
  }, [brandId]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <p className="text-sm text-muted-foreground">{list ? `${list.total} products` : "Loading…"}</p>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {(list?.products ?? []).map((p) => {
          const n = ads?.filter((a) => a.product_id === p.id).length ?? 0;
          return (
            <li key={p.id}>
              <button type="button" onClick={() => onOpen(p.id)} className="w-full space-y-2 rounded-xl border bg-card p-3 text-left hover:border-foreground/20">
                {p.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote store image
                  <img src={p.image} alt="" className="aspect-square w-full rounded-lg bg-muted object-cover" />
                ) : (
                  <div className="aspect-square w-full rounded-lg bg-muted" />
                )}
                <p className="truncate text-sm font-medium">{p.title}</p>
                <p className="text-xs text-muted-foreground">{n ? `${n} ads` : "No ads yet"}</p>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
