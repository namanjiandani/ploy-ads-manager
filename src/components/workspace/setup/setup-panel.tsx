"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { confirmSetup, loadSetup, refreshAvailability, syncCatalogIfStale } from "@/app/brands/[brandId]/setup-actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { kitDate, type KitSummary } from "@/lib/kit-summary";
import { relativeTime } from "@/lib/relative-time";
import { useNow } from "../use-now";
import type { CampaignDraft, SetupData, SetupMode, SetupProduct } from "@/lib/setup/types";
import { NotesList } from "../notes-list";
import { BrandSection } from "./brand-section";
import { CampaignSection, SetAsideList } from "./campaign-section";
import { CheckSummary } from "./fields";
import { cleanKit, useKitForm } from "./use-kit-form";


/**
 * The setup screen (spec §1.4, pause 1). Loads the saved kit and research's
 * picks, lets the user fix them, and saves everything on Confirm. Nothing is
 * saved before that (the logo upload aside), so leaving and coming back
 * reopens it from the saved state.
 */
export function SetupPanel({
  brandId,
  mode,
  kit,
  onEditKit,
  chatBusy,
  onConfirmed,
  onCancel,
  named,
}: {
  brandId: string;
  /** From the kit's state (R7 D2): brand check while draft, campaign only once approved. */
  mode: SetupMode;
  /** For the "Using <name> kit" line on a new campaign. */
  kit: KitSummary;
  /** The kit line's Edit: opens the Brand kit tab over this screen (spec §1.4a). */
  onEditKit: () => void;
  /** The agent is mid-reply; Confirm waits so its answer can resume the chat. */
  chatBusy: boolean;
  onConfirmed: (campaignId: string, campaignName: string) => void;
  /** Closes the screen without saving (New campaign opened from the header). */
  onCancel?: () => void;
  /** Products the user named in chat (confirmSetup's `products`, R9 D10). */
  named?: string[];
}) {
  const [data, setData] = useState<SetupData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // The call can arrive after the screen opened (first research), so names
  // reload the screen once; a key keeps a new array from reloading it again.
  const namedKey = (named ?? []).join("\n");
  useEffect(() => {
    let cancelled = false;
    void loadSetup(brandId, mode, namedKey ? namedKey.split("\n") : [])
      .then((res) => {
        if (cancelled) return;
        if (res.ok) setData(res.data);
        else setLoadError(res.error);
      })
      .catch(() => !cancelled && setLoadError("We couldn't load the setup screen."));
    return () => {
      cancelled = true;
    };
  }, [brandId, mode, attempt, namedKey]);

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-3 p-4 sm:p-8">
        <p className="text-sm text-destructive">{loadError}</p>
        <Button
          size="sm"
          onClick={() => {
            setLoadError(null);
            setAttempt((a) => a + 1);
          }}
        >
          Retry
        </Button>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-8" aria-busy>
        <div className="h-8 w-1/2 animate-pulse rounded-lg bg-muted" />
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }
  return <SetupForm key={namedKey} data={data} mode={mode} kitSummary={kit} onEditKit={onEditKit} chatBusy={chatBusy} onConfirmed={onConfirmed} onCancel={onCancel} />;
}

function SetupForm({
  data,
  mode,
  kitSummary,
  onEditKit,
  chatBusy,
  onConfirmed,
  onCancel,
}: {
  data: SetupData;
  mode: SetupMode;
  kitSummary: KitSummary;
  onEditKit: () => void;
  chatBusy: boolean;
  onConfirmed: (campaignId: string, campaignName: string) => void;
  onCancel?: () => void;
}) {
  const { kit, edited, update, badge, errors: kitErrors, toCheck, missing } = useKitForm(data.kit, data.provenance);
  const [campaign, setCampaign] = useState<CampaignDraft>(data.campaign);
  const [products, setProducts] = useState(() => new Map(data.products.map((p) => [p.id, p])));
  // R7 D2: the brand is checked once, on the first campaign. A later one
  // never shows the kit's fields.
  const editingBrand = mode === "brand_and_campaign";
  // The products the screen may show before the user searches: chat's picks
  // and what Suggest would add. Their stock and price are checked on open.
  const watchedIds = useMemo(
    () => [...new Set([...data.campaign.products, ...data.suggestions].map((p) => p.product_id))],
    [data.campaign.products, data.suggestions],
  );
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  // R7 D6: a new campaign re-reads a catalog older than 24 h, after the
  // screen is up. New products join the picker; changed picks get a flag.
  const [catalog, setCatalog] = useState<{ status: "checking" | "done" | "failed"; syncedAt: string | null }>({
    status: editingBrand ? "done" : "checking",
    syncedAt: data.catalogSyncedAt,
  });
  const [changed, setChanged] = useState<Map<string, { oldPrice: number | null; wasAvailable: boolean }>>(new Map());
  const now = useNow(false);
  useEffect(() => {
    if (editingBrand) return;
    let cancelled = false;
    void syncCatalogIfStale(data.brandId, watchedIds)
      .catch(() => ({ status: "failed" as const, syncedAt: data.catalogSyncedAt }))
      .then((res) => {
        if (cancelled) return;
        if (res.status === "synced") {
          // The re-read doesn't know campaigns: keep each product's "In <campaign>".
          setProducts((prev) => new Map(res.products.map((p) => [p.id, { ...p, usedIn: prev.get(p.id)?.usedIn ?? null }])));
          setChanged(new Map(res.changed.map((c) => [c.id, c])));
        }
        setCatalog({ status: res.status === "failed" ? "failed" : "done", syncedAt: res.syncedAt });
      });
    return () => {
      cancelled = true;
    };
  }, [editingBrand, data.brandId, watchedIds, data.catalogSyncedAt]);
  const catalogNote = editingBrand
    ? undefined
    : catalog.status === "checking"
      ? "Checking the catalog…"
      : catalog.status === "failed"
        ? `Couldn't check the catalog${catalog.syncedAt ? `; last checked ${relativeTime(catalog.syncedAt, now)}` : ""}`
        : catalog.syncedAt
          ? `Catalog checked ${relativeTime(catalog.syncedAt, now)}`
          : undefined;

  // A suggested product may have sold out since research (spec §1.4).
  useEffect(() => {
    let cancelled = false;
    void refreshAvailability(data.brandId, watchedIds).then((checked) => {
      if (cancelled || !checked.length) return;
      setProducts((prev) => {
        const next = new Map(prev);
        for (const c of checked) {
          const p = next.get(c.id);
          if (p && p.available !== c.available) next.set(c.id, { ...p, available: c.available } satisfies SetupProduct);
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [data.brandId, watchedIds]);

  const campaignErrors = {
    name: campaign.name.trim() ? undefined : "Give the campaign a name.",
    products: campaign.products.length ? undefined : "Pick at least one product.",
  };
  const problems = [
    ...(editingBrand ? Object.values(kitErrors) : []),
    ...Object.values(campaignErrors).filter(Boolean),
  ] as string[];

  const confirm = () =>
    startSaving(async () => {
      setSaveError(null);
      const res = await confirmSetup({
        brandId: data.brandId,
        kit: editingBrand ? cleanKit(kit) : null,
        edited: [...edited],
        campaign: {
          ...campaign,
          name: campaign.name.trim(),
          goal: campaign.goal.trim(),
          offer: {
            text: campaign.offer.text.trim(),
            code: campaign.offer.text.trim() ? campaign.offer.code.trim() : "",
            ends_at: campaign.offer.text.trim() ? campaign.offer.ends_at : "",
          },
        },
      }).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Your edits are still here; try again." }));
      if (!res.ok) return setSaveError(res.error);
      onConfirmed(res.campaignId, campaign.name.trim());
    });

  return (
    // A container, so the brand fields go two-up when the work panel is wide
    // (not the window: the chat takes 400 px of it).
    <div className="@container flex min-h-full flex-col">
      <div className="mx-auto w-full max-w-2xl flex-1 space-y-8 p-4 sm:p-8 @4xl:max-w-5xl">
        {editingBrand ? (
          <>
            <div className="space-y-1">
              <p className="eyebrow">Step 1 of 3 · Your input</p>
              <h1 className="text-xl font-semibold tracking-tight">Check your brand</h1>
              <p className="text-sm text-muted-foreground">
                We filled this in from your store. Fix anything that&apos;s wrong, then confirm. You only do this once: later
                campaigns reuse this brand kit. Nothing is generated until you confirm.
              </p>
              <CheckSummary toCheck={toCheck} missing={missing} />
            </div>
            <section className="space-y-3">
              <h2 className="font-semibold">Brand</h2>
              <BrandSection brandId={data.brandId} kit={kit} update={update} badge={badge} errors={kitErrors} />
              <NotesList brandId={data.brandId} hideWhenEmpty heading={<h3 className="text-sm font-medium">Notes</h3>} />
            </section>
          </>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="eyebrow">New campaign</p>
              <h1 className="text-xl font-semibold tracking-tight">What&apos;s this campaign for?</h1>
              <p className="text-sm text-muted-foreground">
                Pick the products and an offer. Nothing is generated until you confirm.
              </p>
            </div>
            <KitLine summary={kitSummary} onEdit={onEditKit} />
          </div>
        )}

        {mode === "brand_and_campaign" && (
          <SetAsideList
            items={data.setAside}
            offerText={campaign.offer.text}
            onUseAsOffer={(text) => setCampaign((c) => ({ ...c, offer: { ...c.offer, text } }))}
          />
        )}

        <section className="space-y-3">
          <h2 className="font-semibold">This campaign</h2>
          <CampaignSection
            campaign={campaign}
            onChange={setCampaign}
            products={products}
            rankedIds={data.rankedIds}
            suggestions={data.suggestions}
            searchQuery={data.searchQuery}
            focusSearch={!editingBrand}
            currency={data.currency}
            errors={campaignErrors}
            catalogNote={catalogNote}
            changed={changed}
          />
        </section>
      </div>

      <div className="sticky bottom-0 border-t bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 p-4 sm:flex-row sm:items-center sm:px-8">
          <div className="min-w-0 flex-1 text-sm">
            {saveError ? (
              <p className="text-destructive">{saveError}</p>
            ) : problems.length ? (
              <p className="text-muted-foreground">{problems[0]}</p>
            ) : chatBusy ? (
              <p className="text-muted-foreground">The agent is still answering…</p>
            ) : null}
          </div>
          {onCancel && (
            <Button variant="outline" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
          )}
          <Button size="pill" onClick={confirm} disabled={saving || chatBusy || problems.length > 0}>
            {saving && <Spinner />}
            {saveError ? "Retry" : editingBrand ? "Looks right: write briefs" : "Write briefs"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * R7 D2, D3: on a new campaign the kit is one line, not a section. It says
 * which kit the ads will use and when it was approved.
 */
function KitLine({ summary, onEdit }: { summary: KitSummary; onEdit: () => void }) {
  const approved = kitDate(summary.confirmedAt);
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
      {summary.logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- remote store image
        <img src={summary.logoUrl} alt="" className="size-7 shrink-0 rounded border bg-card object-contain" />
      )}
      <span className="flex shrink-0 -space-x-1" aria-hidden>
        {summary.colors.slice(0, 3).map((c, i) => (
          <span key={i} className="size-3.5 rounded-full border border-card" style={{ backgroundColor: c }} />
        ))}
      </span>
      <p className="min-w-0 flex-1 truncate text-muted-foreground">
        Using <span className="font-medium text-foreground">{summary.name ?? "your brand"}</span> kit
        {approved && <> · approved {approved}</>}
      </p>
      <Button type="button" size="sm" variant="link" className="h-auto shrink-0 p-0" onClick={onEdit}>
        Edit
      </Button>
    </div>
  );
}
