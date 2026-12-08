"use client";

import { BookmarkPlusIcon, CheckIcon, ChevronDownIcon, InfoIcon } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { createBrandArtifact } from "@/app/brands/[brandId]/artifact-actions";
import { confirmKit, loadKitScreen } from "@/app/brands/[brandId]/setup-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ARTIFACT_NAME_MAX } from "@/lib/artifacts/schema";
import type { SetAsideItem } from "@/lib/brand-kit";
import type { KitScreenData } from "@/lib/setup/types";
import { BrandSection } from "./brand-section";
import { CheckSummary } from "./fields";
import { cleanKit, useKitForm } from "./use-kit-form";

/**
 * The kit screen (spec §1.4, pause 1, R10 D7): the brand only. Loads the
 * saved kit, lets the user fix it and approves it on Confirm brand kit.
 * Nothing is saved before that (the logo upload and Save as artifact aside),
 * so leaving and coming back reopens it from the saved state.
 */
export function KitScreen({ brandId, onConfirmed }: { brandId: string; onConfirmed: () => void }) {
  const [data, setData] = useState<KitScreenData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void loadKitScreen(brandId)
      .then((res) => {
        if (cancelled) return;
        if (res.ok) setData(res.data);
        else setLoadError(res.error);
      })
      .catch(() => !cancelled && setLoadError("We couldn't load your brand kit."));
    return () => {
      cancelled = true;
    };
  }, [brandId, attempt]);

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
  return <KitForm data={data} onConfirmed={onConfirmed} />;
}

function KitForm({ data, onConfirmed }: { data: KitScreenData; onConfirmed: () => void }) {
  const { kit, edited, update, badge, cite, errors, toCheck, missing } = useKitForm(data.kit, data.provenance);
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const problems = Object.values(errors).filter(Boolean) as string[];

  const confirm = () =>
    startSaving(async () => {
      setSaveError(null);
      const res = await confirmKit({ brandId: data.brandId, kit: cleanKit(kit), edited: [...edited] }).catch(() => ({
        ok: false as const,
        error: "We couldn't reach the server. Your edits are still here; try again.",
      }));
      if (!res.ok) return setSaveError(res.error);
      onConfirmed();
    });

  return (
    <div className="@container flex min-h-full flex-col">
      <div className="mx-auto w-full max-w-2xl flex-1 space-y-8 p-4 sm:p-8 @4xl:max-w-5xl">
        <div className="space-y-1">
          <p className="eyebrow">Your input</p>
          <h1 className="text-xl font-semibold tracking-tight">Check your brand</h1>
          <p className="text-sm text-muted-foreground">
            We filled this in from your store. Fix anything that&apos;s wrong, then confirm. You only do this once: every ad
            uses this brand kit. Nothing is generated until you confirm.
          </p>
          <CheckSummary toCheck={toCheck} missing={missing} />
        </div>
        <section className="space-y-3">
          <h2 className="font-semibold">Brand</h2>
          <BrandSection brandId={data.brandId} kit={kit} update={update} badge={badge} cite={cite} errors={errors} />
        </section>
        <SetAsideList brandId={data.brandId} items={data.setAside} />
      </div>

      <div className="sticky bottom-0 border-t bg-card/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 p-4 sm:flex-row sm:items-center sm:px-8">
          <div className="min-w-0 flex-1 text-sm">
            {saveError ? (
              <p className="text-destructive">{saveError}</p>
            ) : problems.length ? (
              <p className="text-muted-foreground">{problems[0]}</p>
            ) : null}
          </div>
          <Button size="pill" onClick={confirm} disabled={saving || problems.length > 0}>
            {saving && <Spinner />}
            {saveError ? "Retry" : "Confirm brand kit"}
          </Button>
        </div>
      </div>
    </div>
  );
}

const SET_ASIDE_SHOWN = 2;

/** What Save as artifact does, for a user who hasn't met artifacts yet. */
function SaveAsArtifactInfo() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="-my-1 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="What does Save as artifact do?"
        >
          <InfoIcon className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="block max-w-72 space-y-1">
        <span className="block font-medium">Save as artifact</span>
        <span className="block">
          Keeps this promotion as a reusable offer, outside your brand kit, so it never leaks into everyday ads.
        </span>
        <span className="block text-background/70">
          When you make ads for a product, pick it under Saved artifacts to run the promotion on just those ads. Find and
          edit it later in Brand kit → Saved artifacts.
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * "Left out of your brand" (spec §1.4, R10 D5, D7): time-limited promotions
 * research set aside. Each can become a saved artifact with the item as its
 * offer, ready to apply on any product.
 */
function SetAsideList({ brandId, items }: { brandId: string; items: SetAsideItem[] }) {
  if (items.length === 0) return null;
  const rest = items.slice(SET_ASIDE_SHOWN);
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 shadow-card">
      <div className="space-y-1">
        <div className="flex items-center gap-1">
          <h2 className="text-sm font-semibold">Left out of your brand</h2>
          <SaveAsArtifactInfo />
        </div>
        <p className="text-sm text-muted-foreground">
          These looked time-limited, so we kept them out of the brand profile. Save one as an artifact to use it as the
          offer on any product.
        </p>
      </div>
      <ul className="space-y-2">
        {items.slice(0, SET_ASIDE_SHOWN).map((item, i) => (
          <SetAsideRow key={i} brandId={brandId} item={item} />
        ))}
      </ul>
      {/* Two are enough to get the idea; the rest wait behind a toggle (R6 §3.2). */}
      {rest.length > 0 && (
        <Collapsible className="group/more space-y-2">
          <CollapsibleContent>
            <ul className="space-y-2">
              {rest.map((item, i) => (
                <SetAsideRow key={i} brandId={brandId} item={item} />
              ))}
            </ul>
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

function SetAsideRow({ brandId, item }: { brandId: string; item: SetAsideItem }) {
  const [state, setState] = useState<{ saved: string } | { error: string } | null>(null);
  // null: not naming; a string: the inline name field, prefilled with a short title.
  const [naming, setNaming] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const save = (name: string) =>
    start(async () => {
      const res = await createBrandArtifact(brandId, { name, offer: { text: item.text.slice(0, 300) } }).catch(() => ({
        ok: false as const,
        error: "We couldn't reach the server. Try again.",
      }));
      setState(res.ok ? { saved: res.artifact.name } : { error: res.error });
      if (res.ok) setNaming(null);
    });
  const saved = state && "saved" in state;
  return (
    <li className="flex flex-col gap-2 rounded-md bg-muted/50 p-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-sm">{item.text}</p>
        {item.reason && <p className="text-xs text-muted-foreground">{item.reason}</p>}
        {state && "error" in state && <p className="text-xs text-destructive">{state.error}</p>}
        {saved && <p className="text-xs text-muted-foreground">Saved as &ldquo;{state.saved}&rdquo; under Brand kit → Saved artifacts.</p>}
      </div>
      {naming === null ? (
        <Button type="button" size="sm" variant={saved ? "secondary" : "outline"} disabled={pending || !!saved} onClick={() => setNaming(suggestTitle(item.text))}>
          {saved ? <CheckIcon /> : <BookmarkPlusIcon />}
          {saved ? "Saved" : "Save as artifact"}
        </Button>
      ) : (
        <form
          className="flex shrink-0 items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (naming.trim()) save(naming.trim());
          }}
        >
          <Input
            autoFocus
            aria-label="Artifact name"
            className="h-8 w-48 bg-background"
            placeholder="Name"
            maxLength={ARTIFACT_NAME_MAX}
            value={naming}
            onChange={(e) => setNaming(e.currentTarget.value)}
            onKeyDown={(e) => e.key === "Escape" && setNaming(null)}
          />
          <Button size="sm" type="submit" disabled={pending || !naming.trim()}>
            {pending && <Spinner />} Save
          </Button>
          <Button size="sm" variant="ghost" type="button" onClick={() => setNaming(null)}>
            Cancel
          </Button>
        </form>
      )}
    </li>
  );
}

const TITLE_MAX = 35;

/**
 * A short artifact name from a set-aside sentence: the part before any
 * bracket or sentence break, without filler like "is here!", cut at a word
 * to fit 35 characters. The user can edit it before saving.
 */
function suggestTitle(text: string): string {
  let t = text.trim().replace(/\s+/g, " ");
  t = t.split(/\s*[([]|[.!?:;](?:\s|$)|\s[–—-]\s/)[0] || t;
  t = t.replace(/\s+(?:is|are)\s+(?:here|back|live|on|now on)\b.*$/i, "");
  t = t.replace(/^limited[- ]time\s+(?=\S{3})/i, "");
  t = t.replace(/[\s,;:!.–-]+$/, "").trim();
  if (t.length <= TITLE_MAX) return t;
  const cut = t.slice(0, TITLE_MAX - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 12 ? cut.slice(0, space) : cut).replace(/[\s,;:(–-]+$/, "")}…`;
}
