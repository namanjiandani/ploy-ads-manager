"use client";

import { ChevronDownIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { listBrandArtifacts } from "@/app/brands/[brandId]/artifact-actions";
import { startRunsForProducts } from "@/app/brands/[brandId]/run-actions";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import type { Artifact } from "@/lib/artifacts/schema";
import { sendFirstMessage } from "@/lib/chat/first-message";
import { LIMITS } from "@/lib/limits";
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
const NO_ARTIFACT = "__none";

type Chip = "all" | "has_ads" | "needs_review" | "sale" | "new" | "bestseller";

/**
 * Products tab (spec §1.4a, R10 D4, D9): every product of the brand, with
 * its status from the live runs and ads. Search, chips and the Type menu
 * filter in the browser; products with ads come first; 60 at a time.
 * Selecting cards opens the bar that starts one run per product.
 *
 * Stays mounted (hidden) while a product page is open, so ← Products keeps
 * the search, filters and selection.
 */
export function ProductsTab({
  brandId,
  onOpen,
  onCreate,
  onViewAds,
}: {
  brandId: string;
  onOpen: (productId: string) => void;
  /** The product's composer in the run view, back link "← Products". */
  onCreate: (productId: string) => void;
  /** The multi-select toast's View in Ads. */
  onViewAds: () => void;
}) {
  const { data, checking } = useCatalog(brandId);
  const live = useBrandLive();
  const [now] = useState(() => Date.now());
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState<Chip>("all");
  const [type, setType] = useState(ALL_TYPES);
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelected] = useState<string[]>([]);

  const activity = useMemo(() => productActivity(live.ads ?? [], live.runs ?? []), [live.ads, live.runs]);
  const products = useMemo(() => data?.products ?? [], [data]);
  const ordered = useMemo(() => orderProducts(products, activity), [products, activity]);

  const tests: Record<Exclude<Chip, "all">, (p: CatalogProduct) => boolean> = useMemo(
    () => ({
      has_ads: (p) => !!activity.get(p.id)?.hasAds,
      needs_review: (p) => (activity.get(p.id)?.toReview ?? 0) > 0,
      sale: onSale,
      new: (p) => isNewProduct({ tags: p.tags, published_at: p.publishedAt }, now),
      bestseller: isBestseller,
    }),
    [activity, now],
  );
  const types = useMemo(() => [...new Set(products.map((p) => p.productType).filter((t): t is string => !!t))].sort(), [products]);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (p: CatalogProduct) => {
    if (type !== ALL_TYPES && p.productType !== type) return false;
    if (!words.length) return true;
    const hay = `${p.title} ${p.productType ?? ""} ${p.tags.join(" ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  };
  const filtered = ordered.filter((p) => matches(p) && (chip === "all" || tests[chip](p)));
  const visible = filtered.slice(0, shown);

  const chips: { id: Chip; label: string; count?: number }[] = [
    { id: "has_ads", label: "Has ads", count: products.filter(tests.has_ads).length },
    { id: "needs_review", label: "Needs review", count: products.filter(tests.needs_review).length },
    { id: "sale", label: "On sale", count: products.filter(tests.sale).length },
    { id: "new", label: "New", count: products.filter(tests.new).length },
    { id: "bestseller", label: "Bestsellers", count: products.filter(tests.bestseller).length },
  ];
  // R9 D2: a chip that would match everything or nothing hides (unless it's the one picked).
  const shownChips = chips.filter((c) => c.id === chip || (c.count! > 0 && c.count! < products.length));
  const countChips = new Set<Chip>(["has_ads", "needs_review"]);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= LIMITS.runsAtOnce ? s : [...s, id]));
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  if (data === undefined) return <TabSkeleton />;
  if (data === null) {
    return <p className="mx-auto max-w-6xl p-6 text-sm text-destructive">We couldn&apos;t load the products. Reload to try again.</p>;
  }

  const hasAnyAds = (live.ads ?? []).some((a) => !a.rejected_at);
  const suggested = data.suggested.flatMap((s) => {
    const p = byId.get(s.productId);
    return p ? [{ product: p, reason: s.reason }] : [];
  });

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 pb-28 sm:p-6 sm:pb-28">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {products.length} product{products.length === 1 ? "" : "s"} ·{" "}
            {checking ? "Checking the catalog…" : data.syncedAt ? `Checked ${relativeTime(data.syncedAt, now)}` : "Not checked yet"}
          </p>
        </div>
        <label className="ml-auto flex w-full items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm sm:w-72">
          <SearchIcon className="size-4 text-muted-foreground" aria-hidden />
          <input
            aria-label="Search products"
            placeholder="Search products"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(PAGE);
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

      <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Filter products">
        <ChipButton active={chip === "all"} onClick={() => setChip("all")}>
          All
        </ChipButton>
        {shownChips.map((c) => (
          <ChipButton
            key={c.id}
            active={chip === c.id}
            onClick={() => {
              setChip(chip === c.id ? "all" : c.id);
              setShown(PAGE);
            }}
          >
            {c.label}
            {countChips.has(c.id) ? ` · ${c.count}` : ""}
          </ChipButton>
        ))}
        {types.length > 1 && (
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v);
              setShown(PAGE);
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

      {suggested.length > 0 && (
        <Suggested
          key={hasAnyAds ? "collapsed" : "open"}
          items={suggested}
          defaultOpen={!hasAnyAds}
          currency={data.currency}
          onCreate={onCreate}
        />
      )}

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
                currency={data.currency}
                selected={selected.includes(p.id)}
                selectable={selected.includes(p.id) || selected.length < LIMITS.runsAtOnce}
                onToggle={() => toggle(p.id)}
                onOpen={() => onOpen(p.id)}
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

      {selected.length > 0 && (
        <SelectionBar
          brandId={brandId}
          productIds={selected}
          onClear={() => setSelected([])}
          onCreate={(id) => {
            setSelected([]);
            onCreate(id);
          }}
          onStarted={(n) => {
            setSelected([]);
            void live.reload();
            toast(`${n} draft${n === 1 ? "" : "s"} started`, {
              description: "The agent is writing briefs. Each is listed under In progress.",
              action: { label: "View in Ads", onClick: onViewAds },
            });
          }}
        />
      )}
    </div>
  );
}

function ChipButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-8 rounded-full border px-3 transition-colors",
        active ? "border-foreground bg-foreground text-background" : "bg-card hover:border-foreground/30",
      )}
    >
      {children}
    </button>
  );
}

function Price({ product, currency }: { product: CatalogProduct; currency: string | null }) {
  const now = formatMoney(product.price, currency);
  if (!now) return null;
  const was = onSale(product) ? formatMoney(product.compareAtPrice, currency) : null;
  return (
    <p className="text-sm">
      {now}
      {was && <s className="ml-1.5 text-muted-foreground">{was}</s>}
    </p>
  );
}

function Packshot({ product, className }: { product: CatalogProduct; className?: string }) {
  return product.image ? (
    // eslint-disable-next-line @next/next/no-img-element -- remote store image
    <img src={product.image} alt="" loading="lazy" className={cn("bg-muted object-cover", className)} />
  ) : (
    <div className={cn("bg-muted", className)} />
  );
}

function ProductCard({
  product: p,
  activity,
  badge,
  currency,
  selected,
  selectable,
  onToggle,
  onOpen,
  onCreate,
}: {
  product: CatalogProduct;
  activity: ProductActivity | undefined;
  badge: string | null;
  currency: string | null;
  selected: boolean;
  selectable: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onCreate: () => void;
}) {
  const unusable = unusableReason(p);
  return (
    <div
      className={cn(
        "relative flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-colors",
        selected ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/20",
        unusable && !activity && "opacity-60",
      )}
      data-product={p.id}
    >
      <input
        type="checkbox"
        checked={selected}
        disabled={!!unusable || !selectable}
        onChange={onToggle}
        aria-label={`Select ${p.title}`}
        title={unusable ?? (!selectable ? `Up to ${LIMITS.runsAtOnce} products at once` : undefined)}
        className="absolute top-2 left-2 z-10 size-5 cursor-pointer accent-foreground disabled:cursor-not-allowed"
      />
      {badge && <span className="absolute top-2 right-2 z-10 rounded-full bg-card px-2 py-0.5 text-xs shadow-sm">{badge}</span>}
      <button type="button" onClick={onOpen} className="flex flex-1 flex-col text-left">
        <Packshot product={p} className="aspect-square w-full" />
        <span className="flex flex-col gap-0.5 px-3 py-2.5">
          <span className="line-clamp-2 text-sm font-medium">{p.title}</span>
          <Price product={p} currency={currency} />
          <span
            data-status
            className={cn(
              "text-xs",
              !activity && "text-muted-foreground",
              activity?.tone === "busy" && "text-amber-700",
              activity?.tone === "review" && "text-amber-700",
              activity?.tone === "done" && "text-emerald-700",
            )}
          >
            {activity?.line ?? (unusable ? `${unusable} · can't make ads` : "No ads yet")}
          </span>
        </span>
      </button>
      {!activity && !unusable && (
        <button type="button" onClick={onCreate} className="flex items-center gap-1 border-t px-3 py-2 text-left text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground">
          <PlusIcon className="size-3.5" aria-hidden /> Create ad
        </button>
      )}
    </div>
  );
}

/** Suggested to start (spec §1.4a, R10 D9): open while the brand has no ads, then one line. */
function Suggested({
  items,
  defaultOpen,
  currency,
  onCreate,
}: {
  items: { product: CatalogProduct; reason: string }[];
  defaultOpen: boolean;
  currency: string | null;
  onCreate: (productId: string) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-xl border bg-card p-4">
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
                <Packshot product={p} className="size-14 shrink-0 rounded-md" />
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

/**
 * The multi-select bar (spec §1.4a, R10 D4): one run per product, the same
 * settings. With one product selected it opens that product's composer in
 * the run view instead (spec §1.5a), like Suggested to start (the composer has its own artifact picker).
 */
function SelectionBar({
  brandId,
  productIds,
  onClear,
  onCreate,
  onStarted,
}: {
  brandId: string;
  productIds: string[];
  onClear: () => void;
  onCreate: (productId: string) => void;
  onStarted: (runs: number) => void;
}) {
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [artifactId, setArtifactId] = useState(NO_ARTIFACT);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const n = productIds.length;
  const single = n === 1;

  useEffect(() => {
    let cancelled = false;
    void listBrandArtifacts(brandId)
      .then((a) => !cancelled && setArtifacts(a))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [brandId]);

  const create = () => {
    if (single) return onCreate(productIds[0]);
    start(async () => {
      setError(null);
      const res = await startRunsForProducts({
        brandId,
        productIds,
        artifactId: artifactId === NO_ARTIFACT ? null : artifactId,
      }).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      if (!res.ok) return setError(res.error);
      for (const run of res.runs) sendFirstMessage(run.chatId);
      onStarted(res.runs.length);
    });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
      <div
        role="region"
        aria-label="Selected products"
        className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl bg-foreground px-4 py-2.5 text-sm text-background shadow-lg"
      >
        <span>{n} selected</span>
        <button type="button" onClick={onClear} className="text-background/70 underline-offset-2 hover:underline">
          Clear
        </button>
        {!single && artifacts.length > 0 && (
          <Select value={artifactId} onValueChange={setArtifactId}>
            <SelectTrigger size="sm" className="h-8 border-0 bg-background/15 text-background" aria-label="Use saved artifact">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_ARTIFACT}>No saved artifact</SelectItem>
              {artifacts.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button size="sm" variant="secondary" onClick={create} disabled={pending}>
          {pending && <Spinner />}
          {single ? "Create ad" : `Create ads for ${n} products`}
        </Button>
        {error && <span className="w-full text-xs text-red-300">{error}</span>}
      </div>
    </div>
  );
}

function TabSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6" aria-busy>
      <div className="h-8 w-40 animate-pulse rounded-lg bg-muted" />
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-muted" />
        ))}
      </ul>
    </div>
  );
}
