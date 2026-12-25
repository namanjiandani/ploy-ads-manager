"use client";

import { useEffect, useState } from "react";
import { confirmKit, loadKitScreen } from "@/app/brands/[brandId]/setup-actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { KitField } from "@/lib/brand-kit";
import type { KitScreenData } from "@/lib/setup/types";
import { starterProgress } from "../campaigns/ideas-state";
import { useBrandLive } from "../use-brand-live";
import { BrandCards } from "./brand-cards";
import { validateKit } from "./kit-form";

/** The brand cards' data, with a Retry when it can't be read. */
export function useKitScreen(brandId: string) {
  const [data, setData] = useState<KitScreenData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void loadKitScreen(brandId)
      .catch(() => ({ ok: false as const, error: "We couldn't load your brand." }))
      .then((res) => {
        if (cancelled) return;
        if (res.ok) setData(res.data);
        else setError(res.error);
      });
    return () => {
      cancelled = true;
    };
  }, [brandId, attempt]);
  const retry = () => {
    setError(null);
    setAttempt((a) => a + 1);
  };
  return { data, setData, error, retry };
}

export function KitLoading({ error, retry }: { error: string | null; retry: () => void }) {
  if (error) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-3 p-6">
        <p className="text-sm text-destructive">{error}</p>
        <Button size="pill" onClick={retry}>
          Retry
        </Button>
      </div>
    );
  }
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-3 p-4 sm:grid-cols-3 sm:px-6 sm:py-10" aria-busy>
      {[2, 1, 1, 2].map((span, i) => (
        <div key={i} className={`sweep h-44 rounded-2xl bg-muted ${span === 2 ? "sm:col-span-2" : ""}`} />
      ))}
    </div>
  );
}

/**
 * "Here's your brand" (spec §1.4, pause 1). Edits are held here and saved
 * together by Looks good, so the early ads are brought in line once.
 */
export function BrandScreen({ brandId, onConfirmed }: { brandId: string; onConfirmed: (prompt?: string) => void }) {
  const { data, setData, error: loadError, retry } = useKitScreen(brandId);
  const [edited, setEdited] = useState<Set<KitField>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!data) return <KitLoading error={loadError} retry={retry} />;
  const problem = Object.values(validateKit(data.kit))[0];

  const confirm = async (prompt?: string) => {
    if (problem) return setError(problem);
    setSaving(true);
    setError(null);
    const res = await confirmKit({ brandId, kit: data.kit, edited: [...edited] }).catch(() => ({
      ok: false as const,
      error: "We couldn't reach the server. Your edits are still here.",
    }));
    if (res.ok) return onConfirmed(prompt);
    setSaving(false);
    setError(res.error);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 pb-32 sm:px-6 sm:pt-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Here&apos;s your brand</h1>
        <p className="text-muted-foreground">Click anything that looks wrong. We&apos;re already making your first ads.</p>
      </div>
      <BrandCards
        brandId={brandId}
        kit={data.kit}
        provenance={data.provenance}
        edited={edited}
        photos={data.photos}
        setAside={data.setAside}
        onSave={async (kit, fields) => {
          setData({ ...data, kit });
          setEdited((e) => new Set([...e, ...fields]));
          setError(null);
          return null;
        }}
        onMakeCampaign={(text) => void confirm(text)}
      />
      <Bar error={error ?? problem ?? null} saving={saving} disabled={!!problem} onConfirm={() => void confirm()} />
    </div>
  );
}

/** How the first ads are coming along, and the one button that moves on. */
function Bar({ error, saving, disabled, onConfirm }: { error: string | null; saving: boolean; disabled: boolean; onConfirm: () => void }) {
  const { data } = useBrandLive();
  const suggested = data?.campaigns.filter((c) => c.origin === "suggested") ?? [];
  const { ready, total } = starterProgress(data?.campaigns ?? [], data?.ads ?? []);
  const gaveUp = !!data && ((!suggested.length && !data.starterClaimedAt) || (suggested.length > 0 && suggested.every((c) => c.status === "failed")));
  const text = error ?? (gaveUp ? "We'll finish your ads on the next screen" : ready === 0 ? "Making your first ads" : ready < total ? `${ready} of ${total} ads ready` : `${total} ads ready`);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-4 rounded-full bg-card py-2 pr-2 pl-5 text-sm font-medium shadow-[0_8px_32px_rgb(33_33_33/0.2)]">
        <span role="status" className={error ? "text-destructive" : undefined}>
          {text}
        </span>
        {!error && !gaveUp && (
          <span className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-muted sm:block" aria-hidden>
            <span className="block h-full rounded-full bg-foreground transition-[width] duration-500" style={{ width: `${Math.max(4, (ready / Math.max(1, total)) * 100)}%` }} />
          </span>
        )}
        <Button size="pill" className="h-10 px-5" onClick={onConfirm} disabled={saving || disabled}>
          {saving && <Spinner />} {error && !disabled ? "Retry" : "Looks good"}
        </Button>
      </div>
    </div>
  );
}
