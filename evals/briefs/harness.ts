// The briefs harness (#226): one case through the real brief code with no
// database. Write cases call `draftBriefs` with the angles `planAds` gives a
// campaign with one product, as `writeCampaignAds` does; rewrite cases call
// `draftRewrite` as the ad chat's `regenerateAd` does. The model under test
// answers with no fallback, so a schema failure counts against it.
import { createHash } from "node:crypto";
import { PROMPT_VERSIONS } from "@/lib/ai/prompt-versions";
import { draftBriefs, draftRewrite, type DraftCall } from "@/lib/briefs/draft";
import { rewriteTask } from "@/lib/briefs/lint";
import { BRIEF_INSTRUCTIONS, type BriefDraft } from "@/lib/briefs/prompt";
import type { Angle } from "@/lib/briefs/rules";
import { planAds, type AdPlan } from "@/lib/campaigns/plan";
import { LIMITS } from "@/lib/limits";
import type { BriefCase } from "./cases";
import { baseFor } from "./fixtures";

export type CaseOutput = {
  drafts: BriefDraft[];
  firstDrafts: BriefDraft[];
  /** What the production checks found in the first answer (the repair's trigger). */
  firstProblems: string[];
  repairFailed: boolean;
  /** The angles the call allowed. */
  angles: Angle[];
  /** The model that wrote `drafts`. */
  model: string;
  calls: DraftCall[];
  /** Wall time of the whole write or rewrite, repair included. */
  ms: number;
  usage: { inputTokens: number; outputTokens: number; cachedInputTokens: number };
  cost: number | null;
  /** The price line the product has (null: no price). */
  priceLine: string | null;
  /** The full prompt (first call), for the report and the judges. */
  prompt: string;
};

/** The one call `writeCampaignAds` makes for a campaign with one product. */
export function onePlan(allowed: Angle[], count: number = LIMITS.adsPerCampaign, used: Angle[] = []): AdPlan {
  const plans = planAds({ products: 1, count, allowed, used });
  if (plans.length !== 1) throw new Error(`${count} ads need ${plans.length} calls; a case is one call`);
  return plans[0];
}

export async function runCase(c: BriefCase, model: string): Promise<CaseOutput> {
  const { base, allowed, priceLine } = baseFor(c.product, c.campaign);
  const opts = { model, noFallback: true, quiet: true };
  const t0 = Date.now();
  let run;
  let angles: Angle[];
  if (c.kind === "write") {
    const plan = onePlan(allowed, c.count, c.existing?.map((e) => e.angle));
    angles = plan.angles;
    run = await draftBriefs({ ...base, allowedAngles: plan.angles, preferredAngles: plan.required, direction: c.direction, existing: c.existing, count: plan.count }, opts);
  } else {
    angles = [c.current.angle];
    const siblings = c.siblings.map(({ angle, scene }) => ({ angle, scene }));
    run = await draftRewrite({ base, current: c.current, mode: "regenerate", feedback: c.instruction, direction: c.direction ?? null, siblings }, opts);
  }
  const ms = Date.now() - t0;
  const usage = { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };
  let cost = 0;
  let costKnown = false;
  for (const call of run.calls) {
    usage.inputTokens += call.usage?.inputTokens ?? 0;
    usage.outputTokens += call.usage?.outputTokens ?? 0;
    usage.cachedInputTokens += call.usage?.cachedInputTokens ?? 0;
    if (call.costUsd != null) {
      cost += call.costUsd;
      costKnown = true;
    }
  }
  return {
    drafts: run.drafts,
    firstDrafts: run.firstDrafts,
    firstProblems: run.firstProblems,
    repairFailed: run.repairFailed,
    angles,
    model: run.model,
    calls: run.calls,
    ms,
    usage,
    cost: costKnown ? cost : null,
    priceLine,
    prompt: run.prompt,
  };
}

/** Which prompt a run measured: the versions plus a hash of the instructions and the rewrite task. */
export function promptId(): string {
  const cur = { angle: "feature" as const, headline: "h", cta: "c", show_price: false, scene: "s" };
  const sample = (["regenerate", "photo"] as const).map((m) => rewriteTask(cur, m, "f", [{ angle: "gift", scene: "o" }])).join("\n");
  const hash = createHash("sha256").update(BRIEF_INSTRUCTIONS + "\n---\n" + sample).digest("hex").slice(0, 10);
  return `${PROMPT_VERSIONS.briefs} · ${PROMPT_VERSIONS.brief_rewrite} · \`${hash}\``;
}
