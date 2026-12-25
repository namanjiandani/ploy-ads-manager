// When the brand's words change (spec §2.5, R11 D3): the headlines and
// buttons of unapproved ads are rewritten to match, one call per campaign.
// Pictures, angles and scenes stay. Runs in `after()`.
import "server-only";
import { Output } from "ai";
import { z } from "zod";
import { AVOID_WARNING } from "@/lib/ads/text";
import { RETEXT_FAILED } from "./types";
import { generateTextWithFallback } from "@/lib/ai/text";
import { copyLint } from "@/lib/briefs/lint";
import { checkBriefFields, findAvoidTerm } from "@/lib/briefs/rules";
import { LIMITS } from "@/lib/limits";
import type { Json } from "@/lib/supabase/database.types";
import { loadCampaignContext, type CampaignContext, type Supabase } from "./context";

const TIMEOUT_MS = 45_000;

type Ad = { id: string; angle: string; product: string; scene: string; headline: string; cta: string; before?: Json };

export async function retextBrand(supabase: Supabase, brandId: string): Promise<void> {
  // Ads still being written may have read the old brand, so wait for them.
  for (let i = 0; i < 110; i++) {
    const { count } = await supabase.from("campaigns").select("id", { count: "exact", head: true }).eq("brand_id", brandId).eq("status", "writing");
    if (!count) break;
    await new Promise((r) => setTimeout(r, 2_000));
  }
  const { data } = await supabase
    .from("ads")
    .select("id, campaign_id, headline, cta, text_by_user, briefs(angle, scene), products(title)")
    .eq("brand_id", brandId)
    .eq("layered", true)
    .is("approved_version_id", null)
    .is("rejected_at", null);
  const byCampaign = new Map<string, Ad[]>();
  const typed: { id: string; headline: string; cta: string; campaign: string }[] = [];
  for (const a of data ?? []) {
    if (!a.campaign_id || !a.briefs) continue;
    const text = { headline: a.headline ?? "", cta: a.cta ?? "" };
    if (a.text_by_user) typed.push({ id: a.id, campaign: a.campaign_id, ...text });
    else byCampaign.set(a.campaign_id, [...(byCampaign.get(a.campaign_id) ?? []), { id: a.id, angle: a.briefs.angle, scene: a.briefs.scene, product: a.products?.title ?? "", ...text }]);
  }
  await Promise.all([...byCampaign].map(([id, ads]) => retextCampaign(supabase, id, ads)));

  // The user's own words are never rewritten; a banned one gets a warning instead.
  if (typed.length) {
    const ctx = await loadCampaignContext(supabase, typed[0].campaign);
    for (const a of typed) {
      const hit = findAvoidTerm(`${a.headline} ${a.cta}`, ctx?.avoid ?? []);
      if (hit) await supabase.from("ads").update({ warning: `${AVOID_WARNING} "${hit}", which is on your Never say list.` }).eq("id", a.id);
    }
  }
}

async function retextCampaign(supabase: Supabase, campaignId: string, ads: Ad[]): Promise<void> {
  const ids = ads.map((a) => a.id);
  // This run's mark. A later brand edit puts its own, and from then on this run changes nothing.
  const mark = new Date().toISOString();
  const { data: marked } = await supabase.from("ads").update({ text_updating_at: mark }).in("id", ids).select("id, headline, cta, text_before");
  // The words as they are now: an earlier rewrite may have landed since they were first read.
  const now = new Map((marked ?? []).map((m) => [m.id, m]));
  ads = ads.flatMap((a) => {
    const m = now.get(a.id);
    return m ? [{ ...a, headline: m.headline ?? "", cta: m.cta ?? "", before: m.text_before }] : [];
  });
  let error: string | null = null;
  try {
    const ctx = await loadCampaignContext(supabase, campaignId);
    if (!ctx) throw new Error("campaign not found");
    const next = await draftTexts(ctx, ads);
    await Promise.all(
      ads.map((a, i) => {
        const t = next[i];
        if (!t || (t.headline === a.headline && t.cta === a.cta)) return null;
        return supabase
          .from("ads")
          .update({ ...t, text_before: a.before ?? ({ headline: a.headline, cta: a.cta } as Json) })
          .eq("id", a.id)
          .eq("text_updating_at", mark)
          .eq("text_by_user", false)
          .is("approved_version_id", null);
      }),
    );
  } catch (e) {
    console.error(`[retext] ${campaignId} failed`, e);
    error = RETEXT_FAILED;
  }
  const { data: mine } = await supabase.from("ads").update({ text_updating_at: null }).in("id", ids).eq("text_updating_at", mark).select("id");
  if (mine?.length) await supabase.from("campaigns").update({ error }).eq("id", campaignId).eq("status", "live");
}

/** One entry per ad, in order; null where the model's text still broke a rule after its one rewrite. */
async function draftTexts(ctx: CampaignContext, ads: Ad[]): Promise<({ headline: string; cta: string } | null)[]> {
  const schema = z.object({
    ads: z
      .array(
        z.object({
          headline: z.string().describe(`At most ${LIMITS.headlineMaxChars} characters`),
          cta: z.string().describe(`At most ${LIMITS.ctaMaxWords} words and ${LIMITS.ctaMaxChars} characters`),
        }),
      )
      .length(ads.length),
  });
  const problems = (d: { headline: string; cta: string }) => [
    ...Object.values(checkBriefFields({ ...d, scene: "-" }, ctx.avoid)),
    ...copyLint(d, { sampleLines: ctx.kit.sampleLines, offer: ctx.campaign.offer }).map((x) => `${x.field} ${x.reason}`),
  ];
  const prompt = [
    [
      "BRAND (as it is now)",
      `Name: ${ctx.kit.name}`,
      ctx.kit.oneLiner && `What it does: ${ctx.kit.oneLiner}`,
      ctx.kit.audience && `Audience: ${ctx.kit.audience}`,
      ctx.kit.voiceAdjectives.length && `Voice: ${ctx.kit.voiceAdjectives.join(", ")}`,
      `Facts the ads may use: ${ctx.kit.proofPoints.join("; ") || "(none)"}`,
      `Never say: ${ctx.avoid.join(", ") || "(nothing listed)"}`,
      ctx.rules.length && `Rules: ${ctx.rules.join("; ")}`,
    ].filter(Boolean).join("\n"),
    `CAMPAIGN\n${ctx.campaign.name}: ${ctx.campaign.about ?? ""}\nOffer: ${ctx.campaign.offer ?? "(none)"}`,
    `ADS\n${ads.map((a, i) => `${i + 1}. [${a.angle}, ${a.product}] headline "${a.headline}", button "${a.cta}". The picture: ${a.scene}`).join("\n")}`,
  ].join("\n\n");
  const call = async (p: string) =>
    (
      await generateTextWithFallback<z.infer<typeof schema>>(
        "briefs",
        { instructions: INSTRUCTIONS, prompt: p, output: Output.object({ schema, name: "ad_texts" }) },
        { timeoutMs: TIMEOUT_MS, trace: { skill: "retext", brandId: ctx.campaign.brandId, campaignId: ctx.campaign.id } },
      )
    ).output.ads.map((a) => ({ headline: a.headline.trim(), cta: a.cta.trim() }));

  let out = await call(prompt);
  const bad = out.flatMap((d, i) => problems(d).map((p) => `- Ad ${i + 1}: ${p}`));
  if (bad.length) out = await call(`${prompt}\n\nYour last answer was ${JSON.stringify(out)}. Fix these and keep the rest:\n${bad.join("\n")}`);
  return out.map((d) => (problems(d).length ? null : d));
}

const INSTRUCTIONS = `The store's owner changed how their brand is described. Update the headline and button of ads that already exist so they fit the brand as it is now.

- Return one entry per ad, in the same order.
- Change only what no longer fits: the voice, the audience, a fact that is gone, a word that is now banned. If an ad still fits, return its words unchanged.
- Keep each ad's angle and message, and keep the words true to its picture.
- Headlines: at most ${LIMITS.headlineMaxChars} characters, concrete, human, readable in half a second. Buttons: at most ${LIMITS.ctaMaxWords} words and ${LIMITS.ctaMaxChars} characters, each different.
- No price, discount, code, stock hype or invented fact.`;
