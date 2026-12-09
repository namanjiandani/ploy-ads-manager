"use client";

import { SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMoney } from "@/lib/price";
import { activityLine, orderProducts, productActivity, unusableReason, type CatalogProduct } from "@/lib/products/catalog-types";
import { cn } from "@/lib/utils";
import { useBrandLive } from "../use-brand-live";
import { useCatalog } from "./use-catalog";

const SHOWN = 60;

/**
 * Pick a product (spec §1.4b): opened by Create ad on the Ads tab. Search,
 * research's 3 suggestions, then products with ads, then the rest. Picking
 * one goes to its product page with the composer open.
 */
export function PickProductSheet({
  brandId,
  open,
  onOpenChange,
  onPick,
}: {
  brandId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (productId: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(44rem,85vh)] flex-col gap-0 p-0 sm:max-w-xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Pick a product</DialogTitle>
          <DialogDescription>The ad is made for one product. You set it up on the next screen.</DialogDescription>
        </DialogHeader>
        {open && <SheetBody brandId={brandId} onPick={onPick} />}
      </DialogContent>
    </Dialog>
  );
}

function SheetBody({ brandId, onPick }: { brandId: string; onPick: (productId: string) => void }) {
  const { data } = useCatalog(brandId);
  const live = useBrandLive();
  const [query, setQuery] = useState("");
  const activity = useMemo(() => productActivity(live.ads ?? [], live.runs ?? []), [live.ads, live.runs]);

  const sections = useMemo(() => {
    if (!data) return [];
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const match = (p: CatalogProduct) =>
      words.every((w) => `${p.title} ${p.productType ?? ""} ${p.tags.join(" ")}`.toLowerCase().includes(w));
    const byId = new Map(data.products.map((p) => [p.id, p]));
    const suggested = data.suggested.flatMap((s) => {
      const p = byId.get(s.productId);
      return p && match(p) ? [{ product: p, note: s.reason }] : [];
    });
    const taken = new Set(suggested.map((s) => s.product.id));
    const ordered = orderProducts(data.products.filter((p) => !taken.has(p.id) && match(p)), activity);
    const withAds = ordered.filter((p) => activity.has(p.id)).map((p) => ({ product: p, note: activityLine(activity.get(p.id)!) }));
    const rest = ordered.filter((p) => !activity.has(p.id)).slice(0, SHOWN).map((p) => ({ product: p, note: null }));
    return [
      { title: "Suggested to start", items: suggested },
      { title: "With ads", items: withAds },
      { title: withAds.length || suggested.length ? "Other products" : "Products", items: rest },
    ].filter((s) => s.items.length > 0);
  }, [data, query, activity]);

  return (
    <>
      <label className="mx-4 mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
        <SearchIcon className="size-4 text-muted-foreground" aria-hidden />
        <input
          autoFocus
          aria-label="Search products"
          placeholder="Search products"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </label>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {data === undefined && <p className="text-sm text-muted-foreground">Loading products…</p>}
        {data === null && <p className="text-sm text-destructive">We couldn&apos;t load the products.</p>}
        {data && sections.length === 0 && <p className="text-sm text-muted-foreground">No products match.</p>}
        {sections.map((s) => (
          <section key={s.title} className="space-y-1">
            <h3 className="text-xs font-medium text-muted-foreground">{s.title}</h3>
            <ul>
              {s.items.map(({ product: p, note }) => {
                const unusable = unusableReason(p);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={!!unusable}
                      onClick={() => onPick(p.id)}
                      className={cn("flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60")}
                    >
                      {p.image ? (
                        // eslint-disable-next-line @next/next/no-img-element -- remote store image
                        <img src={p.image} alt="" loading="lazy" className="size-11 shrink-0 rounded-md bg-muted object-cover" />
                      ) : (
                        <div className="size-11 shrink-0 rounded-md bg-muted" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[formatMoney(p.price, data?.currency ?? null), unusable ?? note].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
