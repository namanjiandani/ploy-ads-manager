"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { fillInMyself, resumeResearch, retryResearch } from "@/app/brands/[brandId]/actions";
import { Button } from "@/components/ui/button";
import type { KitColors, KitFonts, KitVoice } from "@/lib/brand-kit";
import { FIRECRAWL_SKIPPED, RESEARCH_STALE_MS, stepIndex } from "@/lib/research/steps";
import { createClient } from "@/lib/supabase/client";
import type { LiveBrand } from "./use-live-brand";
import { useNow } from "./use-now";

/**
 * Research (spec §1.3, R11 D6): one card that fills with the user's own store
 * as it is read, over one line saying the step really running
 * (`brands.research_step`).
 */
export function ResearchPanel({ brand }: { brand: LiveBrand }) {
  // Spec §5.4: opened on a researching brand, make sure the run has
  // started. The claim makes a repeat (a reload, two tabs, Strict Mode's second
  // mount) a no-op, and a run startBrand already began is left alone. Only
  // the status at open counts: Retry starts its own run.
  const [openedResearching] = useState(brand.research_status === "researching");
  const [startError, setStartError] = useState<string | null>(null);
  const resume = useCallback(
    () =>
      resumeResearch(brand.id)
        .then((res) => (res.ok ? null : res.error))
        .catch(() => "We couldn't reach the server.")
        .then(setStartError),
    [brand.id],
  );
  useEffect(() => {
    if (openedResearching) void resume();
  }, [openedResearching, resume]);
  const researching = brand.research_status === "researching";
  const now = useNow(researching);
  const stopped = !researching || now - Date.parse(brand.updated_at) > RESEARCH_STALE_MS;
  const found = useFound(brand.id, stepIndex(brand.research_step));
  useTabTitle(stopped ? null : `Reading ${brand.domain}`);

  const line = {
    detect: "Opening your store",
    catalog: brand.productsCount ? `Reading ${brand.productsCount} products` : "Reading your products",
    branding: "Finding your colours and fonts",
    inferring: "Learning how you sound",
    suggesting: "Choosing products to start with",
    done: "Opening your brand",
  }[brand.research_step];
  const skipped = brand.research_warnings.includes(FIRECRAWL_SKIPPED);

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 p-4 text-center sm:p-8">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-card text-left shadow-[0_12px_40px_rgb(33_33_33/0.13)]">
        <div className="flex items-center gap-1.5 px-4 py-3 text-[13px] text-muted-foreground">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-2.5 rounded-full bg-muted" aria-hidden />
          ))}
          <span className="ml-2 truncate">{brand.domain}</span>
        </div>
        <div className="relative h-60 overflow-hidden bg-muted">
          {brand.screenshot_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- Firecrawl's screenshot of the store
            <img src={brand.screenshot_url} alt={`The ${brand.domain} homepage`} className="size-full animate-in object-cover object-top duration-500 fade-in-0" />
          ) : (
            !stopped && <div className="sweep absolute inset-0" />
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 p-3">
          {[0, 1, 2].map((i) =>
            found.photos[i] ? (
              // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail
              <img key={i} src={found.photos[i]} alt="" className="aspect-square w-full animate-in rounded-xl object-contain duration-300 fade-in-0" />
            ) : (
              <div key={i} className={`aspect-square rounded-xl bg-muted ${stopped ? "" : "sweep"}`} />
            ),
          )}
        </div>
      </div>

      {(found.colors.length > 0 || found.font || found.words.length > 0) && (
        <div className="flex max-w-lg animate-in flex-wrap items-center justify-center gap-2 duration-300 fade-in-0">
          {found.colors.map((c) => (
            <span key={c} className="size-8 rounded-full border border-foreground/10" style={{ backgroundColor: c }} title={c} />
          ))}
          {found.font && (
            <span className="rounded-full bg-card px-3 py-1 text-sm font-semibold shadow-card" style={{ fontFamily: `"${found.font}", var(--font-sans)` }}>
              Aa {found.font}
            </span>
          )}
          {found.words.map((w) => (
            <span key={w} className="rounded-full bg-card px-3 py-1 text-sm font-medium shadow-card">
              {w}
            </span>
          ))}
        </div>
      )}

      {stopped ? (
        <Stopped brand={brand} />
      ) : (
        <div role="status" className="space-y-1">
          <p className="font-semibold">{line}</p>
          <p className="text-sm text-muted-foreground">
            {skipped ? "We couldn't read your site's styling. You can pick colours next." : "Usually about a minute"}
          </p>
          {startError && (
            <p className="text-sm text-destructive">
              {startError}{" "}
              <button type="button" className="underline" onClick={() => void resume()}>
                Try again
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Stopped({ brand }: { brand: LiveBrand }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>) =>
    startTransition(async () => {
      const res = await fn(brand.id).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      setError(res.ok ? null : res.error);
    });
  // Past the catalog there is enough saved to fill in the rest by hand.
  const canFill = brand.research_status === "research_failed" && brand.research_step === "inferring";
  return (
    <div role="alert" className="space-y-3">
      <p className="font-semibold">{brand.research_status === "researching" ? "This took too long." : (brand.research_error ?? "We couldn't finish reading your store.")}</p>
      <div className="flex justify-center gap-2">
        {canFill && (
          <Button size="pill" variant="outline" className="bg-card" onClick={() => run(fillInMyself)} disabled={pending}>
            Fill it in myself
          </Button>
        )}
        <Button size="pill" onClick={() => run(retryResearch)} disabled={pending}>
          Retry
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

/**
 * What research has saved so far: product photos after the catalog step,
 * then colours, a font and the voice words. Read again at each step, as
 * these tables aren't on Realtime.
 */
function useFound(brandId: string, step: number) {
  const [photos, setPhotos] = useState<string[]>([]);
  const [kit, setKit] = useState<{ colors: string[]; font: string | null; words: string[] }>({ colors: [], font: null, words: [] });
  const pastCatalog = step > stepIndex("catalog");
  useEffect(() => {
    if (!pastCatalog) return;
    let cancelled = false;
    void createClient()
      .from("products")
      .select("images")
      .eq("brand_id", brandId)
      .limit(8)
      .then(({ data }) => {
        if (cancelled || !data) return;
        setPhotos(data.flatMap((p) => (Array.isArray(p.images) ? (p.images as { url?: string }[]) : [])[0]?.url ?? []).slice(0, 3));
      });
    return () => {
      cancelled = true;
    };
  }, [pastCatalog, brandId]);
  useEffect(() => {
    if (step <= stepIndex("branding")) return;
    let cancelled = false;
    void createClient()
      .from("brand_kits")
      .select("colors, fonts, voice")
      .eq("brand_id", brandId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        const colors = (data.colors ?? {}) as Partial<KitColors>;
        const fonts = data.fonts as KitFonts | null;
        setKit({
          colors: [...new Set(Object.values(colors).filter((c): c is string => !!c))],
          font: fonts?.heading ?? fonts?.body ?? null,
          words: ((data.voice as KitVoice | null)?.adjectives ?? []).filter(Boolean),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [step, brandId]);
  return { photos, ...kit };
}

/** Sets the tab's title while `title` is given, and puts the old one back after. */
function useTabTitle(title: string | null) {
  useEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
}
