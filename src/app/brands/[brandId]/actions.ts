"use server";

import { z } from "zod";
import { claimAndRunResearch } from "@/lib/research/start";
import { isResearchStale } from "@/lib/research/steps";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

const COULD_NOT_START = "We couldn't start research. Try again.";

/**
 * Retry (spec §1.3): put a failed or stuck brand back to "research pending",
 * clear its claim and start research (§5.4), all in one call, so closing the
 * tab right after the click doesn't leave the brand waiting.
 */
export async function retryResearch(brandId: string): Promise<Result> {
  const supabase = await createClient();
  const { data: brand } = await supabase
    .from("brands")
    .select("research_status, updated_at")
    .eq("id", brandId)
    .maybeSingle();
  if (!brand) return { ok: false, error: "Brand not found." };
  const retryable = brand.research_status === "research_failed" || isResearchStale(brand);
  if (!retryable) return { ok: false, error: "Research isn't in a state that can be retried." };

  const { error } = await supabase
    .from("brands")
    .update({ research_status: "researching", research_step: "detect", research_error: null, research_warnings: [], research_claimed_at: null })
    .eq("id", brandId)
    .eq("research_status", brand.research_status);
  if (error) return { ok: false, error: COULD_NOT_START };
  const started = await claimAndRunResearch(supabase, brandId);
  return started.error ? { ok: false, error: COULD_NOT_START } : { ok: true };
}

/**
 * The research panel opened on a `researching` brand (spec §5.4): start the
 * run if it never started. The claim makes a repeat (a reload, two tabs) a
 * no-op. A run that died later on is left for Retry.
 */
export async function resumeResearch(brandId: string): Promise<Result> {
  if (!z.uuid().safeParse(brandId).success) return { ok: false, error: "Brand not found." };
  const { error } = await claimAndRunResearch(await createClient(), brandId);
  return error ? { ok: false, error: COULD_NOT_START } : { ok: true };
}

/**
 * "Fill it in myself" (spec §1.3): the research model failed twice, so skip
 * to the setup screen with the inferred fields empty. What was scraped
 * (catalog, logo, colours, fonts) is already saved.
 */
export async function fillInMyself(brandId: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("brands")
    .update({ research_status: "needs_confirmation", research_error: null })
    .eq("id", brandId)
    .eq("research_status", "research_failed");
  return error ? { ok: false, error: "Couldn't open the setup screen. Try again." } : { ok: true };
}
