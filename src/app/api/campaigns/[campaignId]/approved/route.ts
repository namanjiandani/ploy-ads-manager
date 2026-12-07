// GET /api/campaigns/:campaignId/approved: "Download approved (.zip)" (spec
// §1.6, D2.3). Runs as the visitor (cookies), so RLS limits it to their own
// campaign. Each approved ad's approved version, at full resolution.
import { approvedZipResponse, slug, ZIP_AD_SELECT, zipAdFrom } from "@/lib/approved-zip";
import { createClient } from "@/lib/supabase/server";

export async function GET(_req: Request, ctx: RouteContext<"/api/campaigns/[campaignId]/approved">) {
  const { campaignId } = await ctx.params;
  const supabase = await createClient();
  const { data: campaign } = await supabase.from("campaigns").select("id, name").eq("id", campaignId).maybeSingle();
  if (!campaign) return new Response("Campaign not found.", { status: 404 });

  const { data: ads, error } = await supabase
    .from("ads")
    .select(ZIP_AD_SELECT)
    .eq("campaign_id", campaignId)
    .not("approved_version_id", "is", null)
    .order("product_id")
    .order("created_at")
    .order("id");
  if (error) {
    console.error("[approved.zip] campaign query failed", error);
    return new Response("We couldn't read the approved ads. Try again.", { status: 500 });
  }
  return approvedZipResponse(
    (ads ?? []).flatMap((a) => zipAdFrom(a, false) ?? []),
    `${slug(campaign.name) || "campaign"}-approved.zip`,
  );
}
