// The briefs harness (#226): one case through the real brief code with no
// database. Write cases call `draftBriefs` with the angles `writeBriefs`
// would pick; rewrite cases call `draftRewrite` with the arguments its
// caller passes (run chat, ad chat or the editor's Rewrite). The model under
// test answers with no fallback, so a schema failure counts against it.
import { createHash } from "node:crypto";
import { PROMPT_VERSIONS } from "@/lib/ai/prompt-versions";
import { draftBriefs, draftRewrite, rewriteTask, setAngles, type DraftCall, type RewriteInput } from "@/lib/briefs/draft";
import { BRIEF_INSTRUCTIONS, type BriefDraft } from "@/lib/briefs/prompt";
import type { Angle } from "@/lib/briefs/rules";
import { LIMITS } from "@/lib/limits";
import type { BriefCase, RewriteCase } from "./cases";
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

/** The editor's Rewrite button's fixed feedback (brief-actions.ts `rewriteOneBrief`). */
const FRESH_FEEDBACK = "Write a fresh version of this brief with the same angle: a new headline, CTA and scene.";

/** How each caller calls `rewriteBrief` today. */
export function rewriteArgs(c: RewriteCase): Omit<RewriteInput, "base" | "allowed"> {
  const otherScenes = c.siblings.map((s) => s.scene);
  switch (c.mode) {
    case "revise": // run-session.ts reviseBriefs: the run's other waiting briefs' scenes, any angle
      return { current: c.current, feedback: c.instruction, otherScenes };
    case "regenerate": // jobs/regenerate.ts: the feedback only
      return { current: c.current, feedback: c.instruction };
    case "fresh": // brief-actions.ts rewriteOneBrief
      return { current: c.current, feedback: FRESH_FEEDBACK, lockAngle: true, otherScenes };
  }
}

export async function runCase(c: BriefCase, model: string): Promise<CaseOutput> {
  const { base, allowed, priceLine } = baseFor(c.product, c.run);
  const opts = { model, noFallback: true, quiet: true };
  const t0 = Date.now();
  let run;
  let angles: Angle[];
  if (c.kind === "write") {
    const plan = setAngles(allowed, c.excludeAngles ?? [], c.count ?? LIMITS.briefsPerProduct.default, c.preferredAngles ?? []);
    angles = plan.angles;
    run = await draftBriefs({ ...base, allowedAngles: plan.angles, preferredAngles: plan.required, direction: c.direction, count: plan.count }, opts);
  } else {
    const r = await draftRewrite({ base, allowed, ...rewriteArgs(c) }, opts);
    angles = r.angles;
    run = r;
  }
  const ms = Date.now() - t0;
  const usage = { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };
  let cost = 0;
  let costKnown = false;
  for (const call of run.calls) {
    usage.inputTokens += call.usage?.inputTokens ?? 0;
    usage.outputTokens += call.usage?.outputTokens ?? 0;
    usage.cachedInputTokens += call.usage?.inputTokenDetails?.cacheReadTokens ?? 0;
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
  const sample = rewriteTask({ angle: "feature", headline: "h", cta: "c", show_price: false, scene: "s" }, "f", ["o"]);
  const hash = createHash("sha256").update(BRIEF_INSTRUCTIONS + "\n---\n" + sample).digest("hex").slice(0, 10);
  return `${PROMPT_VERSIONS.briefs} · ${PROMPT_VERSIONS.brief_rewrite} · \`${hash}\``;
}
