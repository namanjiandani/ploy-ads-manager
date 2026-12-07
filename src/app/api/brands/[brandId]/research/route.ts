// POST /api/brands/[brandId]/research (spec §5.4, R10 D3): research runs
// from its own route, not inside a chat turn. The workspace sends this
// whenever it shows a `researching` brand, and after Retry; the claim makes
// repeats (a reload, two tabs) harmless. Runs as the visitor, so RLS applies.
import { claimAndRunResearch } from "@/lib/research/start";
import { createClient } from "@/lib/supabase/server";

// Research takes about 60-90 s and runs inside after(), within this budget.
export const maxDuration = 300;

export async function POST(_req: Request, ctx: RouteContext<"/api/brands/[brandId]/research">) {
  const { brandId } = await ctx.params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return Response.json({ error: "Not signed in" }, { status: 401 });

  const result = await claimAndRunResearch(supabase, brandId);
  if (result.error) return Response.json({ error: "Claim failed" }, { status: 500 });
  return Response.json({ claimed: result.claimed }, { status: result.claimed ? 202 : 200 });
}
