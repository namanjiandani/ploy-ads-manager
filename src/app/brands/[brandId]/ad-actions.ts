"use server";

// Server actions of the ads library (spec §1.6). They run as the visitor, so
// RLS applies.
import { imagesUsedToday } from "@/lib/briefs/generate";
import type { CampaignSummary, LibraryAd, LibraryData } from "@/lib/jobs/library-types";
import { startAdJobs, startJobs, type JobInput } from "@/lib/jobs/start";
import { sweepStaleJobs } from "@/lib/jobs/sweep";
import { LIMITS } from "@/lib/limits";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };

/**
 * The open campaign (or, with no id or an id that isn't this brand's, the
 * newest) with its products and ads. Runs the stale sweep first (spec §5.3:
 * "when a campaign page loads"), so a job lost to a crash shows as failed
 * with Retry instead of drawing forever.
 */
export async function loadAdsLibrary(brandId: string, campaignId: string | null = null): Promise<LibraryData | null> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const owner = claims?.claims.sub;
  if (!owner) return null;
  await sweepStaleJobs(supabase, owner);

  const columns =
    "id, name, goal, offer, campaign_products(position, product_id, removed_at, products(title, images)), briefs(product_id, status, angle)" as const;
  // The newest active campaign; an archived one only when all are (R7 D8).
  const latest = () =>
    supabase
      .from("campaigns")
      .select(columns)
      .eq("brand_id", brandId)
      .order("archived_at", { ascending: false, nullsFirst: true })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
  const { data: open } = campaignId
    ? await supabase.from("campaigns").select(columns).eq("brand_id", brandId).eq("id", campaignId).maybeSingle()
    : { data: null };
  const data = open ?? (await latest()).data;
  if (!data) return null;

  const { data: ads } = await supabase
    .from("ads")
    .select(`${AD_COLUMNS}, briefs(angle, headline, cta), ad_versions!ads_current_version_id_fkey(image_url, created_at)`)
    .eq("campaign_id", data.id)
    .order("created_at")
    .order("id");

  return {
    campaign: {
      id: data.id,
      name: data.name,
      goal: data.goal,
      offer: (data.offer as { text?: string } | null)?.text ?? null,
    },
    products: [...data.campaign_products]
      .sort((a, b) => a.position - b.position)
      .map((cp) => ({
        id: cp.product_id,
        title: cp.products?.title ?? "",
        image: cp.products ? packshotUrl(cp.products.images) : null,
        proposedBriefs: data.briefs.filter((b) => b.product_id === cp.product_id && b.status === "proposed").length,
        removedAt: cp.removed_at,
      })),
    ads: (ads ?? []).map((a) => ({
      id: a.id,
      product_id: a.product_id,
      status: a.status,
      status_changed_at: a.status_changed_at,
      current_version_id: a.current_version_id,
      approved_version_id: a.approved_version_id,
      rejected_at: a.rejected_at,
      warning: a.warning,
      error: a.error,
      angle: a.briefs?.angle ?? null,
      headline: a.briefs?.headline ?? null,
      image_url: a.ad_versions?.image_url ?? null,
      version_created_at: a.ad_versions?.created_at ?? null,
    })),
  };
}

/**
 * The brand's campaigns for the switcher (spec §1.1), newest first, with
 * their ad counts. Read when the workspace changes and each time the
 * switcher opens, so counts stay current.
 */
export async function loadCampaignList(brandId: string): Promise<CampaignSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("campaigns")
    .select("id, name, created_at, archived_at, ads(status, approved_version_id, rejected_at), briefs(status)")
    .eq("brand_id", brandId)
    .order("created_at", { ascending: false });
  if (error) console.error("[ads] campaign list failed", error);
  return (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    ads: c.ads.length,
    approved: c.ads.filter((a) => a.approved_version_id).length,
    running: c.ads.filter((a) => a.status === "queued" || a.status === "generating" || a.status === "checking_text").length,
    toReview: c.ads.filter((a) => !a.approved_version_id && !a.rejected_at).length,
    waiting: c.briefs.filter((b) => b.status === "proposed").length,
    archived: !!c.archived_at,
  }));
}

/**
 * Archive or Unarchive a campaign (spec §2.4, R7 D8). Archiving only moves it
 * out of the switcher's main list and the Home links; its ads, approved ones
 * included, stay where they are.
 */
export async function setCampaignArchived(campaignId: string, archived: boolean): Promise<Result> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("campaigns")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", campaignId)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("[campaigns] archive failed", error);
    return { ok: false, error: "We couldn't change that campaign. Try again." };
  }
  return { ok: true };
}

const AD_COLUMNS = "id, product_id, status, status_changed_at, current_version_id, approved_version_id, rejected_at, warning, error" as const;

/** One ad's row as the library shows it, e.g. after a Realtime event for an ad this tab hasn't seen. */
export async function loadLibraryAd(adId: string): Promise<LibraryAd | null> {
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("ads")
    .select(`${AD_COLUMNS}, briefs(angle, headline), ad_versions!ads_current_version_id_fkey(image_url, created_at)`)
    .eq("id", adId)
    .maybeSingle();
  if (!a) return null;
  return {
    id: a.id,
    product_id: a.product_id,
    status: a.status,
    status_changed_at: a.status_changed_at,
    current_version_id: a.current_version_id,
    approved_version_id: a.approved_version_id,
    rejected_at: a.rejected_at,
    warning: a.warning,
    error: a.error,
    angle: a.briefs?.angle ?? null,
    headline: a.briefs?.headline ?? null,
    image_url: a.ad_versions?.image_url ?? null,
    version_created_at: a.ad_versions?.created_at ?? null,
  };
}

/**
 * Retry on a failed card (spec §1.6, §4.4): a fresh job with a fresh time
 * budget. A failed first draw starts a new generate from the brief as it is
 * now; a failed later job (an edit, E7) reruns that job's kind and input.
 */
export async function retryAd(adId: string): Promise<Result> {
  const supabase = await createClient();
  const { data: ad } = await supabase.from("ads").select("id, status, current_version_id, rejected_at").eq("id", adId).maybeSingle();
  if (!ad) return { ok: false, error: "Ad not found." };
  if (ad.rejected_at) return { ok: false, error: "This ad is rejected. Restore it first." };
  if (ad.status !== "failed") return { ok: false, error: "This ad isn't failed." };

  const used = await imagesUsedToday(supabase);
  if (used >= LIMITS.imagesPerOwnerPerDay) {
    return { ok: false, error: `You've hit today's demo limit of ${LIMITS.imagesPerOwnerPerDay} images.` };
  }

  // Back to "Waiting…" for a first draw; an ad with an image keeps showing it.
  const { data: moved } = await supabase
    .from("ads")
    .update(ad.current_version_id ? { error: null } : { status: "queued", error: null })
    .eq("id", adId)
    .eq("status", "failed")
    .select("id");
  if (!moved?.length) return { ok: false, error: "This ad is already being retried." };

  const { data: lastJob } = await supabase
    .from("jobs")
    .select("kind, input")
    .eq("ad_id", adId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { failed } =
    // A later job (an edit, or a regenerate with its rewritten brief, E8)
    // reruns as it was; a failed first draw starts from the brief as it is now.
    lastJob && lastJob.kind !== "generate"
      ? await startJobs(supabase, [{ ad_id: adId, kind: lastJob.kind, input: lastJob.input as unknown as JobInput }])
      : await startAdJobs(supabase, [adId]);
  return failed.length ? { ok: false, error: "We couldn't start the retry. Try again." } : { ok: true };
}

/**
 * Dismiss on a failed edit (spec §1.6): the previous image stays current
 * and the card goes back to ready.
 */
export async function dismissAdError(adId: string): Promise<Result> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("ads")
    .update({ status: "ready", error: null })
    .eq("id", adId)
    .eq("status", "failed")
    .not("current_version_id", "is", null)
    .select("id");
  return data?.length ? { ok: true } : { ok: false, error: "Nothing to dismiss." };
}

function packshotUrl(images: Json): string | null {
  if (!Array.isArray(images)) return null;
  const list = images as { url?: string; kind?: string }[];
  return (list.find((i) => i?.kind === "packshot") ?? list[0])?.url ?? null;
}
