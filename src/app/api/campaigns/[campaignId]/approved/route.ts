// GET /api/campaigns/:campaignId/approved: "Download approved (.zip)" (spec
// §1.6, D2.3). Runs as the visitor (cookies), so RLS limits it to their own
// campaign. Each approved ad's approved version, at full resolution.
import { approvedZipResponse, slug } from "@/lib/approved-zip";
import { createClient } from "@/lib/supabase/server";

export async function GET(_req: Request, ctx: RouteContext<"/api/campaigns/[campaignId]/approved">) {
  const { campaignId } = await ctx.params;
  const supabase = await createClient();
  const { data: campaign } = await supabase.from("campaigns").select("id, name").eq("id", campaignId).maybeSingle();
  if (!campaign) return new Response("Campaign not found.", { status: 404 });

  const { data: ads } = await supabase
    .from("ads")
    .select("id, briefs(angle), products(handle), ad_versions!ads_approved_version_id_fkey(image_url, version_no)")
    .eq("campaign_id", campaignId)
    .not("approved_version_id", "is", null)
    .order("created_at")
    .order("id");
  return approvedZipResponse(
    (ads ?? []).flatMap((a) =>
      a.ad_versions
        ? [{ id: a.id, handle: a.products?.handle ?? null, angle: a.briefs?.angle ?? null, versionNo: a.ad_versions.version_no, imageUrl: a.ad_versions.image_url }]
        : [],
    ),
    `${slug(campaign.name) || "campaign"}-approved.zip`,
  );
}
