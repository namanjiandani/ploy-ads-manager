"use server";

// Server actions for the brand kit outside the setup screen (spec §1.8;
// R7 D3, D4). They run as the visitor (server.ts), so RLS limits them to
// their own brand.
import type { Provenance } from "@/lib/brand-kit";
import { z } from "zod";
import { startRegenerate } from "@/lib/jobs/regenerate";
import { proposeKitRefresh, type RefreshResult } from "@/lib/research/refresh";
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
 * `user`, and `kit_updated_at` moves, so ads made before now count as made
 * with an older kit (R7 D4). A draft kit is approved only by the setup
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
    .select("provenance, kit_status")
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
  const { data, error } = await supabase
    .from("brand_kits")
    .update({ ...update, kit_updated_at: now })
    .eq("brand_id", input.brandId)
    .select(KIT_SUMMARY_COLUMNS)
    .single();
  if (error) {
    console.error("[kit] save failed", error);
    return { ok: false, error: "We couldn't save the brand kit. Your edits are still here; try again." };
  }
  return { ok: true, summary: kitSummaryFrom(data), provenance: update.provenance as Provenance };
}

/**
 * Brand kit → Refresh from site (spec §1.8, R7 D6): what the site says now,
 * per changed field. Saves nothing; Apply goes through `saveKit`. Firecrawl
 * and the research model run here, so it takes up to a couple of minutes.
 */
export async function refreshKitFromSite(brandId: string): Promise<RefreshResult> {
  if (!z.uuid().safeParse(brandId).success) return { ok: false, error: "Brand not found." };
  const supabase = await createClient();
  try {
    return await proposeKitRefresh(supabase, brandId);
  } catch (error) {
    console.error("[kit] refresh failed", error);
    return { ok: false, error: "We couldn't read the site. Try again in a minute." };
  }
}

/**
 * Ready, unapproved ads of this brand whose current version predates the
 * kit's last edit (R7 D4). Approved ads are never in the list.
 */
export async function listOlderKitAds(brandId: string): Promise<string[]> {
  const supabase = await createClient();
  const [{ data: kit }, { data: ads }] = await Promise.all([
    supabase.from("brand_kits").select("kit_updated_at").eq("brand_id", brandId).maybeSingle(),
    supabase
      .from("ads")
      .select("id, ad_versions!ads_current_version_id_fkey(created_at)")
      .eq("brand_id", brandId)
      .eq("status", "ready")
      .is("approved_version_id", null)
      // R8 D1: rejected ads aren't offered for regeneration.
      .is("rejected_at", null),
  ]);
  const edited = kit?.kit_updated_at ? Date.parse(kit.kit_updated_at) : null;
  if (!edited) return [];
  return (ads ?? [])
    .filter((a) => a.ad_versions?.created_at && Date.parse(a.ad_versions.created_at) < edited)
    .map((a) => a.id);
}

/** What the regenerate offer sends with each ad: a brief rewrite that keeps the concept. */
const KIT_FEEDBACK =
  "The brand kit was updated. Bring this ad in line with it (voice, default button text, colours) and keep the same concept and scene.";

/**
 * The offer after a kit edit (R7 D4): regenerate every ad that
 * `listOlderKitAds` finds, never automatically. Each goes through the same
 * path as the agent's `regenerateAd`, so approved or updating ads and the
 * daily limit are refused per ad.
 */
export async function regenerateOlderKitAds(
  brandId: string,
): Promise<{ ok: true; started: number; skipped: { adId: string; error: string }[] } | Fail> {
  const supabase = await createClient();
  const ids = await listOlderKitAds(brandId);
  if (!ids.length) return { ok: true, started: 0, skipped: [] };
  const results = await Promise.all(
    ids.map(async (adId) => {
      try {
        return { adId, result: await startRegenerate(supabase, brandId, { adId, feedbackText: KIT_FEEDBACK }) };
      } catch (error) {
        console.error("[kit] regenerate failed", adId, error);
        return { adId, result: { ok: false as const, error: "Starting it failed on our side." } };
      }
    }),
  );
  return {
    ok: true,
    started: results.filter((r) => r.result.ok).length,
    skipped: results.flatMap((r) => (r.result.ok ? [] : [{ adId: r.adId, error: r.result.error }])),
  };
}
