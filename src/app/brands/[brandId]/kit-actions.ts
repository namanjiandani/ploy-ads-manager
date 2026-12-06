"use server";

// Server actions for the brand kit outside the setup screen (R7 D3, D4).
// They run as the visitor (server.ts), so RLS limits them to their own brand.
import { KIT_SUMMARY_COLUMNS, kitSummaryFrom, type KitSummary } from "@/lib/kit-summary";
import { createClient } from "@/lib/supabase/server";

/** The kit at a glance, read fresh: after Confirm and after every kit save. */
export async function loadKitSummary(brandId: string): Promise<KitSummary | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("brand_kits").select(KIT_SUMMARY_COLUMNS).eq("brand_id", brandId).maybeSingle();
  return data ? kitSummaryFrom(data) : null;
}
