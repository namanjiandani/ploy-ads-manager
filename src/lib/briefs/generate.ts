// What happens when the user clicks Generate (pause 2, spec §1.5, §4.2
// `generateAds`): the campaign's saved `proposed` briefs (not the tool's
// original input) are checked, set to `approved`, and get one `queued` ad
// each, and starts one image job per ad (spec §5.1).
import "server-only";
import { startAdJobs } from "@/lib/jobs/start";
import { LIMITS } from "@/lib/limits";
import type { createClient } from "@/lib/supabase/server";
import { checkBriefFields } from "./rules";
import { loadBriefContext } from "./write";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * `adIds` as the spec says, plus ads per product and the same in words: the
 * editor can change the set (Remove, Add angle, Retry), so the agent names
 * what was really queued. In testing, with the list alone the model kept an
 * earlier brief failure in mind after a Retry in the editor had fixed it.
 */
export type GenerateOutput = { adIds: string[]; perProduct: { title: string; ads: number }[]; summary: string };
export type GenerateResult = ({ ok: true } & GenerateOutput) | { ok: false; error: string };

/**
 * Image jobs this visitor started since midnight UTC (spec §6.4 daily image
 * limit): each generate, retry or edit is one job. RLS scopes it to them.
 */
export async function imagesUsedToday(supabase: Supabase): Promise<number> {
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);
  const { count, error } = await supabase
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .gte("created_at", midnight.toISOString());
  if (error) throw new Error(`imagesUsedToday: ${error.message}`);
  return count ?? 0;
}

export async function startGeneration(supabase: Supabase, brandId: string, campaignId: string): Promise<GenerateResult> {
  const ctx = await loadBriefContext(supabase, campaignId);
  if (!ctx || ctx.campaign.brandId !== brandId) return { ok: false, error: "That campaign isn't in this brand." };

  const { data: briefs, error } = await supabase
    .from("briefs")
    .select("id, product_id, headline, cta, scene")
    .eq("campaign_id", campaignId)
    .eq("status", "proposed");
  if (error) return { ok: false, error: "We couldn't read the briefs. Try again." };
  if (!briefs?.length) return { ok: false, error: "There are no briefs waiting to be generated." };

  // The editor disables Generate on invalid fields; this is the server's own check.
  const invalid = briefs.filter((b) => Object.keys(checkBriefFields(b, ctx.avoid)).length > 0);
  if (invalid.length) {
    return { ok: false, error: `${invalid.length} brief${invalid.length === 1 ? " needs" : "s need"} fixing before generating.` };
  }

  // Checked before anything is created (spec §4.2).
  const used = await imagesUsedToday(supabase);
  if (used + briefs.length > LIMITS.imagesPerOwnerPerDay) {
    return {
      ok: false,
      error:
        used >= LIMITS.imagesPerOwnerPerDay
          ? `You've hit today's demo limit of ${LIMITS.imagesPerOwnerPerDay} images.`
          : `That's ${briefs.length} images, and only ${LIMITS.imagesPerOwnerPerDay - used} are left in today's demo limit.`,
    };
  }

  const ids = briefs.map((b) => b.id);
  const { error: approveError } = await supabase
    .from("briefs")
    .update({ status: "approved" })
    .in("id", ids)
    .eq("status", "proposed");
  if (approveError) return { ok: false, error: "We couldn't save your approval. Try again." };

  const { data: ads, error: adsError } = await supabase
    .from("ads")
    .insert(briefs.map((b) => ({ campaign_id: campaignId, brief_id: b.id, product_id: b.product_id, status: "queued" as const })))
    .select("id");
  if (adsError || !ads) {
    console.error("[generate] ads insert failed", adsError);
    // Put the briefs back so Generate can be tried again.
    await supabase.from("briefs").update({ status: "proposed" }).in("id", ids);
    return { ok: false, error: "We couldn't create the ads. Try again." };
  }

  const adIds = ads.map((a) => a.id);
  // Awaits only each job route's 202 (spec §5.1). An ad whose job couldn't
  // start is already marked failed with Retry.
  const { failed } = await startAdJobs(supabase, adIds);
  const perProduct = ctx.products
    .map((p) => ({ title: p.title, ads: briefs.filter((b) => b.product_id === p.id).length }))
    .filter((p) => p.ads > 0);
  const counts = perProduct.map((p) => `${p.title} (${p.ads})`).join(", ");
  const notStarted = failed.length ? ` ${failed.length} of them couldn't start and show Retry on their card.` : "";
  const summary = `Started ${adIds.length} ads: ${counts}. They render in the background on the right, about 30-60 seconds each, all at once.${notStarted} This is everything that was generated, read from the briefs as the user left them in the editor (edited, removed, added or retried). Nothing else is pending.`;
  return { ok: true, adIds, perProduct, summary };
}
