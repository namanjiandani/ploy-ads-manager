// GET /api/brands/:brandId/products/:productId/photo: the product's own photo
// that can be an ad as it is, for "Your photo" (spec §1.5d). A route, not an
// action: the first look at a product takes several seconds, and actions run
// one at a time per tab. Runs as the visitor, so RLS limits it to their own.
import { z } from "zod";
import { imagesLeftToday } from "@/lib/jobs/daily-limit";
import { pickOwnPhoto } from "@/lib/product-ads/photo-pick";
import type { OwnPhotoOffer } from "@/lib/product-ads/own-photo-offer";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function GET(_req: Request, ctx: RouteContext<"/api/brands/[brandId]/products/[productId]/photo">) {
  const { brandId, productId } = await ctx.params;
  if (!z.uuid().safeParse(brandId).success || !z.uuid().safeParse(productId).success) return Response.json({ error: "Product not found" }, { status: 404 });
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return Response.json({ error: "Not signed in" }, { status: 401 });
  const { data: product } = await supabase.from("products").select("title, images").eq("id", productId).eq("brand_id", brandId).maybeSingle();
  if (!product) return Response.json({ error: "Product not found" }, { status: 404 });
  // Looking costs money too, so it stops with the day's images.
  if ((await imagesLeftToday(supabase)) < 1) return Response.json({ photo: null } satisfies OwnPhotoOffer);
  try {
    const photo = await pickOwnPhoto(product, brandId);
    return Response.json({ photo: photo && { thumb: photo.thumb, shows: photo.shows } } satisfies OwnPhotoOffer);
  } catch (error) {
    console.error("[own-photo] pick failed", error);
    return Response.json({ error: "Couldn't look at the photos" }, { status: 502 });
  }
}
