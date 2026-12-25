// GET /api/ads/:adId/download (spec §1.7): the ad as one PNG. An approved ad
// sends its stored file; any other is rendered now, with the words it has.
// Runs as the visitor, so RLS limits it to their own ads.
import { z } from "zod";
import { slug } from "@/lib/approved-zip";
import { finishedPng, loadFinishable } from "@/lib/ads/finish";
import { fetchStored } from "@/lib/ads/stored-file";
import { createClient } from "@/lib/supabase/server";

export async function GET(_req: Request, ctx: RouteContext<"/api/ads/[adId]/download">) {
  const { adId } = await ctx.params;
  if (!z.uuid().safeParse(adId).success) return new Response("Ad not found.", { status: 404 });
  const ad = await loadFinishable(await createClient(), adId);
  if (!ad?.ad_versions) return new Response("Ad not found.", { status: 404 });
  try {
    const stored = ad.approved_version_id && ad.final_url ? await fetchStored(ad.final_url).catch(() => null) : null;
    const png = stored ? new Uint8Array(stored) : new Uint8Array(await finishedPng(ad));
    const name = [slug(ad.products?.handle ?? ad.products?.title ?? "ad"), ad.briefs?.angle, `v${ad.ad_versions.version_no}`].filter(Boolean).join("-");
    return new Response(png, {
      headers: { "content-type": "image/png", "content-disposition": `attachment; filename="${name}.png"`, "cache-control": "no-store" },
    });
  } catch (error) {
    console.error("[download] failed", error);
    return new Response("We couldn't make the image. Try again.", { status: 502 });
  }
}
