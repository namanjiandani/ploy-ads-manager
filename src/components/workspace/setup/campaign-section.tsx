"use client";

import { ArrowLeftRightIcon, ChevronDownIcon, LayoutGridIcon, SparklesIcon, TagIcon, XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { SetAsideItem } from "@/lib/brand-kit";
import { LIMITS } from "@/lib/limits";
import { priceText } from "@/lib/price";
import { GOAL_PRESET_INFO, GOAL_PRESETS, isPresetGoal, type GoalPreset } from "@/lib/setup/goal-presets";
import type { CampaignDraft, SetupProduct } from "@/lib/setup/types";
import { cn } from "@/lib/utils";
import { Field } from "./fields";
import { PickerSheet } from "../products/picker-sheet";
import { ProductPicker } from "./product-picker";
import { ProductSearch } from "./product-search";

const { max: MAX_PRODUCTS } = LIMITS.productsPerCampaign;
const IDEAS = Array.from(
  { length: LIMITS.briefsPerProduct.max - LIMITS.briefsPerProduct.min + 1 },
  (_, i) => LIMITS.briefsPerProduct.min + i,
);
const SET_ASIDE_SHOWN = 2;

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
  const row = (item: SetAsideItem, i: number) => {
    const used = offerText.trim() === item.text.trim();
    return (
      <li key={i} className="flex flex-col gap-2 rounded-md bg-muted/50 p-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-sm">{item.text}</p>
          {item.reason && <p className="text-xs text-muted-foreground">{item.reason}</p>}
        </div>
        <Button type="button" size="sm" variant={used ? "secondary" : "outline"} disabled={used} onClick={() => onUseAsOffer(item.text)}>
          <TagIcon /> {used ? "Used as offer" : "Use as this campaign's offer"}
        </Button>
      </li>
    );
  };
  const rest = items.slice(SET_ASIDE_SHOWN);
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 shadow-card">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold">Left out of your brand</h2>
        <p className="text-sm text-muted-foreground">
          These looked time-limited, so we kept them out of the brand profile. Use one as this campaign&apos;s offer
          if it still runs.
        </p>
      </div>
      <ul className="space-y-2">{items.slice(0, SET_ASIDE_SHOWN).map(row)}</ul>
      {/* Two are enough to get the idea; the rest wait behind a toggle (R6 §3.2). */}
      {rest.length > 0 && (
        <Collapsible className="group/more space-y-2">
          <CollapsibleContent>
            <ul className="space-y-2">{rest.map((item, i) => row(item, i + SET_ASIDE_SHOWN))}</ul>
          </CollapsibleContent>
          <CollapsibleTrigger asChild>
            <Button type="button" size="sm" variant="ghost">
              <ChevronDownIcon className="transition-transform group-data-[state=open]/more:rotate-180" />
              <span className="group-data-[state=open]/more:hidden">Show {rest.length} more</span>
              <span className="hidden group-data-[state=open]/more:inline">Show fewer</span>
            </Button>
          </CollapsibleTrigger>
        </Collapsible>
      )}
    </section>
  );
}

/** "This campaign" (spec §1.4): name, goal, offer and products. */
export function CampaignSection({
  campaign,
  onChange,
  products,
  rankedIds,
  suggestions,
  currency,
  errors,
  catalogNote,
  changed,
  focusSearch,
  searchQuery,
}: {
  campaign: CampaignDraft;
  onChange: (campaign: CampaignDraft) => void;
  products: Map<string, SetupProduct>;
  rankedIds: string[];
  /** What "Suggest products for me" adds (R9 D1). */
  suggestions: CampaignDraft["products"];
  currency: string | null;
  errors: { name?: string; products?: string };
  /** "Catalog checked 3 hours ago" on a new campaign (spec §1.4a). */
  catalogNote?: string;
  /** Picked products whose price or stock changed in the catalog re-read: flagged, never swapped (R7 D6). */
  changed?: Map<string, { oldPrice: number | null; wasAvailable: boolean }>;
  /** Focus "What are you promoting?" on open: the new-campaign screen, where it's the first question. */
  focusSearch?: boolean;
  /** Chat named a product the catalog didn't match: the search starts with it (R9 D10). */
  searchQuery?: string;
}) {
  // Which card Swap replaces.
  const [picker, setPicker] = useState<{ mode: "swap"; index: number } | null>(null);
  const [browsing, setBrowsing] = useState(false);
  const selectedIds = campaign.products.map((p) => p.product_id);
  // Products start empty (R9 D1), so "Pick at least one" waits until the
  // user has touched the list; the footer says it meanwhile.
  const [touched, setTouched] = useState(false);
  const set = (patch: Partial<CampaignDraft>) => {
    if (patch.products) setTouched(true);
    onChange({ ...campaign, ...patch });
  };

  const replace = (index: number, productId: string) =>
    set({ products: campaign.products.map((p, i) => (i === index ? { product_id: productId, reason: null } : p)) });

  const offerRef = useRef<HTMLInputElement>(null);
  // A chip fills the goal line unless the user wrote their own; picking the
  // chip again clears it. Sale sends the cursor to the offer (R9 D6).
  const pickPreset = (preset: GoalPreset | null) => {
    const keepText = !isPresetGoal(campaign.goal);
    set({ goalPreset: preset, goal: keepText ? campaign.goal : preset ? GOAL_PRESET_INFO[preset].goal : "" });
    if (preset === "sale") requestAnimationFrame(() => offerRef.current?.focus());
  };
  const add = (items: CampaignDraft["products"]) =>
    set({ products: [...campaign.products, ...items.filter((p) => !selectedIds.includes(p.product_id))].slice(0, MAX_PRODUCTS) });
  const freshSuggestions = suggestions.filter((s) => !selectedIds.includes(s.product_id));
  const full = campaign.products.length >= MAX_PRODUCTS;
  const count = campaign.products.length;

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
      <Field label="Goal" htmlFor="campaign-goal" hint="Optional. Every ad idea is written toward it.">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={campaign.goalPreset ?? ""}
          onValueChange={(v) => pickPreset((v || null) as GoalPreset | null)}
          aria-label="Goal presets"
        >
          {GOAL_PRESETS.map((p) => (
            <ToggleGroupItem key={p} value={p} className="rounded-full! px-3">
              {GOAL_PRESET_INFO[p].label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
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
          ref={offerRef}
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
        error={touched ? errors.products : undefined}
        hint={
          count
            ? `${count} of up to ${MAX_PRODUCTS} · ${count * campaign.ideasPerProduct} ad ideas.${catalogNote ? ` ${catalogNote}.` : ""}`
            : `Search for what you're promoting, or let us suggest ${LIMITS.productsPerCampaign.suggested}.${catalogNote ? ` ${catalogNote}.` : ""}`
        }
      >
        <ProductSearch
          products={[...products.values()]}
          selectedIds={selectedIds}
          currency={currency}
          disabled={full}
          autoFocus={focusSearch}
          initialQuery={searchQuery}
          onPick={(id) => add([{ product_id: id, reason: null }])}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={full || freshSuggestions.length === 0}
            onClick={() => add(freshSuggestions)}
          >
            <SparklesIcon /> {count && !freshSuggestions.length ? "Suggestions added" : "Suggest products for me"}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={full} onClick={() => setBrowsing(true)}>
            <LayoutGridIcon /> Browse all
          </Button>
        </div>
        {/* One row per product (R6 §3.2): photo, title, price and why, then Swap and Remove. */}
        {count > 0 && (
          <ul className="space-y-2">
            {campaign.products.map((cp, i) => {
              const p = products.get(cp.product_id);
              if (!p) return null;
              return (
                <li
                  key={cp.product_id}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border bg-card p-2 pr-3 shadow-card",
                    !p.available && "border-status-missing-foreground/40",
                  )}
                >
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {p.image && (
                      // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN
                      <img src={p.image} alt="" className="size-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <span className="truncate">{p.title}</span>
                      {!p.available && <Badge variant="missing">Sold out</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground tabular-nums">{priceText(p.price, p.compareAtPrice, currency) ?? "No price"}</p>
                    {(() => {
                      const c = changed?.get(p.id);
                      if (!c || c.oldPrice === p.price) return null;
                      return (
                        <p className="text-xs text-status-missing-foreground">
                          Price changed since the last check: was {priceText(c.oldPrice, null, currency) ?? "no price"}.
                        </p>
                      );
                    })()}
                    {cp.reason && <p className="line-clamp-2 text-xs text-muted-foreground">{cp.reason}</p>}
                    {p.smallPhoto && <p className="text-xs text-status-check-foreground">Small photo: the ad may look soft.</p>}
                    {!p.available && suggestion && (
                      <button type="button" onClick={() => replace(i, suggestion.id)} className="text-left text-xs underline underline-offset-2">
                        Sold out since we looked. Swap for {suggestion.title}?
                      </button>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                    <Button type="button" size="sm" variant="outline" onClick={() => setPicker({ mode: "swap", index: i })}>
                      <ArrowLeftRightIcon /> Swap
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => set({ products: campaign.products.filter((_, j) => j !== i) })}
                    >
                      <XIcon /> Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Field>

      <Field label="Ideas per product" hint="How many different ad ideas we write for each product. You review them before any image is made.">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={String(campaign.ideasPerProduct)}
          onValueChange={(v) => v && set({ ideasPerProduct: Number(v) })}
          aria-label="Ideas per product"
        >
          {IDEAS.map((n) => (
            <ToggleGroupItem key={n} value={String(n)} className="w-9 tabular-nums">
              {n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>

      <ProductPicker
        open={picker !== null}
        onOpenChange={(open) => !open && setPicker(null)}
        title="Swap product"
        products={[...products.values()]}
        selectedIds={selectedIds}
        currency={currency}
        onPick={(id) => {
          if (picker) replace(picker.index, id);
          setPicker(null);
        }}
      />
      <PickerSheet
        open={browsing}
        onOpenChange={setBrowsing}
        products={[...products.values()]}
        recommendedIds={rankedIds}
        inCampaignIds={selectedIds}
        room={MAX_PRODUCTS - count}
        ideasPerProduct={campaign.ideasPerProduct}
        currency={currency}
        onAdd={(ids) => {
          add(ids.map((product_id) => ({ product_id, reason: null })));
          setBrowsing(false);
        }}
      />
    </div>
  );
}
