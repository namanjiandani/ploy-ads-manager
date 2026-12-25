"use client";

import { CheckIcon, SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LIMITS } from "@/lib/limits";
import { formatMoney } from "@/lib/price";
import { onSale, unusableReason, type CatalogProduct } from "@/lib/products/catalog-types";
import { isBestseller, isNewProduct } from "@/lib/products/labels";
import { cn } from "@/lib/utils";
import { useBrandLive } from "../use-brand-live";
import { useCatalog } from "./use-catalog";

const PAGE = 60;
const ALL_TYPES = "__all";
type Chip = "sale" | "new" | "bestseller";

/** Product picker (spec §1.4a): one or more products, up to one per ad. */
export function ProductPicker({ brandId, open, picked, onClose, onPick }: { brandId: string; open: boolean; picked: string[]; onClose: () => void; onPick: (ids: string[]) => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[min(88dvh,760px)] flex-col gap-4 rounded-2xl p-5 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-lg">Pick products</DialogTitle>
          <DialogDescription>Up to {LIMITS.campaignProductsMax}. The campaign&apos;s ads are shared between them.</DialogDescription>
        </DialogHeader>
        {open && <Body brandId={brandId} picked={picked} onPick={onPick} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ brandId, picked, onPick }: { brandId: string; picked: string[]; onPick: (ids: string[]) => void }) {
  const { data } = useCatalog(brandId);
  const live = useBrandLive();
  const [now] = useState(() => Date.now());
  const [chosen, setChosen] = useState(picked);
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<Chip | null>(null);
  const [type, setType] = useState(ALL_TYPES);
  const [unavailable, setUnavailable] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const ordered = useMemo(() => {
    if (!data) return [];
    const picks = data.suggested.map((s) => s.productId);
    const withAds = new Set(live.data?.ads.map((a) => a.product_id));
    const rank = (p: CatalogProduct) => (picks.includes(p.id) ? picks.indexOf(p.id) : withAds.has(p.id) ? 10 : 20);
    return [...data.products].sort((a, b) => rank(a) - rank(b));
  }, [data, live.data?.ads]);

  if (data === undefined) return <div className="flex-1 animate-pulse rounded-xl bg-muted" aria-busy />;
  if (data === null) return <p className="flex-1 text-sm text-destructive">We couldn&apos;t load the products. Close this and try again.</p>;

  const pool = unavailable ? ordered : ordered.filter((p) => !unusableReason(p));
  const hidden = data.products.filter((p) => unusableReason(p)).length;
  const tests: Record<Chip, (p: CatalogProduct) => boolean> = {
    sale: onSale,
    new: (p) => isNewProduct({ tags: p.tags, published_at: p.publishedAt }, now),
    bestseller: isBestseller,
  };
  // A chip that would match everything or nothing hides (R9 D2).
  const chips = ([["sale", "On sale"], ["new", "New"], ["bestseller", "Bestsellers"]] as const).filter(([id]) => {
    const n = pool.filter(tests[id]).length;
    return id === chip || (n > 0 && n < pool.length);
  });
  const types = [...new Set(data.products.flatMap((p) => p.productType || []))].sort();
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = pool.filter((p) => {
    if (chip && !tests[chip](p)) return false;
    if (type !== ALL_TYPES && p.productType !== type) return false;
    const hay = `${p.title} ${p.productType ?? ""} ${p.tags.join(" ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  const full = chosen.length >= LIMITS.campaignProductsMax;
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : full ? c : [...c, id]));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex h-10 w-full items-center gap-2 rounded-full border px-4 focus-within:ring-2 focus-within:ring-ring">
          <SearchIcon className="size-4 text-muted-foreground" aria-hidden />
          <input
            aria-label="Search products"
            placeholder={`Search ${data.products.length} products`}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(PAGE);
            }}
            className="w-full bg-transparent outline-none"
          />
        </label>
        {chips.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={chip === id}
            onClick={() => setChip(chip === id ? null : id)}
            className="h-8 rounded-full border px-3 hover:border-foreground/30 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
          >
            {label}
          </button>
        ))}
        {types.length > 1 && (
          <Select value={type} onValueChange={setType}>
            <SelectTrigger size="sm" className="h-8 max-w-48 rounded-full" aria-label="Product type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_TYPES}>All types</SelectItem>
              {types.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {hidden > 0 && (
          <label className="ml-auto flex items-center gap-1.5 text-muted-foreground">
            <input type="checkbox" className="size-4 accent-foreground" checked={unavailable} onChange={(e) => setUnavailable(e.target.checked)} />
            Show unavailable ({hidden})
          </label>
        )}
      </div>

      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1">
        {matches.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">No products match.</p>}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {matches.slice(0, shown).map((p) => {
            const on = chosen.includes(p.id);
            const why = unusableReason(p);
            const was = onSale(p) ? formatMoney(p.compareAtPrice, data.currency) : null;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  disabled={!!why || (full && !on)}
                  onClick={() => toggle(p.id)}
                  className={cn("relative block w-full rounded-xl border p-2 text-left text-sm transition-shadow hover:border-foreground/30 disabled:opacity-45", on && "border-foreground ring-1 ring-foreground")}
                >
                  <span className="mb-2 block aspect-square overflow-hidden rounded-lg bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail */}
                    {p.image && <img src={p.image} alt="" loading="lazy" className="size-full object-contain mix-blend-multiply" />}
                  </span>
                  <span className="line-clamp-2 font-medium">{p.title}</span>
                  <span className="text-muted-foreground">
                    {why ?? formatMoney(p.price, data.currency)}
                    {!why && was && <s className="ml-1.5">{was}</s>}
                  </span>
                  {on && (
                    <span className="absolute top-3 right-3 rounded-full bg-foreground p-1 text-background">
                      <CheckIcon className="size-3.5" aria-hidden />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {matches.length > shown && (
          <Button variant="outline" className="mx-auto mt-4 flex" onClick={() => setShown((n) => n + PAGE)}>
            Show more
          </Button>
        )}
      </div>
      <div className="flex items-center justify-end gap-3">
        <span className="text-sm text-muted-foreground">{full ? "That's the most one campaign can have" : ""}</span>
        <Button size="pill" onClick={() => onPick(chosen)}>
          {chosen.length ? `Use ${chosen.length} product${chosen.length === 1 ? "" : "s"}` : "Let us choose"}
        </Button>
      </div>
    </>
  );
}
