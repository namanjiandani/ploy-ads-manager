"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { confirmSetup, loadSetup, refreshAvailability } from "@/app/brands/[brandId]/setup-actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { KitField } from "@/lib/brand-kit";
import type { CampaignDraft, KitDraft, SetupData, SetupMode, SetupProduct } from "@/lib/setup/types";
import { NotesList } from "../notes-list";
import { BrandSection, HEX, type KitErrors } from "./brand-section";
import { CampaignSection, SetAsideList } from "./campaign-section";
import { CheckSummary, type Badge } from "./fields";

const KIT_FIELDS: KitField[] = ["logo", "name", "colors", "fonts", "one_liner", "audience", "voice", "imagery_style", "default_cta", "proof_points"];
const SCRAPED_FIELDS: KitField[] = ["name", "logo", "colors", "fonts", "proof_points"];

/**
 * The setup screen (spec §1.4, pause 1). Loads the saved kit and research's
 * picks, lets the user fix them, and saves everything on Confirm. Nothing is
 * saved before that (the logo upload aside), so leaving and coming back
 * reopens it from the saved state.
 */
export function SetupPanel({
  brandId,
  mode,
  chatBusy,
  onConfirmed,
  onCancel,
}: {
  brandId: string;
  mode: SetupMode;
  /** The agent is mid-reply; Confirm waits so its answer can resume the chat. */
  chatBusy: boolean;
  onConfirmed: (campaignId: string, campaignName: string) => void;
  /** Closes the screen without saving (New campaign opened from the header). */
  onCancel?: () => void;
}) {
  const [data, setData] = useState<SetupData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void loadSetup(brandId, mode)
      .then((res) => {
        if (cancelled) return;
        if (res.ok) setData(res.data);
        else setLoadError(res.error);
      })
      .catch(() => !cancelled && setLoadError("We couldn't load the setup screen."));
    return () => {
      cancelled = true;
    };
  }, [brandId, mode, attempt]);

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
  return <SetupForm data={data} mode={mode} chatBusy={chatBusy} onConfirmed={onConfirmed} onCancel={onCancel} />;
}

function SetupForm({
  data,
  mode,
  chatBusy,
  onConfirmed,
  onCancel,
}: {
  data: SetupData;
  mode: SetupMode;
  chatBusy: boolean;
  onConfirmed: (campaignId: string, campaignName: string) => void;
  onCancel?: () => void;
}) {
  const [kit, setKit] = useState<KitDraft>(data.kit);
  const [edited, setEdited] = useState<Set<KitField>>(new Set());
  const [campaign, setCampaign] = useState<CampaignDraft>(data.campaign);
  const [products, setProducts] = useState(() => new Map(data.products.map((p) => [p.id, p])));
  const [editingBrand, setEditingBrand] = useState(mode === "brand_and_campaign");
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);

  // A suggested product may have sold out since research (spec §1.4).
  useEffect(() => {
    let cancelled = false;
    void refreshAvailability(
      data.brandId,
      data.campaign.products.map((p) => p.product_id),
    ).then((checked) => {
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
  }, [data.brandId, data.campaign.products]);

  const update = <K extends keyof KitDraft>(field: K, value: KitDraft[K], markEdited = true) => {
    setKit((k) => ({ ...k, [field]: value }));
    if (markEdited) setEdited((e) => (e.has(field) ? e : new Set(e).add(field)));
  };

  const badge = (field: KitField): Badge => {
    if (isEmpty(kit, field)) return "missing";
    if (edited.has(field)) return "user";
    const source = data.provenance[field]?.source;
    if (source === "user" || source === "inferred" || source === "scraped") return source;
    return SCRAPED_FIELDS.includes(field) ? "scraped" : "inferred";
  };

  const toCheck = KIT_FIELDS.filter((f) => badge(f) === "inferred").length;
  const missing = KIT_FIELDS.filter((f) => badge(f) === "missing").length;

  const kitErrors = useMemo(() => validateKit(kit), [kit]);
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
        mode,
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
        <div className="space-y-1">
          <p className="eyebrow">Step 1 of 3 · Your input</p>
          <h1 className="text-xl font-semibold tracking-tight">{mode === "campaign_only" ? "New campaign" : "Check your brand"}</h1>
          <p className="text-sm text-muted-foreground">
            {mode === "campaign_only"
              ? "Pick the products and an offer for this campaign. Nothing is generated until you confirm."
              : "We filled this in from your store. Fix anything that's wrong, then confirm. Nothing is generated until you do."}
          </p>
          {editingBrand && <CheckSummary toCheck={toCheck} missing={missing} />}
        </div>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-semibold">Brand</h2>
            {!editingBrand && (
              <Button type="button" size="sm" variant="link" onClick={() => setEditingBrand(true)}>
                Edit brand
              </Button>
            )}
          </div>
          {editingBrand ? (
            <BrandSection brandId={data.brandId} kit={kit} update={update} badge={badge} errors={kitErrors} />
          ) : (
            <BrandSummary kit={kit} />
          )}
          <NotesList brandId={data.brandId} hideWhenEmpty heading={<h3 className="text-sm font-medium">Notes</h3>} />
        </section>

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
            currency={data.currency}
            errors={campaignErrors}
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
            {saveError ? "Retry" : "Looks right: write briefs"}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Campaign-only mode (spec §2.4): the kit, read-only, behind "Edit brand". */
function BrandSummary({ kit }: { kit: KitDraft }) {
  const colors = Object.values(kit.colors).filter((c): c is string => !!c);
  return (
    <div className="flex gap-4 rounded-xl border bg-card p-4 shadow-card">
      {kit.logo && (
        // eslint-disable-next-line @next/next/no-img-element -- remote store image
        <img src={kit.logo.url} alt="" className="size-14 shrink-0 rounded-md border object-contain" />
      )}
      <div className="min-w-0 space-y-1.5 text-sm">
        <p className="font-medium">{kit.name}</p>
        <p className="text-muted-foreground">{kit.one_liner}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {colors.map((c, i) => (
            // Two roles can share a colour (Loopy's primary and accent).
            <span key={i} className="size-4 rounded-full border" style={{ backgroundColor: c }} title={c} />
          ))}
          {kit.voice.adjectives.filter(Boolean).join(" · ")}
          {kit.default_cta && <span>· CTA “{kit.default_cta}”</span>}
        </div>
      </div>
    </div>
  );
}

// --- validation -------------------------------------------------------------

function isEmpty(kit: KitDraft, field: KitField): boolean {
  switch (field) {
    case "name":
    case "one_liner":
    case "imagery_style":
    case "default_cta":
      return !kit[field].trim();
    case "logo":
      return !kit.logo;
    case "colors":
      return Object.values(kit.colors).every((c) => !c);
    case "fonts":
      return !kit.fonts.heading && !kit.fonts.body;
    case "audience":
      return !kit.audience.summary.trim() && kit.audience.segments.length === 0;
    case "voice":
      return kit.voice.adjectives.every((a) => !a.trim());
    case "proof_points":
      return kit.proof_points.length === 0;
  }
}

/** Required fields (spec §1.4: name, one-liner) and anything the server would reject. */
function validateKit(kit: KitDraft): KitErrors {
  const errors: KitErrors = {};
  if (!kit.name.trim()) errors.name = "Add the brand's name.";
  if (!kit.one_liner.trim()) errors.one_liner = "Add a one-liner.";
  if (Object.values(kit.colors).some((c) => c !== null && !HEX.test(c))) {
    errors.colors = "Colours need to be hex codes like #1a2b3c.";
  }
  if (kit.proof_points.some((p) => !p.text.trim())) errors.proof_points = "Fill in or remove the empty proof point.";
  return errors;
}

function cleanKit(kit: KitDraft): KitDraft {
  return {
    ...kit,
    name: kit.name.trim(),
    one_liner: kit.one_liner.trim(),
    imagery_style: kit.imagery_style.trim(),
    default_cta: kit.default_cta.trim(),
    audience: { summary: kit.audience.summary.trim(), segments: kit.audience.segments },
    voice: { ...kit.voice, adjectives: kit.voice.adjectives.map((a) => a.trim()).filter(Boolean) },
    proof_points: kit.proof_points.map((p) => ({ ...p, text: p.text.trim() })),
  };
}
