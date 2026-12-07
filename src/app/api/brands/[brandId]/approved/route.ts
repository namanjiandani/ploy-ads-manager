// GET /api/brands/:brandId/approved[?ids=a,b]: the Approved tab's Download
// (spec §1.9, R7 D7). Every approved ad of the brand, or only the ids given
// (the selection, or what the filters show). Runs as the visitor, so RLS
// limits it to their own brand. One folder per campaign.
import { z } from "zod";
import { approvedZipResponse, slug } from "@/lib/approved-zip";
import { createClient } from "@/lib/supabase/server";

const Ids = z.array(z.uuid()).max(300) // ~11 KB of URL, under the platform limit;

export async function GET(req: Request, ctx: RouteContext<"/api/brands/[brandId]/approved">) {
  const { brandId } = await ctx.params;
  const raw = new URL(req.url).searchParams.get("ids");
  const ids = raw ? Ids.safeParse(raw.split(",").filter(Boolean)) : null;
  if (ids && !ids.success) return new Response("Bad ad ids.", { status: 400 });

  const supabase = await createClient();
  const { data: brand } = await supabase.from("brands").select("id, domain, brand_kits(name)").eq("id", brandId).maybeSingle();
  if (!brand) return new Response("Brand not found.", { status: 404 });

  let query = supabase
    .from("ads")
    .select(
      "id, campaigns!inner(name, brand_id), briefs(angle), products(handle), ad_versions!ads_approved_version_id_fkey(image_url, version_no)",
    )
    .eq("campaigns.brand_id", brandId)
    .not("approved_version_id", "is", null)
    .order("approved_at", { ascending: false })
    .order("id");
  if (ids) query = query.in("id", ids.data);
  const { data: ads, error } = await query;
  if (error) {
    console.error("[approved.zip] brand query failed", error);
    return new Response("We couldn't read the approved ads. Try again.", { status: 500 });
  }
  const name = slug(brand.brand_kits?.name ?? brand.domain) || "brand";
  return approvedZipResponse(
    (ads ?? []).flatMap((a) =>
      a.ad_versions
        ? [
            {
              id: a.id,
              folder: slug(a.campaigns.name) || "campaign",
              handle: a.products?.handle ?? null,
              angle: a.briefs?.angle ?? null,
              versionNo: a.ad_versions.version_no,
              imageUrl: a.ad_versions.image_url,
            },
          ]
        : [],
    ),
    `${name}-approved.zip`,
  );
}
