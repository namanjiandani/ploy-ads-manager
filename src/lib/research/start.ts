// Starting research (spec §5.4, R10 D3): claim the run, then drain
// `runResearch` inside `after()`, so it finishes even when the tab closes.
// Used by three server actions: `startBrand` (right after it creates the
// brand), `retryResearch` and `resumeResearch` (the research panel on open).
// Each one's page sets `maxDuration = 300`, which is the budget here.
import "server-only";
import { after } from "next/server";
import type { createClient } from "@/lib/supabase/server";
import { makeStarterCampaigns } from "@/lib/campaigns/starter";
import { runResearch } from "./run";
import { RESEARCH_STALE_MS } from "./steps";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Claims research for a brand whose run hasn't started (still on `detect`,
 * with no claim, or one older than the stale window, whose instance died) and
 * schedules it. A repeat claims nothing and returns `claimed: false`. So does
 * a run that died later on: `runResearch` can't pick it up, and claiming it
 * would move `updated_at` and hide the panel's Retry for 5 more minutes.
 */
export async function claimAndRunResearch(supabase: Supabase, brandId: string): Promise<{ claimed: boolean; error?: string }> {
  const staleBefore = new Date(Date.now() - RESEARCH_STALE_MS).toISOString();
  const { data: claimed, error } = await supabase
    .from("brands")
    .update({ research_claimed_at: new Date().toISOString() })
    .eq("id", brandId)
    .eq("research_status", "researching")
    .eq("research_step", "detect")
    .or(`research_claimed_at.is.null,research_claimed_at.lt.${staleBefore}`)
    .select("id");
  if (error) {
    console.error("[research] claim failed", error);
    return { claimed: false, error: error.message };
  }
  if (!claimed?.length) return { claimed: false };

  // Each step writes brands.research_step, which the checklist follows over
  // Realtime; the generator's progress snapshots are discarded here.
  after(async () => {
    try {
      for await (const progress of runResearch(supabase, brandId)) {
        if (progress.status === "failed") console.warn(`[research] ${brandId}: ${progress.reason}`);
        // The first campaigns are made while the user checks the brand (spec §5.5).
        if (progress.status === "done") await makeStarterCampaigns(supabase, brandId);
      }
    } catch (error) {
      console.error("[research] run failed", error);
    }
  });
  return { claimed: true };
}
