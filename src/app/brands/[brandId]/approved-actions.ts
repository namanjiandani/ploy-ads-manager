"use server";

// The Approved tab (spec §1.9, R7 D7): every approved ad of the brand.
// Runs as the visitor, so RLS limits it to their own brand.
import type { ApprovedAd } from "@/lib/jobs/library-types";
import { createClient } from "@/lib/supabase/server";

/** Newest approval first, across every campaign (archived ones too). */
export async function loadApprovedAds(brandId: string): Promise<ApprovedAd[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ads")
    .select(
      `id, product_id, status, status_changed_at, current_version_id, approved_version_id, warning, error, approved_at,
       campaigns!inner(id, name, archived_at, brand_id), products(title), briefs(angle, headline),
       current:ad_versions!ads_current_version_id_fkey(image_url, created_at),
       approved:ad_versions!ads_approved_version_id_fkey(image_url, version_no)`,
    )
    .eq("campaigns.brand_id", brandId)
    .not("approved_version_id", "is", null)
    .order("approved_at", { ascending: false })
    .order("id");
  if (error) {
    console.error("[approved] load failed", error);
    return null;
  }
  return data.map((a) => ({
    id: a.id,
    product_id: a.product_id,
    status: a.status,
    status_changed_at: a.status_changed_at,
    current_version_id: a.current_version_id,
    approved_version_id: a.approved_version_id,
    rejected_at: null,
    warning: a.warning,
    error: a.error,
    angle: a.briefs?.angle ?? null,
    headline: a.briefs?.headline ?? null,
    // The card shows what was approved (spec §1.9), which is also the current
    // version while the ad stays approved.
    image_url: a.approved?.image_url ?? a.current?.image_url ?? null,
    version_created_at: a.current?.created_at ?? null,
    approved_at: a.approved_at,
    approved_version_no: a.approved?.version_no ?? null,
    campaign: { id: a.campaigns.id, name: a.campaigns.name, archived: !!a.campaigns.archived_at },
    product_title: a.products?.title ?? "",
  }));
}
