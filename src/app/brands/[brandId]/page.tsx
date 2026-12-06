import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Workspace, type WorkspaceBrand } from "@/components/workspace/workspace";
import type { StepState } from "@/lib/research/steps";
import { loadChat } from "@/lib/chat/store";
import { KIT_SUMMARY_COLUMNS, kitSummaryFrom } from "@/lib/kit-summary";
import { createClient } from "@/lib/supabase/server";

// The brand workspace (spec §1.1): chat on the left, work panel on the right,
// tabs on a phone.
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
      `id, domain, store_url, research_status, research_step, research_error, research_warnings, updated_at, brand_kits(one_liner, sources, ${KIT_SUMMARY_COLUMNS})`,
    )
    .eq("id", brandId)
    .maybeSingle();
  if (!brand) notFound();

  const [chat, products] = await Promise.all([
    loadChat(supabase, brandId),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("brand_id", brandId),
  ]);

  const sources = (brand.brand_kits?.sources ?? {}) as { research_timings?: StepState[] };
  const initial: WorkspaceBrand = {
    id: brand.id,
    domain: brand.domain,
    store_url: brand.store_url,
    research_status: brand.research_status,
    research_step: brand.research_step,
    research_error: brand.research_error,
    research_warnings: brand.research_warnings,
    updated_at: brand.updated_at,
    name: brand.brand_kits?.name ?? null,
    one_liner: brand.brand_kits?.one_liner ?? null,
    productsCount: products.count ?? 0,
    timings: Array.isArray(sources.research_timings) ? sources.research_timings : [],
    kit: kitSummaryFrom(brand.brand_kits),
  };

  return <Workspace brand={initial} initialMessages={chat?.messages ?? []} />;
}

function WorkspaceSkeleton() {
  return (
    <div className="flex flex-1 flex-col md:flex-row" aria-busy>
      <div className="h-full border-r md:w-[400px]">
        <div className="m-4 h-10 animate-pulse rounded-lg bg-muted" />
      </div>
      <div className="flex-1 p-6">
        <div className="h-40 animate-pulse rounded-lg bg-muted" />
      </div>
    </div>
  );
}
