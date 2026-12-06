"use client";

import { ArrowLeftRightIcon, PlusIcon, TagIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SetAsideItem } from "@/lib/brand-kit";
import { LIMITS } from "@/lib/limits";
import { priceText } from "@/lib/price";
import type { CampaignDraft, SetupProduct } from "@/lib/setup/types";
import { cn } from "@/lib/utils";
import { Field } from "./fields";
import { ProductPicker } from "./product-picker";

const { min: MIN_PRODUCTS, max: MAX_PRODUCTS } = LIMITS.productsPerCampaign;

/** "Left out of your brand" (spec §1.4): time-limited promotions research set aside. */
export function SetAsideList({
  items,
  offerText,
  onUseAsOffer,
}: {
  items: SetAsideItem[];
  offerText: string;
  onUseAsOffer: (text: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 shadow-card">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold">Left out of your brand</h2>
        <p className="text-sm text-muted-foreground">
          These looked time-limited, so we kept them out of the brand profile. Use one as this campaign&apos;s offer
          if it still runs.
        </p>
      </div>
      <ul className="space-y-2">
        {items.map((item, i) => {
          const used = offerText.trim() === item.text.trim();
          return (
            <li key={i} className="flex flex-col gap-2 rounded-md bg-muted/50 p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-sm">{item.text}</p>
                {item.reason && <p className="text-xs text-muted-foreground">{item.reason}</p>}
              </div>
              <Button
                type="button"
                size="sm"
                variant={used ? "secondary" : "outline"}
                disabled={used}
                onClick={() => onUseAsOffer(item.text)}
              >
                <TagIcon /> {used ? "Used as offer" : "Use as this campaign's offer"}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** "This campaign" (spec §1.4): name, goal, offer and products. */
export function CampaignSection({
  campaign,
  onChange,
  products,
  rankedIds,
  currency,
  errors,
}: {
  campaign: CampaignDraft;
  onChange: (campaign: CampaignDraft) => void;
  products: Map<string, SetupProduct>;
  rankedIds: string[];
  currency: string | null;
  errors: { name?: string; products?: string };
}) {
  // Which card the picker replaces; "add" appends.
  const [picker, setPicker] = useState<{ mode: "swap"; index: number } | { mode: "add" } | null>(null);
  const selectedIds = campaign.products.map((p) => p.product_id);
  const set = (patch: Partial<CampaignDraft>) => onChange({ ...campaign, ...patch });

  const replace = (index: number, productId: string) =>
    set({ products: campaign.products.map((p, i) => (i === index ? { product_id: productId, reason: null } : p)) });

  // For a sold-out card: the best-ranked product that's in stock and not already picked.
  const suggestion = rankedIds
    .map((id) => products.get(id))
    .find((p): p is SetupProduct => !!p && p.available && !selectedIds.includes(p.id));

  return (
    <div className="space-y-1">
      <Field label="Campaign name" htmlFor="campaign-name" error={errors.name}>
        <Input
          id="campaign-name"
          value={campaign.name}
          maxLength={120}
          aria-invalid={!!errors.name}
          onChange={(e) => set({ name: e.currentTarget.value })}
        />
      </Field>
      <Field label="Goal" htmlFor="campaign-goal" hint="Optional.">
        <Input
          id="campaign-goal"
          value={campaign.goal}
          maxLength={300}
          placeholder="For example: holiday gifting"
          onChange={(e) => set({ goal: e.currentTarget.value })}
        />
      </Field>
      <Field
        label="Offer"
        htmlFor="campaign-offer"
        hint="Optional. Only fill this in if the offer really runs: ads will lead with it."
      >
        <Input
          id="campaign-offer"
          value={campaign.offer.text}
          maxLength={300}
          placeholder="For example: 20% off everything"
          onChange={(e) => set({ offer: { ...campaign.offer, text: e.currentTarget.value } })}
        />
        {campaign.offer.text.trim() && (
          <div className="grid grid-cols-2 gap-2">
            <Input
              value={campaign.offer.code}
              maxLength={60}
              placeholder="Code (optional)"
              aria-label="Offer code"
              onChange={(e) => set({ offer: { ...campaign.offer, code: e.currentTarget.value } })}
            />
            <Input
              type="date"
              value={campaign.offer.ends_at}
              aria-label="Offer end date"
              onChange={(e) => set({ offer: { ...campaign.offer, ends_at: e.currentTarget.value } })}
            />
          </div>
        )}
      </Field>

      <Field
        label="Products"
        error={errors.products}
        hint={`${MIN_PRODUCTS} to ${MAX_PRODUCTS} products. Each gets 3 ad ideas by default.`}
      >
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {campaign.products.map((cp, i) => {
            const p = products.get(cp.product_id);
            if (!p) return null;
            return (
              <li
                key={cp.product_id}
                className={cn("flex flex-col overflow-hidden rounded-xl border bg-card shadow-card", !p.available && "border-destructive/50")}
              >
                <div className="relative aspect-square bg-muted">
                  {p.image && (
                    // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN
                    <img src={p.image} alt="" className="size-full object-cover" />
                  )}
                  {!p.available && (
                    <span className="absolute top-2 left-2 rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-white">
                      Sold out
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <p className="line-clamp-2 text-sm font-medium">{p.title}</p>
                  <p className="text-sm">{priceText(p.price, p.compareAtPrice, currency) ?? "No price"}</p>
                  {cp.reason && <p className="text-xs text-muted-foreground">{cp.reason}</p>}
                  {!p.available && suggestion && (
                    <button
                      type="button"
                      onClick={() => replace(i, suggestion.id)}
                      className="mt-1 text-left text-xs underline underline-offset-2"
                    >
                      Sold out since we looked. Swap for {suggestion.title}?
                    </button>
                  )}
                  <div className="mt-auto flex gap-1 pt-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setPicker({ mode: "swap", index: i })}>
                      <ArrowLeftRightIcon /> Swap
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={campaign.products.length <= MIN_PRODUCTS}
                      onClick={() => set({ products: campaign.products.filter((_, j) => j !== i) })}
                    >
                      <XIcon /> Remove
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
          {campaign.products.length < MAX_PRODUCTS && (
            <li>
              <button
                type="button"
                onClick={() => setPicker({ mode: "add" })}
                className="flex size-full min-h-40 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed text-sm text-muted-foreground hover:border-foreground/40 hover:text-foreground"
              >
                <PlusIcon className="size-4" /> Add product
              </button>
            </li>
          )}
        </ul>
      </Field>

      <ProductPicker
        open={picker !== null}
        onOpenChange={(open) => !open && setPicker(null)}
        title={picker?.mode === "swap" ? "Swap product" : "Add product"}
        products={[...products.values()]}
        selectedIds={selectedIds}
        currency={currency}
        onPick={(id) => {
          if (picker?.mode === "swap") replace(picker.index, id);
          else if (picker?.mode === "add") set({ products: [...campaign.products, { product_id: id, reason: null }] });
          setPicker(null);
        }}
      />
    </div>
  );
}
