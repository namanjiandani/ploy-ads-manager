// The first campaigns (spec §5.5, R11 D2): three ideas with four ads each,
// made once per brand while the user checks it. The last step of research,
// or of Looks good when the brand was filled in by hand. Runs in `after()`.
import "server-only";
import { ensureAdFont } from "@/lib/ads/font";
import type { SuggestedProduct } from "@/lib/brand-kit";
import { imagesLeftToday, limitMessage } from "@/lib/jobs/daily-limit";
import { LIMITS } from "@/lib/limits";
import { draftStarterIdeas, type StarterIdea } from "./brief";
import { loadBrandContext, type Supabase } from "./context";
import { shareImages } from "./plan";
import { writeCampaignAds } from "./write";

/** Claims the brand with a conditional update, so a reload or a second tab never makes a second set. */
export async function makeStarterCampaigns(supabase: Supabase, brandId: string): Promise<void> {
  const { data: claimed } = await supabase
    .from("brands")
    .update({ starter_claimed_at: new Date().toISOString() })
    .eq("id", brandId)
    .is("starter_claimed_at", null)
    .select("id");
  if (!claimed?.length) return;

  // The text layer's font is ready before the first ad is.
  const font = ensureAdFont(brandId).catch((error) => console.error("[starter] font failed", error));
  try {
    const ideas = await starterIdeas(supabase, brandId);
    if (!ideas.length) throw new Error("no ideas");
    const { data: rows, error } = await supabase
      .from("campaigns")
      .insert(ideas.map((idea, i) => ({ brand_id: brandId, origin: "suggested", status: "writing" as const, title: idea.title, description: idea.description, position: i + 1 })))
      .select("id, position");
    if (error || !rows) throw new Error(`campaigns insert: ${error?.message}`);
    const campaigns = [...rows].sort((a, b) => a.position! - b.position!);
    const { error: linkError } = await supabase
      .from("campaign_products")
      .insert(campaigns.map((c, i) => ({ campaign_id: c.id, product_id: ideas[i].productId })));
    if (linkError) throw new Error(`campaign_products insert: ${linkError.message}`);

    const left = await imagesLeftToday(supabase);
    const counts = shareImages(left, campaigns.length, LIMITS.adsPerCampaign);
    await Promise.all(
      campaigns.map((c, i) =>
        counts[i]
          ? writeCampaignAds(supabase, c.id, { count: counts[i] })
          : supabase.from("campaigns").update({ status: "live", error: limitMessage(0) }).eq("id", c.id),
      ),
    );
  } catch (error) {
    console.error(`[starter] ${brandId} failed`, error);
    const { data: failed } = await supabase
      .from("campaigns")
      .update({ status: "failed", error: "We couldn't write these ads." })
      .eq("brand_id", brandId)
      .eq("origin", "suggested")
      .eq("status", "writing")
      .select("id");
    // No ideas at all: free the claim, and Campaigns offers Try again.
    if (!failed?.length) await supabase.from("brands").update({ starter_claimed_at: null }).eq("id", brandId);
  }
  await font;
}

/** Try again, or Get ideas on a brand from before R11 (spec §1.5): drops suggested campaigns with no ads and frees the claim. */
export async function resetStarter(supabase: Supabase, brandId: string): Promise<void> {
  const { data: failed } = await supabase.from("campaigns").delete().eq("brand_id", brandId).eq("origin", "suggested").eq("status", "failed").select("id");
  const free = supabase.from("brands").update({ starter_claimed_at: null }).eq("id", brandId);
  // A recent claim with nothing failed is another tab still thinking up its ideas: leave it.
  await (failed?.length ? free : free.lt("starter_claimed_at", new Date(Date.now() - LIMITS.campaign.writingStaleMs).toISOString()));
}

/** Research's picks with their titles; without them, the campaign brief model's own three. */
async function starterIdeas(supabase: Supabase, brandId: string): Promise<StarterIdea[]> {
  const { data: kit } = await supabase.from("brand_kits").select("sources").eq("brand_id", brandId).maybeSingle();
  const picks = (kit?.sources as { suggested_products?: SuggestedProduct[] | null } | null)?.suggested_products ?? [];
  const ready = picks.flatMap((p) => (p.title && p.description ? [{ productId: p.product_id, title: p.title, description: p.description }] : []));
  if (ready.length >= LIMITS.starterCampaigns) return ready.slice(0, LIMITS.starterCampaigns);
  const brand = await loadBrandContext(supabase, brandId);
  return brand ? draftStarterIdeas(supabase, brandId, brand) : [];
}
