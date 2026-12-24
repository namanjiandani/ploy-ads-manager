// POST /api/brands/:brandId/kit/refresh: Brand kit → Refresh from site (spec
// §1.8, R7 D6): what the site says now, per changed field. Saves nothing;
// Apply goes through the `saveKit` action. A route, not a server action:
// Firecrawl and the research model take one to four minutes, and Next runs
// actions one at a time per tab, so everything else in the tab would wait.
// Runs as the visitor, so RLS limits it to their own brand. Every answer is
// a `RefreshResult`, whatever its status.
import { z } from "zod";
import { proposeKitRefresh, type RefreshResult } from "@/lib/research/refresh";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 300;

const answer = (result: RefreshResult, status = 200) => Response.json(result, { status });

export async function POST(_req: Request, ctx: RouteContext<"/api/brands/[brandId]/kit/refresh">) {
  const { brandId } = await ctx.params;
  if (!z.uuid().safeParse(brandId).success) return answer({ ok: false, error: "Brand not found." }, 404);
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return answer({ ok: false, error: "You're not signed in. Reload the page." }, 401);
  try {
    return answer(await proposeKitRefresh(supabase, brandId));
  } catch (error) {
    console.error("[kit] refresh failed", error);
    return answer({ ok: false, error: "We couldn't read the site. Try again in a minute." }, 500);
  }
}
