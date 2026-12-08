// The model side of brief writing and rewriting, with no database (#226):
// the exact prompt, schema, code checks and one-rewrite repair that
// `writeBriefs` (write.ts) and `rewriteBrief` (rewrite.ts) run. Those two
// load the context and save the result; the offline eval (evals/briefs)
// calls these helpers directly on frozen fixtures, so it measures what ships.
import "server-only";
import { Output, type LanguageModelUsage } from "ai";
import type { AiTrace } from "@/lib/ai/calls";
import { generateTextWithFallback, TextCallError, type TextAttempt } from "@/lib/ai/text";
import { briefPrompt, briefsSchema, BRIEF_INSTRUCTIONS, rewritePrompt, type BriefDraft, type BriefPromptInput, type BriefsOutput } from "./prompt";
import { checkBriefFields, scenesTooSimilar, type Angle } from "./rules";

// Astra writes a product's briefs in about 5-12 s (S3).
const PRIMARY_TIMEOUT_MS = 60_000;
const FALLBACK_TIMEOUT_MS = 45_000;

export type DraftOptions = {
  /** `ai_calls` telemetry; the eval leaves it out (no database). */
  trace?: AiTrace;
  /** Eval only: the model under test instead of `MODELS.briefs`, with no fallback. */
  model?: string;
  noFallback?: boolean;
  /** Names the product in the log lines. */
  label?: string;
  /** Eval only: no console lines. */
  quiet?: boolean;
};

/** One model call, as the eval reports it. */
export type DraftCall = { attempts: TextAttempt[]; model: string; costUsd: number | null; usage: LanguageModelUsage | null };

export type DraftRun = {
  /** The briefs to keep: the rewrite's if there was one and it answered, else the first answer's. */
  drafts: BriefDraft[];
  /** The model that wrote `drafts`. */
  model: string;
  /** The first answer and what the code checks found in it. */
  firstDrafts: BriefDraft[];
  firstProblems: string[];
  /** The repair call failed: `drafts` is the first answer. */
  repairFailed: boolean;
  calls: DraftCall[];
  prompt: string;
};

type Check = (drafts: BriefDraft[]) => string[];

async function draftWithRepair(
  prompt: string,
  angles: Angle[],
  count: number,
  name: string,
  check: Check,
  tag: string,
  opts: DraftOptions,
): Promise<DraftRun> {
  const schema = briefsSchema(angles, count);
  const calls: DraftCall[] = [];
  const call = async (p: string) => {
    try {
      const r = await generateTextWithFallback<BriefsOutput>(
        "briefs",
        { instructions: BRIEF_INSTRUCTIONS, prompt: p, output: Output.object({ schema, name }) },
        { timeoutMs: PRIMARY_TIMEOUT_MS, fallbackTimeoutMs: FALLBACK_TIMEOUT_MS, trace: opts.trace, model: opts.model, noFallback: opts.noFallback },
      );
      calls.push({ attempts: r.attempts, model: r.model, costUsd: r.costUsd, usage: r.usage });
      return r;
    } catch (error) {
      calls.push({ attempts: error instanceof TextCallError ? error.attempts : [], model: opts.model ?? "", costUsd: null, usage: null });
      throw error;
    }
  };

  const first = await call(prompt);
  let drafts = first.output.briefs;
  let model = first.model;
  let repairFailed = false;
  const problems = check(drafts);
  if (problems.length) {
    if (!opts.quiet) console.info(`[${tag}] ${opts.label ?? ""}: rewriting once (${problems.join("; ")})`);
    try {
      const second = await call(rewritePrompt(prompt, drafts, problems));
      drafts = second.output.briefs;
      model = second.model;
    } catch (error) {
      // Keep the first answer; the caller decides what a miss means.
      repairFailed = true;
      if (!opts.quiet) console.warn(`[${tag}] rewrite failed`, error instanceof TextCallError ? error.attempts : error);
    }
  }
  return { drafts, model, firstDrafts: first.output.briefs, firstProblems: problems, repairFailed, calls, prompt };
}

/** A new set's angles (spec §4.3): allowed minus excluded, the count, and the preferred ones to use first. */
export function setAngles(allowed: Angle[], exclude: Angle[], perProduct: number, preferred: Angle[]) {
  const angles = allowed.filter((a) => !exclude.includes(a));
  const count = Math.min(perProduct, angles.length);
  const required = preferred.filter((a) => angles.includes(a)).slice(0, count);
  return { angles, count, required };
}

/** Brief writing for one product: `input.allowedAngles`, `input.count`, `input.preferredAngles` first. */
export async function draftBriefs(input: BriefPromptInput, opts: DraftOptions = {}): Promise<DraftRun> {
  const angles = input.allowedAngles;
  const required = input.preferredAngles ?? [];
  return draftWithRepair(
    briefPrompt(input),
    angles,
    input.count,
    "ad_briefs",
    (d) => findProblems(d, angles, input.avoid, required),
    "briefs",
    opts,
  );
}

export type CurrentBrief = { angle: Angle; headline: string; cta: string; show_price: boolean; scene: string };

/** What brief writing and a rewrite share: the brand, the run, the product and the brand's notes. */
export type BriefBase = Pick<BriefPromptInput, "brand" | "run" | "product" | "avoid" | "rules">;

export type RewriteInput = {
  base: BriefBase;
  /** `allowedAngles` for this run (offer and proof points). */
  allowed: Angle[];
  current: CurrentBrief;
  feedback: string;
  /** Keep the angle (the editor's Rewrite: the product's other briefs hold the other angles). */
  lockAngle?: boolean;
  /** Scenes of the product's other briefs, so the new one doesn't repeat them (R9 D5). */
  otherScenes?: string[];
};

/** The angles a rewrite may use. Any allowed angle: "lead with the sale" can move a lifestyle ad to offer. */
export function rewriteAngles(allowed: Angle[], current: Angle, lockAngle?: boolean): Angle[] {
  return lockAngle ? [current] : allowed.includes(current) ? allowed : [current, ...allowed];
}

export function rewriteTask(c: CurrentBrief, feedback: string, otherScenes?: string[]): string {
  return [
    "CURRENT BRIEF (the ad as it is now)",
    `Angle: ${c.angle}`,
    `Headline: ${c.headline}`,
    `CTA: ${c.cta}`,
    `Show price: ${c.show_price}`,
    `Scene: ${c.scene}`,
    "",
    "FEEDBACK FROM THE MARKETER",
    `"${feedback}"`,
    "",
    ...(otherScenes?.length
      ? ["SCENES OF THIS PRODUCT'S OTHER ADS (use a clearly different setting)", ...otherScenes.map((s) => `- ${s}`), ""]
      : []),
    "Rewrite this one brief so the new ad follows the feedback. Change what the feedback asks for, usually the scene (setting, pose, angle, how the product appears); change the headline, CTA or angle only if the feedback asks for a different message. Keep everything else as it is.",
  ].join("\n");
}

/** One brief rewritten with feedback. `finalProblems` empty means it can be used. */
export async function draftRewrite(i: RewriteInput, opts: DraftOptions = {}): Promise<DraftRun & { angles: Angle[]; finalProblems: string[] }> {
  const angles = rewriteAngles(i.allowed, i.current.angle, i.lockAngle);
  const prompt = briefPrompt({
    ...i.base,
    allowedAngles: angles,
    count: 1,
    task: rewriteTask(i.current, i.feedback, i.otherScenes),
  });
  const check: Check = (d) => findProblems(d, angles, i.base.avoid);
  const run = await draftWithRepair(prompt, angles, 1, "ad_brief", check, "rewrite", opts);
  return { ...run, angles, finalProblems: check(run.drafts) };
}

/** The code checks of spec §4.3, as sentences the model can act on. */
export function findProblems(drafts: BriefDraft[], angles: Angle[], avoid: string[], required: Angle[] = []): string[] {
  const problems: string[] = [];
  const missing = required.filter((a) => !drafts.some((d) => d.angle === a));
  if (missing.length) problems.push(`Use these preferred angles: ${missing.join(", ")}.`);
  const counts = new Map<Angle, number>();
  for (const d of drafts) counts.set(d.angle, (counts.get(d.angle) ?? 0) + 1);
  for (const [angle, n] of counts) if (n > 1) problems.push(`The ${angle} angle is used ${n} times; every brief needs a different angle.`);
  // R9 D5: angle labels alone can still give lookalike images.
  for (let i = 0; i < drafts.length; i++) {
    for (let j = i + 1; j < drafts.length; j++) {
      if (scenesTooSimilar(drafts[i].scene, drafts[j].scene)) {
        problems.push(
          `The ${drafts[i].angle} and ${drafts[j].angle} scenes are nearly the same; give each a clearly different setting (worn, in hand, flat lay; indoors or outdoors).`,
        );
      }
    }
  }
  for (const d of drafts) {
    if (!angles.includes(d.angle)) problems.push(`The ${d.angle} angle isn't allowed here. Use only: ${angles.join(", ")}.`);
    const errors = checkBriefFields(d, avoid);
    for (const [field, reason] of Object.entries(errors)) {
      problems.push(`${d.angle} brief, ${field}: ${reason}${field === "headline" ? ` ("${d.headline}")` : field === "cta" ? ` ("${d.cta}")` : ""}`);
    }
  }
  return problems;
}
