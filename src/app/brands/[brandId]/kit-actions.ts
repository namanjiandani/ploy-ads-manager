"use server";

// Server actions for the brand kit outside the setup screen (spec §1.8;
// R7 D3, D4). They run as the visitor (server.ts), so RLS limits them to
// their own brand.
import type { Provenance } from "@/lib/brand-kit";
import { applyBrandChange, brandChange } from "@/lib/campaigns/brand-change";
import { KIT_SUMMARY_COLUMNS, kitSummaryFrom, type KitSummary } from "@/lib/kit-summary";
import { kitDraftFrom, kitUpdate } from "@/lib/setup/kit-draft";
import { SaveKitInput, type KitDraft } from "@/lib/setup/types";
import { createClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string };

/** The kit at a glance, read fresh: after Confirm and after every kit save. */
export async function loadKitSummary(brandId: string): Promise<KitSummary | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("brand_kits").select(KIT_SUMMARY_COLUMNS).eq("brand_id", brandId).maybeSingle();
  return data ? kitSummaryFrom(data) : null;
}

/** Everything the Brand kit tab shows: the editable kit and each field's provenance. */
export async function loadKit(
  brandId: string,
): Promise<{ ok: true; kit: KitDraft; provenance: Provenance; summary: KitSummary } | Fail> {
  const supabase = await createClient();
  const { data } = await supabase.from("brand_kits").select("*").eq("brand_id", brandId).maybeSingle();
  if (!data) return { ok: false, error: "We couldn't load the brand kit." };
  return {
    ok: true,
    kit: kitDraftFrom(data),
    provenance: (data.provenance ?? {}) as Provenance,
    summary: kitSummaryFrom(data),
  };
}

/**
 * Save an edit to an approved kit (spec §1.8). Edited fields get provenance
 * `user`. What the edit means for ads already made is `applyBrandChange`
 * (spec §2.5). A draft kit is approved only by the setup
 * screen's Confirm.
 */
export async function saveKit(
  raw: SaveKitInput,
): Promise<{ ok: true; summary: KitSummary; provenance: Provenance } | Fail> {
  const parsed = SaveKitInput.safeParse(raw);
  if (!parsed.success) {
    console.error("[kit] invalid save input", parsed.error.issues);
    return { ok: false, error: "Some fields aren't valid. Check the highlighted ones." };
  }
  const input = parsed.data;
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("brand_kits")
    .select("*")
    .eq("brand_id", input.brandId)
    .maybeSingle();
  if (!current) return { ok: false, error: "Brand not found." };
  if (current.kit_status !== "approved") return { ok: false, error: "Confirm your brand on the setup screen first." };

  // R7 D6: the site never overwrites a field the user edited, whatever the
  // client sends.
  const provenance = (current.provenance ?? {}) as Provenance;
  if (input.refreshed.some((f) => provenance[f]?.source === "user" || input.edited.includes(f))) {
    return { ok: false, error: "A field you edited can't be replaced from the site." };
  }

  const now = new Date().toISOString();
  const update = kitUpdate(input.kit, provenance, input.edited, now, input.refreshed, input.cites);
  const change = brandChange(kitDraftFrom(current), input.kit);
  const { data, error } = await supabase
    .from("brand_kits")
    .update({ ...update, kit_updated_at: now, ...(change.style ? { picture_style_changed_at: now } : {}) })
    .eq("brand_id", input.brandId)
    .select(KIT_SUMMARY_COLUMNS)
    .single();
  if (error) {
    console.error("[kit] save failed", error);
    return { ok: false, error: "We couldn't save the brand kit. Your edits are still here; try again." };
  }
  await applyBrandChange(supabase, input.brandId, change);
  return { ok: true, summary: kitSummaryFrom(data), provenance: update.provenance as Provenance };
}
