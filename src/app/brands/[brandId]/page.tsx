import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Workspace, type WorkspaceBrand } from "@/components/workspace/workspace";
import { readBrandLive } from "@/lib/brand-live/load";
import { KIT_SUMMARY_COLUMNS, kitSummaryFrom } from "@/lib/kit-summary";
import { createClient } from "@/lib/supabase/server";

// Server actions post to this route. Retry and `resumeResearch` run research
// in after() within this budget (spec §5.4), and so do writing a campaign's
// ads and updating headlines after a brand edit (§4.2).
export const maxDuration = 300;

// The brand workspace (spec §1.1): one full-width panel, no chat pane.
export default function BrandPage({ params }: PageProps<"/brands/[brandId]">) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <WorkspaceLoader params={params} />
    </Suspense>
  );
}

async function WorkspaceLoader({ params }: Pick<PageProps<"/brands/[brandId]">, "params">) {
  const { brandId } = await params;
  const supabase = await createClient();
  const { data: brand } = await supabase
    .from("brands")
    .select(
      `id, domain, store_url, research_status, research_step, research_error, research_warnings, updated_at, screenshot_url, brand_kits(${KIT_SUMMARY_COLUMNS})`,
    )
    .eq("id", brandId)
    .maybeSingle();
  if (!brand) notFound();

  const kit = kitSummaryFrom(brand.brand_kits);
  const [products, live] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }).eq("brand_id", brandId),
    // Also on the brand screen, whose bar counts the first ads.
    brand.research_status !== "researching" ? readBrandLive(supabase, brandId) : null,
  ]);

  const initial: WorkspaceBrand = {
    id: brand.id,
    domain: brand.domain,
    store_url: brand.store_url,
    research_status: brand.research_status,
    research_step: brand.research_step,
    research_error: brand.research_error,
    research_warnings: brand.research_warnings,
    updated_at: brand.updated_at,
    screenshot_url: brand.screenshot_url,
    name: brand.brand_kits?.name ?? null,
    productsCount: products.count ?? 0,
    kit,
  };

  return <Workspace brand={initial} live={live} />;
}

function WorkspaceSkeleton() {
  return (
    <div className="flex h-dvh flex-col" aria-busy>
      <div className="h-14 shrink-0 border-b" />
      <div className="mx-auto w-full max-w-6xl p-6">
        <div className="h-40 animate-pulse rounded-lg bg-muted" />
      </div>
    </div>
  );
}
