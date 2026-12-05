"use server";

import { loadChat } from "@/lib/chat/store";
import type { ChatUIMessage } from "@/lib/chat/tools";
import { isResearchStale } from "@/lib/research/steps";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

/**
 * Retry (spec §1.3): put a failed or stuck brand back to "research pending".
 * The client then sends a chat message, and the chat route starts research
 * again because the brand is pending.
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
    .update({ research_status: "researching", research_step: "detect", research_error: null, research_warnings: [] })
    .eq("id", brandId)
    .eq("research_status", brand.research_status);
  return error ? { ok: false, error: "Couldn't restart research. Try again." } : { ok: true };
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

/** The saved chat, for when research finished while this tab wasn't streaming it. */
export async function loadMessages(brandId: string): Promise<ChatUIMessage[]> {
  const supabase = await createClient();
  return (await loadChat(supabase, brandId))?.messages ?? [];
}
