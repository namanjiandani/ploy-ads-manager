"use client";

import { useState } from "react";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { LIMITS } from "@/lib/limits";
import { priceText } from "@/lib/price";
import type { SetupProduct } from "@/lib/setup/types";

const SHOWN = 8;

/** Every word of the query is in the title or product type, in any order. */
export function matchProducts(products: SetupProduct[], query: string): SetupProduct[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return products.filter((p) => {
    const text = `${p.title} ${p.productType ?? ""}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/**
 * Why a product can't be picked here, or null (R9 D3). Gift cards never
 * reach the screen.
 */
export function pickNote(p: SetupProduct, selectedIds: string[]): string | null {
  if (selectedIds.includes(p.id)) return "In this campaign";
  if (!p.available) return "Sold out";
  if (!p.image) return "No photo";
  return null;
}

/**
 * "What are you promoting?" (R9 D1, spec §1.4): type a name, pick a match,
 * it becomes a row. The query clears and focus stays, so the next product is
 * one more word away. Results show only while there's a query: an empty box
 * never lists the catalog (Browse all does that).
 */
export function ProductSearch({
  products,
  selectedIds,
  currency,
  disabled,
  autoFocus,
  initialQuery = "",
  onPick,
}: {
  products: SetupProduct[];
  selectedIds: string[];
  currency: string | null;
  /** At the product limit. */
  disabled?: boolean;
  autoFocus?: boolean;
  /** Chat named a product the catalog didn't match (R9 D10). */
  initialQuery?: string;
  onPick: (productId: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const matches = matchProducts(products, query);
  const shown = matches.slice(0, SHOWN);

  return (
    <Command shouldFilter={false} className="h-auto overflow-visible rounded-xl border bg-card shadow-card">
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder={disabled ? `Up to ${LIMITS.productsPerCampaign.max} products` : "What are you promoting? Search your products"}
        aria-label="What are you promoting?"
        disabled={disabled}
        autoFocus={autoFocus}
      />
      {query.trim() && (
        <CommandList className="max-h-80">
          <CommandEmpty>No product matches “{query.trim()}”.</CommandEmpty>
          {shown.map((p) => {
            const note = pickNote(p, selectedIds);
            return (
              <CommandItem
                key={p.id}
                value={p.id}
                disabled={note !== null}
                onSelect={() => {
                  onPick(p.id);
                  setQuery("");
                }}
                className="gap-3"
              >
                <span className="size-10 shrink-0 overflow-hidden rounded-md border bg-muted">
                  {p.image && (
                    // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN
                    <img src={p.image} alt="" className="size-full object-cover" loading="lazy" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{p.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {priceText(p.price, p.compareAtPrice, currency) ?? "No price"}
                    {!note && p.smallPhoto && " · Small photo: the ad may look soft"}
                  </span>
                </span>
                {note && <span className="shrink-0 text-xs text-muted-foreground">{note}</span>}
              </CommandItem>
            );
          })}
          {matches.length > SHOWN && (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              {matches.length - SHOWN} more match. Type more, or use Browse all.
            </p>
          )}
        </CommandList>
      )}
    </Command>
  );
}
