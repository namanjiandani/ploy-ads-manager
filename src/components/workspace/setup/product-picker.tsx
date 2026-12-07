"use client";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { priceText } from "@/lib/price";
import type { SetupProduct } from "@/lib/setup/types";

/**
 * The searchable catalog picker (spec §1.4) for Swap: one product replaces
 * one row. Adding several goes through the Browse all sheet (§1.4b).
 * Products already in the campaign, sold out, or without a photo to build
 * an ad from can't be picked.
 */
export function ProductPicker({
  open,
  onOpenChange,
  title,
  products,
  selectedIds,
  currency,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  products: SetupProduct[];
  selectedIds: string[];
  currency: string | null;
  onPick: (productId: string) => void;
}) {
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description="Search the store's catalog"
      className="top-[10vh]"
    >
      <Command>
        <CommandInput placeholder="Search products…" />
        <CommandList className="max-h-[60vh]">
          <CommandEmpty>No product matches.</CommandEmpty>
          <CommandGroup heading={`${products.length} products`}>
            {products.map((p) => {
              const inCampaign = selectedIds.includes(p.id);
              const note = inCampaign ? "In this campaign" : !p.available ? "Sold out" : !p.image ? "No photo" : null;
              return (
                <CommandItem
                  key={p.id}
                  value={`${p.title} ${p.id}`}
                  keywords={p.productType ? [p.productType] : undefined}
                  disabled={note !== null}
                  onSelect={() => onPick(p.id)}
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
                    </span>
                  </span>
                  {note && <span className="shrink-0 text-xs text-muted-foreground">{note}</span>}
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
