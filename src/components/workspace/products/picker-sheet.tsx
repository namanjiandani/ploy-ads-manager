"use client";

import { CheckIcon, RotateCcwIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { LIMITS } from "@/lib/limits";
import { priceText } from "@/lib/price";
import type { SetupProduct } from "@/lib/setup/types";
import { cn } from "@/lib/utils";

const PAGE = 60;
const ALL_TYPES = "__all";

type Chip = "recommended" | "sale" | "new" | "bestseller";
const CHIPS: { id: Chip; label: string }[] = [
  { id: "recommended", label: "Recommended" },
  { id: "sale", label: "On sale" },
  { id: "new", label: "New" },
  { id: "bestseller", label: "Bestsellers" },
];

/**
 * Browse all (spec §1.4b, R9 D2): the whole catalog as a grid of cards, one
 * per product, to pick several at once. Used by the setup screens and by
 * Add products on a campaign (#125).
 */
export function PickerSheet({
  open,
  onOpenChange,
  title = "Add products",
  products,
  recommendedIds,
  inCampaignIds,
  removedIds = [],
  room,
  ideasPerProduct,
  currency,
  onAdd,
  onPutBack,
  initialPicked = [],
  initialQuery = "",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  /** Gift cards are already left out by the server. */
  products: SetupProduct[];
  /** Research's ranking: the Recommended chip. */
  recommendedIds: string[];
  /** Already in the campaign: shown, not pickable. */
  inCampaignIds: string[];
  /** Removed from the campaign (R8 D5): offered as Put back instead. */
  removedIds?: string[];
  /** How many more products fit (10 minus what's there). */
  room: number;
  ideasPerProduct: number;
  currency: string | null;
  onAdd: (productIds: string[]) => void;
  onPutBack?: (productId: string) => void;
  /** Selected when it opens: products the user named in chat (R9 D10). */
  initialPicked?: string[];
  initialQuery?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(52rem,90vh)] flex-col gap-0 p-0 sm:max-w-4xl">
        {/* Remounted on every open, so the selection and filters start clean. */}
        {open && (
          <SheetBody
            title={title}
            products={products}
            recommendedIds={recommendedIds}
            inCampaignIds={inCampaignIds}
            removedIds={removedIds}
            room={room}
            ideasPerProduct={ideasPerProduct}
            currency={currency}
            onCancel={() => onOpenChange(false)}
            onAdd={onAdd}
            onPutBack={onPutBack}
            initialPicked={initialPicked.slice(0, room)}
            initialQuery={initialQuery}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SheetBody({
  title,
  products,
  recommendedIds,
  inCampaignIds,
  removedIds,
  room,
  ideasPerProduct,
  currency,
  onCancel,
  onAdd,
  onPutBack,
  initialPicked,
  initialQuery,
}: {
  title: string;
  products: SetupProduct[];
  recommendedIds: string[];
  inCampaignIds: string[];
  removedIds: string[];
  room: number;
  ideasPerProduct: number;
  currency: string | null;
  onCancel: () => void;
  onAdd: (productIds: string[]) => void;
  onPutBack?: (productId: string) => void;
  initialPicked: string[];
  initialQuery: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [chip, setChip] = useState<Chip | null>(null);
  const [type, setType] = useState(ALL_TYPES);
  const [shown, setShown] = useState(PAGE);
  const [picked, setPicked] = useState<string[]>(initialPicked);

  const recommended = useMemo(() => new Set(recommendedIds), [recommendedIds]);
  const test = useMemo<Record<Chip, (p: SetupProduct) => boolean>>(
    () => ({
      recommended: (p) => recommended.has(p.id),
      sale: (p) => p.compareAtPrice !== null,
      new: (p) => p.isNew,
      bestseller: (p) => p.bestseller,
    }),
    [recommended],
  );
  // A chip that would match everything or nothing is noise: a 6-product
  // store shows only the grid (spec §1.4b).
  const chips = CHIPS.map((c) => ({ ...c, count: products.filter(test[c.id]).length })).filter(
    (c) => c.count > 0 && c.count < products.length,
  );
  const types = useMemo(
    () => [...new Set(products.map((p) => p.productType?.trim()).filter((t): t is string => !!t))].sort(),
    [products],
  );

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = products.filter((p) => {
    if (chip && !test[chip](p)) return false;
    if (type !== ALL_TYPES && p.productType?.trim() !== type) return false;
    if (!words.length) return true;
    const text = `${p.title} ${p.productType ?? ""} ${p.tags.join(" ")}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  // Pickable products first, so sold-out ones don't fill the first rows;
  // under Recommended, in research's order. Otherwise the catalog's order.
  const blockedRank = (p: SetupProduct) => (!p.available || !p.image || inCampaignIds.includes(p.id) || removedIds.includes(p.id) ? 1 : 0);
  matches.sort(
    (a, b) =>
      blockedRank(a) - blockedRank(b) ||
      (chip === "recommended" ? recommendedIds.indexOf(a.id) - recommendedIds.indexOf(b.id) : 0),
  );

  const full = picked.length >= room;
  const toggle = (id: string) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < room ? [...prev, id] : prev));
  const resetPaging = () => setShown(PAGE);

  return (
    <>
      <DialogHeader className="space-y-3 border-b p-4 pr-12">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="sr-only">Pick products from the store&apos;s catalog</DialogDescription>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.currentTarget.value);
              resetPaging();
            }}
            placeholder={`Search ${products.length} products…`}
            aria-label="Search products"
            className="flex-1"
          />
          {types.length > 1 && (
            <Select
              value={type}
              onValueChange={(v) => {
                setType(v);
                resetPaging();
              }}
            >
              <SelectTrigger className="sm:w-48" aria-label="Product type">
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
        </div>
        {chips.length > 0 && (
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={chip ?? ""}
            onValueChange={(v) => {
              setChip((v || null) as Chip | null);
              resetPaging();
            }}
            aria-label="Filters"
            className="flex-wrap"
          >
            {chips.map((c) => (
              <ToggleGroupItem key={c.id} value={c.id} className="rounded-full! px-3">
                {c.label} <span className="text-muted-foreground tabular-nums">{c.count}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </DialogHeader>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {matches.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">No product matches.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {matches.slice(0, shown).map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                currency={currency}
                selected={picked.includes(p.id)}
                inCampaign={inCampaignIds.includes(p.id)}
                removed={removedIds.includes(p.id)}
                full={full}
                onToggle={() => toggle(p.id)}
                onPutBack={onPutBack && (() => onPutBack(p.id))}
              />
            ))}
          </ul>
        )}
        {matches.length > shown && (
          <div className="flex items-center justify-center gap-3 pt-4 text-sm text-muted-foreground">
            <span>
              {shown} of {matches.length} shown
            </span>
            <Button type="button" size="sm" variant="outline" onClick={() => setShown((n) => n + PAGE)}>
              Show {Math.min(PAGE, matches.length - shown)} more
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t p-4 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground tabular-nums">
          {picked.length} selected · {picked.length * ideasPerProduct} ad ideas
          {full && ` · up to ${LIMITS.productsPerCampaign.max} products`}
        </p>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" disabled={!picked.length} onClick={() => onAdd(picked)}>
          {picked.length ? `Add ${picked.length} product${picked.length === 1 ? "" : "s"}` : "Add products"}
        </Button>
      </div>
    </>
  );
}

function ProductCard({
  product: p,
  currency,
  selected,
  inCampaign,
  removed,
  full,
  onToggle,
  onPutBack,
}: {
  product: SetupProduct;
  currency: string | null;
  selected: boolean;
  inCampaign: boolean;
  removed: boolean;
  full: boolean;
  onToggle: () => void;
  onPutBack?: () => void;
}) {
  // Why it can't be picked (R9 D3), else null.
  const blocked = removed
    ? "Removed from this campaign"
    : inCampaign
      ? "In this campaign"
      : !p.available
        ? "Sold out"
        : !p.image
          ? "No photo"
          : full && !selected
            ? `Up to ${LIMITS.productsPerCampaign.max} products`
            : null;
  // One badge, most useful first.
  const badge = p.usedIn
    ? `In ${p.usedIn}`
    : p.bestseller
      ? "Bestseller"
      : p.isNew
        ? "New"
        : p.compareAtPrice !== null
          ? "On sale"
          : null;

  return (
    <li className="relative">
      <button
        type="button"
        onClick={onToggle}
        disabled={blocked !== null}
        aria-pressed={selected}
        className={cn(
          "flex w-full flex-col gap-1.5 rounded-xl border bg-card p-2 text-left shadow-card transition-colors",
          "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          selected ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/40",
          blocked && "cursor-not-allowed opacity-60",
        )}
      >
        <span className="relative block aspect-square overflow-hidden rounded-lg bg-muted">
          {p.image && (
            // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN
            <img src={p.image} alt="" className="size-full object-cover" loading="lazy" />
          )}
          {selected && (
            <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-foreground text-background">
              <CheckIcon className="size-4" aria-hidden />
            </span>
          )}
        </span>
        <span className="line-clamp-2 text-sm font-medium">{p.title}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {priceText(p.price, p.compareAtPrice, currency) ?? "No price"}
        </span>
        {blocked ? (
          <span className="text-xs text-muted-foreground">{blocked}</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {badge && (
              <Badge variant="quiet" className="max-w-full truncate">
                {badge}
              </Badge>
            )}
            {p.smallPhoto && (
              <span className="text-xs text-status-check-foreground">Small photo: the ad may look soft</span>
            )}
          </span>
        )}
      </button>
      {removed && onPutBack && (
        <Button type="button" size="sm" variant="secondary" className="absolute right-3 bottom-3" onClick={onPutBack}>
          <RotateCcwIcon /> Put back
        </Button>
      )}
    </li>
  );
}
