"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { fillInMyself, resumeResearch, retryResearch } from "@/app/brands/[brandId]/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { KitColors, KitFonts } from "@/lib/brand-kit";
import { isGiftCard } from "@/lib/products/suitability";
import { FIRECRAWL_SKIPPED, RESEARCH_STALE_MS, RESEARCH_STEPS, stepIndex } from "@/lib/research/steps";
import { createClient } from "@/lib/supabase/client";
import { ResearchChecklist, RESEARCH_HINT, waitingDetail, type RowStatus } from "./research-checklist";
import type { LiveBrand } from "./use-live-brand";
import { useNow } from "./use-now";

/** The research page (spec §1.3): a checklist driven by `brands.research_step`. */
export function ResearchPanel({ brand, opening = false }: { brand: LiveBrand; /** Research is done and the brand cards are loading. */ opening?: boolean }) {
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
  const stale = researching && now - Date.parse(brand.updated_at) > RESEARCH_STALE_MS;
  const stopped = !opening && (!researching || stale);
  const current = opening ? RESEARCH_STEPS.length : stepIndex(brand.research_step);
  const results = useResearchResults(brand.id, current);
  useTabTitle(stopped ? null : `Researching… · ${brand.domain}`);

  const skipped = brand.research_warnings.includes(FIRECRAWL_SKIPPED);
  const rows = RESEARCH_STEPS.map(({ step, label }, i) => {
    const status: RowStatus = i < current ? (step === "branding" && skipped ? "skipped" : "done") : i > current ? "pending" : stopped ? "failed" : "running";
    return { step, label, status, detail: <Detail step={step} status={status} brand={brand} results={results} /> };
  });

  // "detect" ran before this page opened, so it has no time of its own.
  const elapsed = rows.reduce((n, { step, status }) => n + (step === "detect" ? 0 : status === "running" ? now - brand.stepAt : (brand.liveTimings[step] ?? 0)), 0);

  return (
    <ResearchChecklist
      domain={brand.domain}
      running={opening ? "done" : stopped ? null : brand.research_step}
      hint={opening ? "Next: check your brand." : stopped ? "Something went wrong part of the way through. What we got so far is saved." : RESEARCH_HINT}
      // Counted from what this tab saw; a reload mid-run counts from there.
      elapsed={stopped ? null : elapsed}
      rows={rows}
      notice={
        startError && !stopped ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm">
            <p className="min-w-0 flex-1 text-destructive">{startError}</p>
            <Button size="sm" onClick={() => void resume()}>
              Try again
            </Button>
          </div>
        ) : null
      }
    >
      {stopped && <Stopped brand={brand} stale={stale} />}
    </ResearchChecklist>
  );
}

function Detail({ step, status, brand, results }: { step: (typeof RESEARCH_STEPS)[number]["step"]; status: RowStatus; brand: LiveBrand; results: ResearchResults }) {
  if (step === "detect") return <p className="text-sm text-muted-foreground">Shopify{brand.productsCount > 0 ? ` · ${brand.productsCount} products` : ""}</p>;
  if (step === "catalog" && status === "done" && results.packshots.length > 0) {
    return (
      <ul className="flex gap-1.5 overflow-hidden" aria-label="Product photos found">
        {results.packshots.map((url) => (
          <li key={url} className="size-11 shrink-0 overflow-hidden rounded-md border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail */}
            <img src={url} alt="" className="size-full object-cover" loading="lazy" />
          </li>
        ))}
      </ul>
    );
  }
  if (step === "branding" && status === "skipped") {
    // Calm, not an error: the next screen asks for colours instead (R6 §3.1).
    return (
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="check">Skipped</Badge>
        We couldn&apos;t read the site&apos;s styling. You&apos;ll pick colours next.
      </p>
    );
  }
  if (step === "branding" && status === "done" && results.kit) return <BrandingResult {...results.kit} />;
  if (step === "inferring" && status === "done" && results.oneLiner) return <p className="text-sm text-muted-foreground">{results.oneLiner}</p>;
  return waitingDetail(step);
}

/** Swatches, and the font names set in their own faces when the browser has them. */
function BrandingResult({ colors, fonts }: { colors: KitColors; fonts: KitFonts }) {
  const swatches = [...new Set(Object.values(colors).filter((c): c is string => !!c))];
  return (
    <div className="flex flex-wrap items-center gap-3">
      {swatches.length > 0 && (
        <span className="flex -space-x-1">
          {swatches.map((c) => (
            <span key={c} className="size-5 rounded-full border-2 border-card shadow-sm" style={{ backgroundColor: c }} title={c} />
          ))}
        </span>
      )}
      {fonts.heading && (
        <span className="text-sm font-semibold" style={{ fontFamily: `"${fonts.heading}", var(--font-sans)` }}>
          {fonts.heading}
        </span>
      )}
      {fonts.body && fonts.body !== fonts.heading && (
        <span className="text-sm text-muted-foreground" style={{ fontFamily: `"${fonts.body}", var(--font-sans)` }}>
          {fonts.body}
        </span>
      )}
    </div>
  );
}

function Stopped({ brand, stale }: { brand: LiveBrand; stale: boolean }) {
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
      <p className="text-sm text-destructive">{stale ? "This took too long." : (brand.research_error ?? "We couldn't finish reading your store.")}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="pill" onClick={() => run(retryResearch)} disabled={pending}>
          Retry
        </Button>
        {canFill && (
          <Button size="pill" variant="outline" className="bg-card" onClick={() => run(fillInMyself)} disabled={pending}>
            Fill it in myself
          </Button>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

type ResearchResults = { packshots: string[]; kit: { colors: KitColors; fonts: KitFonts } | null; oneLiner: string | null };

/**
 * What research has saved so far: product photos after the catalog step, then
 * colours and fonts, then the one-liner. Read again at each step, as these
 * tables aren't on Realtime.
 */
function useResearchResults(brandId: string, step: number): ResearchResults {
  const [packshots, setPackshots] = useState<string[]>([]);
  const [kit, setKit] = useState<Omit<ResearchResults, "packshots">>({ kit: null, oneLiner: null });
  const pastCatalog = step > stepIndex("catalog");
  useEffect(() => {
    if (!pastCatalog) return;
    let cancelled = false;
    void createClient()
      .from("products")
      .select("images, product_type, tags")
      .eq("brand_id", brandId)
      .limit(16)
      .then(({ data }) => {
        if (cancelled || !data) return;
        const products = data.filter((p) => !isGiftCard(p));
        setPackshots(products.flatMap((p) => (Array.isArray(p.images) ? (p.images as { url?: string }[]) : [])[0]?.url ?? []).slice(0, 8));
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
      .select("colors, fonts, one_liner")
      .eq("brand_id", brandId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        setKit({
          kit: data.colors && data.fonts ? { colors: data.colors as KitColors, fonts: data.fonts as KitFonts } : null,
          oneLiner: data.one_liner,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [step, brandId]);
  return { packshots, ...kit };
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
