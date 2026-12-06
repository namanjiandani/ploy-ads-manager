// GET /api/campaigns/:campaignId/approved: "Download approved (.zip)" (spec
// §1.6, D2.3). Runs as the visitor (cookies), so RLS limits it to their own
// campaign. Each approved ad's approved version, at full resolution.
import { zipSync } from "fflate";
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
  const approved = (ads ?? []).filter((a) => a.ad_versions);
  if (!approved.length) return new Response("Nothing approved yet.", { status: 404 });

  const files: Record<string, Uint8Array> = {};
  const images = await Promise.all(
    approved.map(async (a) => {
      const res = await fetch(a.ad_versions!.image_url, { cache: "no-store" });
      if (!res.ok) throw new Error(`image ${a.id}: ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    }),
  ).catch((error) => {
    console.error("[approved.zip] fetching images failed", error);
    return null;
  });
  if (!images) return new Response("We couldn't fetch the images. Try again.", { status: 502 });

  approved.forEach((a, i) => {
    const base = [a.products?.handle, a.briefs?.angle, `v${a.ad_versions!.version_no}`].filter(Boolean).join("-");
    let name = `${base}.png`;
    for (let n = 2; files[name]; n++) name = `${base}-${n}.png`;
    files[name] = images[i];
  });
  // PNGs are already compressed: store them as they are (level 0).
  const zip = zipSync(files, { level: 0 });
  return new Response(zip as Uint8Array<ArrayBuffer>, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${slug(campaign.name) || "campaign"}-approved.zip"`,
      "cache-control": "no-store",
    },
  });
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
