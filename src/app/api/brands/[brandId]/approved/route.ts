// GET /api/brands/:brandId/approved[?ids=a,b]: Download approved on the
// product page and Download (.zip) on the Ads tab (spec §1.6, §1.9). Every
// approved ad of the brand, or only the ids given (the selection, or what the
// filters show). Runs as the visitor, so RLS limits it to their own brand.
// One folder per campaign.
import { z } from "zod";
import { approvedZipResponse, slug, ZIP_AD_SELECT, zipAdFrom } from "@/lib/approved-zip";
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
    .select(ZIP_AD_SELECT)
    .eq("brand_id", brandId)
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
  return approvedZipResponse((ads ?? []).flatMap((a) => zipAdFrom(a) ?? []), `${name}-approved.zip`);
}
