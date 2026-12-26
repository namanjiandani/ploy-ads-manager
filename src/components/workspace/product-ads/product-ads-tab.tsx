"use client";

import { CheckIcon, PlusIcon, SparklesIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { removeStyle } from "@/app/brands/[brandId]/style-actions";
import { Button } from "@/components/ui/button";
import type { BrandAd, BrandCampaign, BrandStyle } from "@/lib/brand-live/types";
import { LIMITS } from "@/lib/limits";
import { kindOf, OWN_PHOTO, styleTemplate, suggestTemplates, templateById, templatesFor, type ProductKind, type Suggestion, type Template } from "@/lib/product-ads/templates";
import { unusableReason, type CatalogProduct } from "@/lib/products/catalog-types";
import { cn } from "@/lib/utils";
import { AdCanvas } from "../ads/ad-canvas";
import { AdDrift } from "../ads/ad-drift";
import { progress } from "../campaigns/ideas-state";
import { ProductGrid } from "../campaigns/product-picker";
import { useCatalog } from "../campaigns/use-catalog";
import { useBrandLive } from "../use-brand-live";
import { AddStyleDialog } from "./add-style-dialog";
import { OwnPhotoCard, useOwnPhoto } from "./own-photo";
import { TemplateThumb, useFindTemplate } from "./template-thumb";

/** The templates picked for each product; a product that isn't here has the suggested six. */
export type TemplatePicks = Record<string, string[]>;

/**
 * Product ads (spec §1.5c, R13): pick a product, then up to six templates;
 * each makes one ad. Two steps of one page, and Back works between them.
 */
export function ProductAdsTab({
  brandId,
  productId,
  picks,
  onPicks,
  onProduct,
  onOpen,
  onMake,
}: {
  brandId: string;
  productId: string | null;
  /** Kept by the workspace, so going back doesn't lose them. */
  picks: TemplatePicks;
  onPicks: (p: TemplatePicks) => void;
  onProduct: (id: string | null) => void;
  onOpen: (setId: string) => void;
  onMake: (product: CatalogProduct, templates: string[]) => void;
}) {
  const { data } = useCatalog(brandId);
  const { data: live } = useBrandLive();
  const [today] = useState(() => new Date());
  if (!productId) return <PickProduct brandId={brandId} onPick={onProduct} onOpen={onOpen} />;
  const product = data?.products.find((p) => p.id === productId);
  if (!product || unusableReason(product)) {
    if (data === undefined) return <div className="mx-auto w-full max-w-6xl p-4 sm:px-8 sm:pt-16" aria-busy />;
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:px-8 sm:pt-16">
        <p className="text-muted-foreground">{data ? "We can't make ads for this product: it's sold out, has no photo or is no longer in the catalog." : "We couldn't load your products."}</p>
        <Button size="pill" onClick={() => onProduct(null)}>
          Pick another product
        </Button>
      </div>
    );
  }
  // The suggestions depend on the ads this product already has.
  if (!live) return <div className="mx-auto w-full max-w-6xl p-4 sm:px-8 sm:pt-16" aria-busy />;
  const kind = kindOf(product);
  const used = new Set(live.ads.flatMap((a) => (a.product_id === productId && a.template ? [a.template] : [])));
  return (
    <PickTemplates
      key={productId}
      brandId={brandId}
      styles={live.styles.filter((s) => !s.removed_at)}
      product={product}
      kind={kind}
      suggest={() => suggestTemplates(kind, today, used)}
      used={used}
      templates={templatesFor(kind)}
      picks={picks[productId]}
      onChange={(ids) => onPicks({ ...picks, [productId]: ids })}
      onBack={() => onProduct(null)}
      onMake={(ids) => onMake(product, ids)}
    />
  );
}

function PickProduct({ brandId, onPick, onOpen }: { brandId: string; onPick: (id: string) => void; onOpen: (id: string) => void }) {
  const { data } = useBrandLive();
  const sets = (data?.campaigns ?? []).filter((c) => c.origin === "product").reverse();
  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 p-4 pb-16 sm:px-8 sm:pt-16">
      <div className="space-y-2 text-center">
        <h1 className="page-title text-4xl sm:text-5xl">Product ads</h1>
        <p className="text-muted-foreground">Pick a product, then up to {LIMITS.productTemplatesMax} templates. Each template makes one ad.</p>
      </div>
      {sets.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Recent product ads</h2>
          <ul className="-m-2 flex gap-4 overflow-x-auto p-2">
            {sets.map((c, i) => (
              <li key={c.id} className="shrink-0">
                <SetCard set={c} slot={i} ads={(data?.ads ?? []).filter((a) => a.campaign_id === c.id)} onOpen={() => onOpen(c.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Pick a product</h2>
        <ProductGrid brandId={brandId} picked={[]} onPick={onPick} page />
      </section>
    </div>
  );
}

function SetCard({ set, ads, slot, onOpen }: { set: BrandCampaign; ads: BrandAd[]; slot: number; onOpen: () => void }) {
  const top = ads.find((a) => a.image_url && !a.rejected_at) ?? ads.find((a) => a.image_url);
  const [loaded, setLoaded] = useState(!!top);
  const { ready, total } = progress(set, ads);
  const line = set.status === "failed" ? "Didn't work" : ready < total ? `${ready} of ${total} ready` : `${total} ad${total === 1 ? "" : "s"}`;
  return (
    <button type="button" onClick={onOpen} className="flex w-64 items-center gap-4 rounded-2xl bg-card p-3 text-left shadow-card transition-shadow outline-none hover:shadow-[0_12px_32px_rgb(33_33_33/0.14)] dark:hover:shadow-float focus-visible:ring-3 focus-visible:ring-ring/50">
      <span className="relative block aspect-[9/16] w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
        {top && <AdCanvas ad={top} sizes="64px" eager onLoad={() => setLoaded(true)} />}
        <AdDrift show={top ? !loaded : ready < total || set.status === "writing"} slot={slot} />
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 leading-snug font-medium">{set.title}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{line}</span>
      </span>
    </button>
  );
}

const GROUPS = [
  ["styles", "More styles"],
  ["shots", "More product shots"],
] as const;

function PickTemplates({
  brandId,
  styles,
  product,
  kind,
  suggest,
  used,
  templates,
  picks,
  onChange,
  onBack,
  onMake,
}: {
  brandId: string;
  /** The brand's own styles, newest first. */
  styles: BrandStyle[];
  product: CatalogProduct;
  kind: ProductKind;
  suggest: () => Suggestion[];
  /** Templates this product already has ads from. */
  used: ReadonlySet<string>;
  templates: Template[];
  /** Undefined until the user changes something: the suggested six. */
  picks: string[] | undefined;
  onChange: (ids: string[]) => void;
  onBack: () => void;
  onMake: (ids: string[]) => void;
}) {
  const max = LIMITS.productTemplatesMax;
  // Kept while the page is open: an ad landing in the background mustn't move the tiles.
  const [suggested] = useState(suggest);
  const live = useBrandLive();
  const findTemplate = useFindTemplate();
  const [adding, setAdding] = useState(false);
  const ownPhoto = useOwnPhoto(brandId, product.id);
  const photo = typeof ownPhoto === "object" ? ownPhoto : null;
  // A style removed since it was picked, here or in another tab, is no longer a pick.
  const offered = (id: string) => (id === OWN_PHOTO.id && !!photo) || templates.some((t) => t.id === id) || styles.some((s) => s.id === id);
  const picked = (picks ?? suggested.map((s) => s.id)).filter(offered);
  const full = picked.length >= max;
  const toggle = (id: string) => onChange(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  // Six are ticked from the start, so "Your photo" takes the last one's place rather than asking them to remove one first.
  const togglePhoto = () => {
    if (picked.includes(OWN_PHOTO.id) || !full) return toggle(OWN_PHOTO.id);
    const out = picked.at(-1)!;
    onChange([...picked.slice(0, -1), OWN_PHOTO.id]);
    toast(`${OWN_PHOTO.name} is picked, in place of ${findTemplate(out)?.name}`);
  };
  // A style someone just made is one they want to use: with six picked, it takes the last one's place.
  const saved = async (style: BrandStyle) => {
    setAdding(false);
    const out = full ? picked.at(-1) : undefined;
    await live.reload();
    onChange([...picked.filter((id) => id !== out), style.id]);
    toast(out ? `${style.name} is picked, in place of ${findTemplate(out)?.name}` : `${style.name} is picked`);
  };
  const remove = async (style: BrandStyle) => {
    const res = await removeStyle(style.id).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
    if (!res.ok) return void toast.error(res.error);
    await live.reload();
    toast(`Removed ${style.name}. Ads made from it stay.`);
  };
  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:px-8 sm:pt-12">
      <div className="space-y-2 text-center">
        <h1 className="page-title text-4xl">Choose templates</h1>
        <p className="text-muted-foreground">Pick up to {max}. Each one makes one ad. We picked six to start with: remove one to swap it.</p>
      </div>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="grid gap-4 lg:sticky lg:top-6">
          <section className="flex items-center gap-3 rounded-3xl bg-card p-4 shadow-card lg:block lg:space-y-3">
            <h2 className="sr-only text-sm font-semibold lg:not-sr-only">Product</h2>
            <span className="block size-16 shrink-0 overflow-hidden rounded-2xl bg-muted dark:bg-white lg:size-auto lg:aspect-square">
              {/* eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail */}
              {product.image && <img src={product.image} alt="" className="size-full object-contain mix-blend-multiply" />}
            </span>
            <p className="min-w-0 flex-1 text-sm font-medium">{product.title}</p>
            <Button size="sm" variant="outline" className="rounded-full" onClick={onBack}>
              Change product
            </Button>
          </section>
          <section className="hidden space-y-3 rounded-3xl bg-card p-4 shadow-card lg:block" aria-label="Templates picked">
            <h2 className="text-sm font-semibold">Templates</h2>
            <ul className="grid grid-cols-3 gap-2">
              {Array.from({ length: max }, (_, i) => (
                <li key={picked[i] ?? `empty-${i}`} className="relative aspect-[4/5] overflow-hidden rounded-lg bg-muted">
                  {picked[i] && <TemplateThumb id={picked[i]} kind={kind} photo={photo?.thumb} alt={findTemplate(picked[i])?.name} className="animate-in duration-200 fade-in-0 zoom-in-95 motion-reduce:animate-none" />}
                </li>
              ))}
            </ul>
          </section>
        </aside>
        <div className="space-y-10">
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">{OWN_PHOTO.name}</h2>
            <OwnPhotoCard state={ownPhoto} on={picked.includes(OWN_PHOTO.id)} used={used.has(OWN_PHOTO.id)} onToggle={togglePhoto} />
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Suggested for this product</h2>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4">
              {suggested.map(({ id, reason }) => {
                const t = templateById(id);
                return (
                  t && (
                    <li key={id} className="space-y-2">
                      <TemplateTile template={t} kind={kind} reasonId={`why-${id}`} used={used.has(id)} on={picked.includes(id)} disabled={full && !picked.includes(id)} onToggle={() => toggle(id)} />
                      <p id={`why-${id}`} className="px-1 text-sm text-muted-foreground">
                        {reason}
                      </p>
                    </li>
                  )
                );
              })}
            </ul>
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Your styles</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {styles.length < LIMITS.stylesPerBrand && (
                <li>
                  <button
                    type="button"
                    onClick={() => setAdding(true)}
                    className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed p-4 text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <PlusIcon className="size-5" aria-hidden /> Add your own style
                  </button>
                </li>
              )}
              {styles.map((s) => (
                <li key={s.id} className="group/style relative">
                  <TemplateTile template={styleTemplate(s)} kind={kind} used={used.has(s.id)} on={picked.includes(s.id)} disabled={full && !picked.includes(s.id)} onToggle={() => toggle(s.id)} />
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label={`Remove ${s.name}`}
                    title="Remove this style"
                    onClick={() => void remove(s)}
                    className="absolute right-2 bottom-2 rounded-full bg-card transition-opacity focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/style:opacity-100"
                  >
                    <XIcon aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
            <AddStyleDialog brandId={brandId} open={adding} onOpenChange={setAdding} onSaved={(s) => void saved(s)} />
          </section>
          {GROUPS.map(([group, label]) => (
            <section key={group} className="space-y-3">
              <h2 className="text-lg font-semibold">{label}</h2>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                {templates
                  .filter((t) => t.group === group && !suggested.some((s) => s.id === t.id))
                  .map((t) => (
                    <li key={t.id}>
                      <TemplateTile template={t} kind={kind} used={used.has(t.id)} on={picked.includes(t.id)} disabled={full && !picked.includes(t.id)} onToggle={() => toggle(t.id)} />
                    </li>
                  ))}
              </ul>
            </section>
          ))}
          <div className="pointer-events-none sticky bottom-4 z-20 flex justify-center pt-2 sm:bottom-6">
            <div className="pointer-events-auto flex items-center gap-4 rounded-full bg-card py-2 pr-2 pl-5 text-sm font-medium shadow-[0_8px_32px_rgb(33_33_33/0.2)] dark:shadow-float">
              <span role="status" className="whitespace-nowrap tabular-nums">
                {picked.length} of {max} picked
              </span>
              <Button size="pill" className="h-10 px-5" disabled={!picked.length} onClick={() => onMake(picked)}>
                <SparklesIcon aria-hidden /> Make {picked.length || ""} ad{picked.length === 1 ? "" : "s"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TemplateTile({ template: t, kind, reasonId, used, on, disabled, onToggle }: { template: Template; kind: ProductKind; reasonId?: string; used: boolean; on: boolean; disabled: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-describedby={reasonId}
      disabled={disabled}
      onClick={onToggle}
      title={disabled ? `You can pick up to ${LIMITS.productTemplatesMax}. Remove one first.` : undefined}
      className={cn(
        "group relative block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-muted ring-offset-2 ring-offset-background transition-[opacity,box-shadow] duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/60 disabled:opacity-65",
        on && "ring-2 ring-foreground",
      )}
    >
      <TemplateThumb id={t.id} kind={kind} className="transition-transform duration-200 group-enabled:group-hover:scale-[1.03] motion-reduce:transition-none" />
      <span className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-3.5rem)] truncate rounded-full bg-card px-3 py-1 text-[13px] font-medium text-card-foreground shadow-card">{t.name}</span>
      {used && <span className="absolute top-2.5 left-2.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">Made before</span>}
      {on && (
        <span className="absolute top-2.5 right-2.5 rounded-full bg-foreground p-1.5 text-background">
          <CheckIcon className="size-3.5" aria-hidden />
        </span>
      )}
    </button>
  );
}
