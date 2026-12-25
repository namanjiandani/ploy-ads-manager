"use client";

import { CheckIcon, PackageIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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

/**
 * The products a campaign is about (spec §1.4a): a chip each, and a button
 * that opens the catalog under it. One click picks and closes.
 */
export function ProductChips({ brandId, picked, onChange }: { brandId: string; picked: string[]; onChange: (ids: string[]) => void }) {
  const { data } = useCatalog(brandId);
  const [open, setOpen] = useState(false);
  const full = picked.length >= LIMITS.campaignProductsMax;
  return (
    <>
      {picked.map((id) => {
        const p = data?.products.find((x) => x.id === id);
        return (
          <span key={id} className="inline-flex h-9 max-w-60 items-center gap-2 rounded-full bg-muted pl-1 text-[13px] font-medium">
            <span className="size-7 shrink-0 overflow-hidden rounded-full bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail */}
              {p?.image && <img src={p.image} alt="" className="size-full object-contain" />}
            </span>
            <span className="truncate">{p?.title ?? "Product"}</span>
            <button type="button" aria-label={`Remove ${p?.title ?? "product"}`} onClick={() => onChange(picked.filter((x) => x !== id))} className="mr-1 rounded-full p-1.5 text-muted-foreground hover:bg-card hover:text-foreground">
              <XIcon className="size-3.5" aria-hidden />
            </button>
          </span>
        );
      })}
      {!full && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            {picked.length ? (
              <Button type="button" size="icon-lg" variant="secondary" className="rounded-full" aria-label="Add another product" title="Add another product">
                <PlusIcon aria-hidden />
              </Button>
            ) : (
              <Button type="button" size="pill" variant="secondary">
                <PackageIcon aria-hidden /> Product
              </Button>
            )}
          </PopoverTrigger>
          <PopoverContent className="flex h-[min(480px,var(--radix-popover-content-available-height))] w-[min(620px,calc(100vw-24px))] flex-col gap-3 p-4" aria-label="Pick a product">
            <ProductGrid
              brandId={brandId}
              picked={picked}
              onPick={(id) => {
                onChange([...picked, id]);
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}

/** The catalog with its search and filters: in the picker's panel, or as a page's own list (`page`). */
export function ProductGrid({ brandId, picked, onPick, page = false }: { brandId: string; picked: string[]; onPick: (id: string) => void; page?: boolean }) {
  const { data } = useCatalog(brandId);
  const live = useBrandLive();
  const [now] = useState(() => Date.now());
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

  if (data === undefined) return <div className={cn("flex-1 animate-pulse rounded-xl bg-muted", page && "h-96")} aria-busy />;
  if (data === null) return <p className="flex-1 text-sm text-destructive">We couldn&apos;t load the products. {page ? "Reload the page to try again." : "Close this and open it again."}</p>;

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

      <div className={page ? "mt-4" : "-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1"}>
        {matches.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">No products match.</p>}
        <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-4", page && "sm:gap-4")}>
          {matches.slice(0, shown).map((p) => {
            const on = picked.includes(p.id);
            const why = unusableReason(p);
            const was = onSale(p) ? formatMoney(p.compareAtPrice, data.currency) : null;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={!!why || on}
                  onClick={() => onPick(p.id)}
                  className={cn("relative block w-full rounded-xl border p-2 text-left text-sm transition-shadow hover:border-foreground/30 disabled:opacity-45", page && "bg-card p-3 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", on && "border-foreground ring-1 ring-foreground")}
                >
                  <span className="mb-2 block aspect-square overflow-hidden rounded-lg bg-muted dark:bg-white">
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
    </>
  );
}
