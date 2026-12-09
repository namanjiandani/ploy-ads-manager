"use client";

import { ArrowRightIcon, CheckIcon, ChevronDownIcon, EyeIcon, SearchIcon, SparklesIcon, XIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney } from "@/lib/price";
import {
  onSale,
  orderProducts,
  productActivity,
  productBadge,
  unusableReason,
  type CatalogProduct,
  type ProductActivity,
} from "@/lib/products/catalog-types";
import { isBestseller, isNewProduct } from "@/lib/products/labels";
import { relativeTime } from "@/lib/relative-time";
import { cn } from "@/lib/utils";
import { useBrandLive } from "../use-brand-live";
import { useCatalog } from "./use-catalog";

const PAGE = 60;
const ALL_TYPES = "__all";

type Chip = "all" | "needs_review" | "has_ads" | "sale" | "new" | "bestseller";
type Sort = "activity" | "review" | "price_asc" | "price_desc" | "title";

const SORTS: { id: Sort; label: string }[] = [
  { id: "activity", label: "Recent activity" },
  { id: "review", label: "Needs review first" },
  { id: "price_asc", label: "Price: low to high" },
  { id: "price_desc", label: "Price: high to low" },
  { id: "title", label: "A–Z" },
];

/**
 * Products tab (spec §1.4a, R10 D9, #235): every product of the brand, with
 * its status from the live runs and ads. Search, chips, Type and Sort work in
 * the browser; products with ads come first; 60 at a time. Each card's
 * Create ad opens that product's composer: one product per Create ad.
 *
 * Stays mounted (hidden) while a product page is open, so ← Products keeps
 * the search, filters and sort.
 */
export function ProductsTab({
  brandId,
  onOpen,
  onCreate,
}: {
  brandId: string;
  /** The product page; `to_review` opens it on its To review filter. */
  onOpen: (productId: string, filter?: "to_review") => void;
  /** The product's composer in the run view, back link "← Products". */
  onCreate: (productId: string) => void;
}) {
  const { data, checking } = useCatalog(brandId);
  const live = useBrandLive();
  const [now] = useState(() => Date.now());
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<Chip>("all");
  const [type, setType] = useState(ALL_TYPES);
  const [sort, setSort] = useState<Sort>("activity");
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const activity = useMemo(() => productActivity(live.ads ?? [], live.runs ?? []), [live.ads, live.runs]);
  const products = useMemo(() => data?.products ?? [], [data]);
  const ordered = useMemo(() => orderProducts(products, activity), [products, activity]);
  const suggestedIds = useMemo(() => new Set(data?.suggested.map((s) => s.productId)), [data]);

  // Sold out and no-photo products are hidden unless asked for (#235). One
  // that already has ads or a run stays: its work is still reachable.
  const hidden = (p: CatalogProduct) => !!unusableReason(p) && !activity.has(p.id);
  const hiddenCount = products.filter(hidden).length;
  const pool = showUnavailable ? products : products.filter((p) => !hidden(p));

  const tests: Record<Exclude<Chip, "all">, (p: CatalogProduct) => boolean> = useMemo(
    () => ({
      needs_review: (p) => (activity.get(p.id)?.toReview ?? 0) > 0,
      has_ads: (p) => !!activity.get(p.id)?.hasAds,
      sale: onSale,
      new: (p) => isNewProduct({ tags: p.tags, published_at: p.publishedAt }, now),
      bestseller: isBestseller,
    }),
    [activity, now],
  );
  const types = useMemo(() => [...new Set(products.map((p) => p.productType).filter((t): t is string => !!t))].sort(), [products]);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (p: CatalogProduct) => {
    if (!showUnavailable && hidden(p)) return false;
    if (type !== ALL_TYPES && p.productType !== type) return false;
    if (!words.length) return true;
    const hay = `${p.title} ${p.productType ?? ""} ${p.tags.join(" ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  };
  const filtered = sorted(sort, ordered, activity).filter((p) => matches(p) && (chip === "all" || tests[chip](p)));
  const visible = filtered.slice(0, shown);

  const chips: { id: Chip; label: string; count: number; counted?: boolean }[] = [
    { id: "needs_review", label: "Needs review", count: pool.filter(tests.needs_review).length, counted: true },
    { id: "has_ads", label: "Has ads", count: pool.filter(tests.has_ads).length, counted: true },
    { id: "sale", label: "On sale", count: pool.filter(tests.sale).length },
    { id: "new", label: "New", count: pool.filter(tests.new).length },
    { id: "bestseller", label: "Bestsellers", count: pool.filter(tests.bestseller).length },
  ];
  // R9 D2: a chip that would match everything or nothing hides (unless it's the one picked).
  const shownChips = chips.filter((c) => c.id === chip || (c.count > 0 && c.count < pool.length));
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  if (data === undefined) return <TabSkeleton />;
  if (data === null) {
    return <p className="mx-auto max-w-6xl p-6 text-sm text-destructive">We couldn&apos;t load the products. Reload to try again.</p>;
  }

  const suggested = data.suggested.flatMap((s) => {
    const p = byId.get(s.productId);
    return p ? [{ product: p, reason: s.reason }] : [];
  });
  const reset = () => setShown(PAGE);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {products.length} product{products.length === 1 ? "" : "s"} ·{" "}
            {checking ? "Checking the catalog…" : data.syncedAt ? `Checked ${relativeTime(data.syncedAt, now)}` : "Not checked yet"}
          </p>
        </div>
        <label className="ml-auto flex w-full items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm focus-within:ring-2 focus-within:ring-ring sm:w-72">
          <SearchIcon className="size-4 text-muted-foreground" aria-hidden />
          <input
            aria-label="Search products"
            placeholder="Search products"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              reset();
            }}
            className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="text-muted-foreground hover:text-foreground">
              <XIcon className="size-4" />
            </button>
          )}
        </label>
      </div>

      {suggested.length > 0 && <Suggested items={suggested} currency={data.currency} hasAds={activity.size > 0} onCreate={onCreate} />}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter products">
          <ChipButton active={chip === "all"} onClick={() => setChip("all")}>
            All
          </ChipButton>
          {shownChips.map((c) => (
            <ChipButton
              key={c.id}
              active={chip === c.id}
              onClick={() => {
                setChip(chip === c.id ? "all" : c.id);
                reset();
              }}
            >
              {c.label}
              {c.counted ? ` · ${c.count}` : ""}
            </ChipButton>
          ))}
          {types.length > 1 && (
            <Select
              value={type}
              onValueChange={(v) => {
                setType(v);
                reset();
              }}
            >
              <SelectTrigger size="sm" className="h-8 rounded-full bg-card" aria-label="Product type">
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
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {hiddenCount > 0 && (
            <label className="flex cursor-pointer items-center gap-1.5 text-muted-foreground hover:text-foreground">
              <input
                type="checkbox"
                checked={showUnavailable}
                onChange={(e) => {
                  setShowUnavailable(e.target.checked);
                  reset();
                }}
                className="size-4 accent-foreground"
              />
              Show unavailable ({hiddenCount})
            </label>
          )}
          <Select
            value={sort}
            onValueChange={(v) => {
              setSort(v as Sort);
              reset();
            }}
          >
            <SelectTrigger size="sm" className="h-8 rounded-full bg-card" aria-label="Sort products">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {SORTS.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No products match. Try another search or filter.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((p) => (
            <li key={p.id}>
              <ProductCard
                product={p}
                activity={activity.get(p.id)}
                badge={productBadge(p, now)}
                suggested={suggestedIds.has(p.id)}
                currency={data.currency}
                onOpen={(filter) => onOpen(p.id, filter)}
                onCreate={() => onCreate(p.id)}
              />
            </li>
          ))}
        </ul>
      )}
      {filtered.length > shown && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
            Show more ({filtered.length - shown} left)
          </Button>
        </div>
      )}
    </div>
  );
}

/** The Sort menu (#235). "Recent activity" is spec §1.4a's order; the others keep it as the tie-break. */
function sorted(sort: Sort, ordered: CatalogProduct[], activity: Map<string, ProductActivity>): CatalogProduct[] {
  const list = [...ordered];
  const price = (p: CatalogProduct, missing: number) => p.price ?? missing;
  switch (sort) {
    case "activity":
      return list;
    case "review":
      return list.sort((a, b) => (activity.get(b.id)?.toReview ?? 0) - (activity.get(a.id)?.toReview ?? 0));
    case "price_asc":
      return list.sort((a, b) => price(a, Infinity) - price(b, Infinity));
    case "price_desc":
      return list.sort((a, b) => price(b, -Infinity) - price(a, -Infinity));
    case "title":
      return list.sort((a, b) => a.title.localeCompare(b.title));
  }
}

function ChipButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-8 rounded-full border px-3 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        active ? "border-foreground bg-foreground text-background" : "bg-card hover:border-foreground/30",
      )}
    >
      {children}
    </button>
  );
}

function Price({ product, currency, suffix }: { product: CatalogProduct; currency: string | null; suffix?: string | null }) {
  const now = formatMoney(product.price, currency);
  const was = onSale(product) ? formatMoney(product.compareAtPrice, currency) : null;
  if (!now && !suffix) return null;
  return (
    <p className="text-sm">
      {now}
      {was && <s className="ml-1.5 text-muted-foreground">{was}</s>}
      {suffix && <span className="text-muted-foreground">{now ? " · " : ""}{suffix}</span>}
    </p>
  );
}

/**
 * The packshot on a grey well (#235). Most store photos have a white
 * background, which disappeared into the white card; `object-contain` with
 * multiply blending puts the product itself on the grey.
 */
function Packshot({ product, className, imageClassName }: { product: CatalogProduct; className?: string; imageClassName?: string }) {
  return (
    <div className={cn("flex items-center justify-center overflow-hidden bg-muted", className)}>
      {product.image && (
        // eslint-disable-next-line @next/next/no-img-element -- remote store image
        <img src={product.image} alt="" loading="lazy" className={cn("size-full object-contain mix-blend-multiply dark:mix-blend-normal", imageClassName)} />
      )}
    </div>
  );
}

const pill = "flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium";

function ProductCard({
  product: p,
  activity,
  badge,
  suggested,
  currency,
  onOpen,
  onCreate,
}: {
  product: CatalogProduct;
  activity: ProductActivity | undefined;
  badge: string | null;
  suggested: boolean;
  currency: string | null;
  onOpen: (filter?: "to_review") => void;
  onCreate: () => void;
}) {
  const unusable = unusableReason(p);
  const status = unusable ? `${unusable} · can't make ads` : activity ? null : "No ads yet";
  return (
    <div
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-foreground/20",
        unusable && !activity && "opacity-60",
      )}
      data-product={p.id}
    >
      <button
        type="button"
        onClick={() => onOpen()}
        className="flex flex-1 flex-col text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <Packshot
          product={p}
          className="aspect-square w-full"
          imageClassName="p-3 transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        <span className="flex flex-col gap-0.5 px-3 py-2.5">
          <span className="line-clamp-2 text-sm font-medium">{p.title}</span>
          <Price product={p} currency={currency} suffix={status} />
        </span>
      </button>

      {/* Siblings of the open button (a button can't hold buttons), placed over the packshot. */}
      {suggested && (
        <span className={cn(pill, "pointer-events-none absolute top-2 left-2 bg-foreground py-1 text-background sm:py-0.5")} title="Suggested to start">
          <SparklesIcon className="size-3" aria-hidden />
          {/* Icon only on phones, where it would run into the badge on the right. */}
          <span className="sr-only sm:not-sr-only">Suggested</span>
        </span>
      )}
      {badge && <span className={cn(pill, "pointer-events-none absolute top-2 right-2 bg-card font-normal shadow-sm")}>{badge}</span>}
      {activity && <StatusPills activity={activity} onReview={() => onOpen("to_review")} />}

      {!unusable && (
        <button
          type="button"
          onClick={onCreate}
          className="group/cta flex items-center justify-between border-t px-3 py-2 text-sm font-medium transition-colors duration-150 hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
        >
          Create ad
          <ArrowRightIcon
            className="size-4 transition-transform duration-150 group-hover/cta:translate-x-[3px] group-focus-visible/cta:translate-x-[3px] motion-reduce:transition-none motion-reduce:group-hover/cta:translate-x-0"
            aria-hidden
          />
        </button>
      )}
    </div>
  );
}

/**
 * A product's ads at a glance (#235), bottom left of the packshot: approved
 * (green), to review (yellow, opens the product on To review) and what's in
 * progress. The square packshot keeps the bottom-left corner at the same
 * height on every card.
 */
function StatusPills({ activity: a, onReview }: { activity: ProductActivity; onReview: () => void }) {
  if (!a.approved && !a.toReview && !a.busy) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-square flex-col justify-end p-2">
      <div className="flex flex-wrap gap-1">
        {a.approved > 0 && (
          <span className={cn(pill, "bg-status-ok text-status-ok-foreground")} title={`${a.approved} approved`}>
            <CheckIcon className="size-3" aria-hidden />
            {a.approved}
            <span className="sr-only"> approved</span>
          </span>
        )}
        {a.toReview > 0 && (
          <button
            type="button"
            onClick={onReview}
            title={`${a.toReview} to review`}
            className={cn(pill, "pointer-events-auto bg-status-check text-status-check-foreground hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none")}
          >
            <EyeIcon className="size-3" aria-hidden />
            {a.toReview}
            <span className="sr-only"> to review</span>
          </button>
        )}
        {a.busy && (
          <span className={cn(pill, "bg-card/90 text-muted-foreground shadow-sm")}>
            <Spinner className="size-3" />
            {a.busy}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Suggested to start (spec §1.4a, R10 D9): open while the brand has no ads,
 * folded to one line after that (#235). The user's own open or fold wins.
 */
function Suggested({
  items,
  currency,
  hasAds,
  onCreate,
}: {
  items: { product: CatalogProduct; reason: string }[];
  currency: string | null;
  hasAds: boolean;
  onCreate: (productId: string) => void;
}) {
  const [picked, setPicked] = useState<boolean | null>(null);
  const open = picked ?? !hasAds;
  return (
    <Collapsible open={open} onOpenChange={setPicked} className="rounded-xl border bg-card p-4">
      <CollapsibleTrigger className="flex w-full items-center gap-2 text-left">
        <span className="text-sm font-semibold">Suggested to start</span>
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
          {open ? "picked during research" : items.map((i) => i.product.title).join(" · ")}
        </span>
        <ChevronDownIcon className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-3 grid gap-3 md:grid-cols-3">
          {items.map(({ product: p, reason }) => {
            const unusable = unusableReason(p);
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-lg border p-2.5">
                <Packshot product={p} className="size-14 shrink-0 rounded-md" imageClassName="p-1" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.title}</p>
                  <Price product={p} currency={currency} />
                  <p className="line-clamp-2 text-xs text-muted-foreground">{unusable ?? reason}</p>
                </div>
                <Button size="sm" disabled={!!unusable} onClick={() => onCreate(p.id)}>
                  Create ad
                </Button>
              </li>
            );
          })}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Same shape as a card: square well, two lines, the Create ad footer. */
function TabSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6" aria-busy>
      <div className="h-8 w-40 animate-pulse rounded-lg bg-muted" />
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="overflow-hidden rounded-xl border bg-card">
            <div className="aspect-square animate-pulse bg-muted" />
            <div className="space-y-1.5 px-3 py-2.5">
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
            </div>
            <div className="h-9 border-t" />
          </li>
        ))}
      </ul>
    </div>
  );
}
