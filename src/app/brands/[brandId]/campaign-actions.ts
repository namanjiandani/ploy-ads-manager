"use server";

// Server actions for campaigns (spec §1.5, §2.4, §2.5, §4.2). They run as
// the visitor, so RLS applies. Each answers at once: writing and drawing go
// on in `after()`, within the page's 300 s, and the screen follows the rows
// over Realtime. Writing the campaign brief is awaited, so it is a route
// (`POST /api/campaigns/brief`).
import { after } from "next/server";
import { z } from "zod";
import { loadBrandCampaign } from "./workspace-actions";
import type { BrandCampaign } from "@/lib/brand-live/types";
import { retextBrand } from "@/lib/campaigns/retext";
import { makeStarterCampaigns, resetStarter } from "@/lib/campaigns/starter";
import { BriefInput, RETEXT_FAILED } from "@/lib/campaigns/types";
import { writeCampaignAds, type WriteInput } from "@/lib/campaigns/write";
import { imagesLeftToday, limitMessage } from "@/lib/jobs/daily-limit";
import { startAdJobs } from "@/lib/jobs/start";
import { LIMITS } from "@/lib/limits";
import { usesPictureStyle } from "@/lib/product-ads/templates";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

const id = z.uuid();
const NOT_FOUND = "This campaign wasn't found.";
const TRY_AGAIN = "That didn't work on our side. Try again.";

/**
 * Make 4 ads (spec §1.5b, pause 2): saves the brief as the user left it and
 * starts the ads. Only a brief in `review` moves, so a double click makes one
 * set.
 */
export async function confirmCampaign(campaignId: string, raw: BriefInput): Promise<{ ok: true; campaign: BrandCampaign | null } | { ok: false; error: string }> {
  const parsed = BriefInput.safeParse(raw);
  if (!id.safeParse(campaignId).success) return { ok: false, error: NOT_FOUND };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the brief." };
  const { productIds, goal, ...brief } = parsed.data;
  const supabase = await createClient();
  const { data: campaign } = await supabase.from("campaigns").select("id, brand_id, status, brands(brand_kits(kit_status))").eq("id", campaignId).maybeSingle();
  if (!campaign) return { ok: false, error: NOT_FOUND };
  if (campaign.status !== "review") return { ok: true, campaign: await loadBrandCampaign(campaignId) };
  if (campaign.brands?.brand_kits?.kit_status !== "approved") return { ok: false, error: "Check your brand first." };
  const unique = [...new Set(productIds)];
  const { count } = await supabase.from("products").select("id", { count: "exact", head: true }).eq("brand_id", campaign.brand_id).in("id", unique);
  if (count !== unique.length) return { ok: false, error: "One of those products is no longer in the catalog. Pick again." };
  if ((await imagesLeftToday(supabase)) < 1) return { ok: false, error: limitMessage(0) };

  await supabase.from("campaign_products").delete().eq("campaign_id", campaignId);
  const { error: linkError } = await supabase.from("campaign_products").insert(unique.map((product_id, position) => ({ campaign_id: campaignId, product_id, position })));
  const { data: moved, error } = linkError
    ? { data: null, error: linkError }
    : await supabase
        .from("campaigns")
        .update({ ...brief, goal: goal || null, status: "writing", error: null })
        .eq("id", campaignId)
        .eq("status", "review")
        .select("id");
  if (error) {
    console.error("[campaigns] confirm failed", error);
    return { ok: false, error: TRY_AGAIN };
  }
  if (moved?.length) after(() => writeCampaignAds(supabase, campaignId, { count: LIMITS.adsPerCampaign }));
  return { ok: true, campaign: await loadBrandCampaign(campaignId) };
}

/** Cancel on the campaign brief (spec §1.5b): it never had ads, so it goes. */
export async function discardCampaignBrief(campaignId: string): Promise<void> {
  if (!id.safeParse(campaignId).success) return;
  await (await createClient()).from("campaigns").delete().eq("id", campaignId).eq("status", "review");
}

/** + Add ads (spec §1.5a): 2 more, in angles the campaign hasn't used where it can. A second click while they're written does nothing. */
export async function addAds(campaignId: string, note: string): Promise<Result> {
  return startWriting(campaignId, "live", { count: LIMITS.addAds, note: note.trim().slice(0, 500) || undefined });
}

/** Retry on a campaign whose writing failed, or on a product set some templates are missing from. */
export async function retryCampaign(campaignId: string): Promise<Result> {
  if (!id.safeParse(campaignId).success) return { ok: false, error: NOT_FOUND };
  const { data: c } = await (await createClient()).from("campaigns").select("origin, status, templates, ads(briefs(template))").eq("id", campaignId).maybeSingle();
  if (!c) return { ok: false, error: NOT_FOUND };
  if (c.origin === "product") {
    const templates = c.templates.filter((t) => !c.ads.some((a) => a.briefs?.template === t));
    if (!templates.length || (c.status !== "live" && c.status !== "failed")) return { ok: true };
    return startWriting(campaignId, c.status, { templates });
  }
  return startWriting(campaignId, "failed", { count: LIMITS.adsPerCampaign });
}

async function startWriting(campaignId: string, from: "live" | "failed", input: WriteInput): Promise<Result> {
  if (!id.safeParse(campaignId).success) return { ok: false, error: NOT_FOUND };
  const supabase = await createClient();
  if ((await imagesLeftToday(supabase)) < 1) return { ok: false, error: limitMessage(0) };
  const { data: moved, error } = await supabase
    .from("campaigns")
    .update({ status: "writing", error: null })
    .eq("id", campaignId)
    .eq("status", from)
    .select("id");
  if (error) return { ok: false, error: TRY_AGAIN };
  if (moved.length) after(() => writeCampaignAds(supabase, campaignId, input));
  return { ok: true };
}

/** Try again after no ideas came, or Get ideas on a brand from before R11 (spec §1.5, §5.5). */
export async function getIdeas(brandId: string): Promise<Result> {
  if (!id.safeParse(brandId).success) return { ok: false, error: "Brand not found." };
  const supabase = await createClient();
  const { data: brand } = await supabase.from("brands").select("id, campaigns(id)").eq("id", brandId).eq("campaigns.origin", "suggested").neq("campaigns.status", "failed").maybeSingle();
  if (!brand) return { ok: false, error: "Brand not found." };
  if (brand.campaigns.length) return { ok: true };
  if ((await imagesLeftToday(supabase)) < 1) return { ok: false, error: limitMessage(0) };
  await resetStarter(supabase, brandId);
  after(() => makeStarterCampaigns(supabase, brandId));
  return { ok: true };
}

const Details = z.object({ title: BriefInput.shape.title, description: z.string().trim().max(LIMITS.campaignDescriptionMaxChars) });

/** The title and description, edited in place on the campaign page. */
export async function updateCampaign(campaignId: string, raw: z.infer<typeof Details>): Promise<Result> {
  const parsed = Details.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the text." };
  const { data } = await (await createClient()).from("campaigns").update(parsed.data).eq("id", campaignId).select("id");
  return data?.length ? { ok: true } : { ok: false, error: NOT_FOUND };
}

/** Delete campaign (spec §1.5a): its ads go with it, then their files. Refused while one is written or drawn. */
export async function deleteCampaign(campaignId: string): Promise<Result> {
  if (!id.safeParse(campaignId).success) return { ok: false, error: NOT_FOUND };
  const supabase = await createClient();
  const { data: c } = await supabase.from("campaigns").select("owner_id, status, ads(status, final_path, ad_versions!ad_versions_ad_id_fkey(image_path))").eq("id", campaignId).maybeSingle();
  if (!c) return { ok: false, error: NOT_FOUND };
  if (c.status === "writing" || c.ads.some((a) => a.status !== "ready" && a.status !== "failed")) return { ok: false, error: "An ad is still being drawn. Try again when it's done." };
  const { error } = await supabase.from("campaigns").delete().eq("id", campaignId);
  if (error) {
    console.error("[campaigns] delete failed", error);
    return { ok: false, error: TRY_AGAIN };
  }
  const paths = c.ads.flatMap((a) => [a.final_path, ...a.ad_versions.map((v) => v.image_path)]).filter((p): p is string => !!p && p.startsWith(`${c.owner_id}/`));
  if (paths.length) {
    const { error: removeError } = await createAdminClient().storage.from("ad-images").remove(paths);
    if (removeError) console.error("[campaigns] storage cleanup failed", removeError);
  }
  return { ok: true };
}

// ------------------------------------------------- when the brand changes (§2.5)

/** Undo on "We updated your headlines": every ad goes back to the words it had, and keeps them. */
export async function undoRetext(brandId: string): Promise<Result> {
  if (!id.safeParse(brandId).success) return { ok: false, error: "Brand not found." };
  const supabase = await createClient();
  const { data: ads } = await supabase.from("ads").select("id, text_before").eq("brand_id", brandId).is("approved_version_id", null).not("text_before", "is", null);
  await Promise.all(
    (ads ?? []).map((a) => {
      const before = a.text_before as { headline: string; cta: string };
      return supabase.from("ads").update({ headline: before.headline, cta: before.cta, text_by_user: true, text_before: null }).eq("id", a.id).is("approved_version_id", null).not("text_before", "is", null);
    }),
  );
  return { ok: true };
}

/** The note was read: the old words aren't kept any longer. */
export async function keepRetext(brandId: string): Promise<void> {
  if (!id.safeParse(brandId).success) return;
  await (await createClient()).from("ads").update({ text_before: null }).eq("brand_id", brandId).not("text_before", "is", null);
}

export async function retryRetext(brandId: string): Promise<Result> {
  if (!id.safeParse(brandId).success) return { ok: false, error: "Brand not found." };
  const supabase = await createClient();
  await supabase.from("campaigns").update({ error: null }).eq("brand_id", brandId).eq("status", "live").eq("error", RETEXT_FAILED);
  after(() => retextBrand(supabase, brandId));
  return { ok: true };
}

/**
 * Redraw after a picture style change (spec §2.5): the same scene drawn again
 * in the new style, for every undecided ad drawn before it. Words stay.
 */
export async function redrawOldStyle(brandId: string): Promise<Result> {
  if (!id.safeParse(brandId).success) return { ok: false, error: "Brand not found." };
  const supabase = await createClient();
  const { data: kit } = await supabase.from("brand_kits").select("picture_style_changed_at").eq("brand_id", brandId).maybeSingle();
  const since = kit?.picture_style_changed_at;
  if (!since) return { ok: true };
  const { data: ads } = await supabase
    .from("ads")
    .select("id, briefs(template), ad_versions!ads_current_version_id_fkey!inner(created_at)")
    .eq("brand_id", brandId)
    .eq("status", "ready")
    .is("approved_version_id", null)
    .is("rejected_at", null)
    .lt("ad_versions.created_at", since);
  const ids = (ads ?? []).filter((a) => usesPictureStyle(a.briefs?.template)).map((a) => a.id);
  const left = await imagesLeftToday(supabase);
  if (left < ids.length) return { ok: false, error: limitMessage(left) };
  if (ids.length) {
    const { data: moved } = await supabase
      .from("ads")
      .update({ status: "generating", error: null })
      .in("id", ids)
      .eq("status", "ready")
      .is("approved_version_id", null)
      .is("rejected_at", null)
      .select("id");
    await startAdJobs(supabase, (moved ?? []).map((a) => a.id), "regenerate");
  }
  return keepOldStyle(brandId);
}

/** Keep them: the note goes; later pictures use the new style. */
export async function keepOldStyle(brandId: string): Promise<Result> {
  if (!id.safeParse(brandId).success) return { ok: false, error: "Brand not found." };
  const { error } = await (await createClient()).from("brand_kits").update({ picture_style_changed_at: null }).eq("brand_id", brandId);
  return error ? { ok: false, error: TRY_AGAIN } : { ok: true };
}
