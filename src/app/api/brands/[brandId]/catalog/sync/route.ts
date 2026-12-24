// POST /api/brands/:brandId/catalog/sync: the Products tab's catalog check
// (spec §1.4a). A route, not a server action: it runs by itself when the tab
// opens and can take a while on a large store, and Next runs actions one at a
// time per tab, so as an action it would hold up the ads loading beside it.
// Runs as the visitor, so RLS limits it to their own brand.
import { z } from "zod";
import { syncCatalogIfStale } from "@/lib/store/sync";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 300;

export async function POST(_req: Request, ctx: RouteContext<"/api/brands/[brandId]/catalog/sync">) {
  const { brandId } = await ctx.params;
  if (!z.uuid().safeParse(brandId).success) return Response.json({ error: "Brand not found" }, { status: 404 });
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return Response.json({ error: "Not signed in" }, { status: 401 });

  const result = await syncCatalogIfStale(supabase, brandId);
  return result ? Response.json(result) : Response.json({ error: "Brand not found" }, { status: 404 });
}
