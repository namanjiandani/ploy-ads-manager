// The model side of brief writing and rewriting, with no database (#226):
// the exact prompt, schema, code checks and one-rewrite repair that
// `writeBriefs` (write.ts) and `rewriteBrief` (rewrite.ts) run. Those two
// load the context and save the result; the offline eval (evals/briefs)
// calls these helpers directly on frozen fixtures, so it measures what ships.
import "server-only";
import { Output } from "ai";
import type { AiTrace } from "@/lib/ai/calls";
import { generateTextWithFallback, statusCode, TextCallError, type TextAttempt, type TextCallResult } from "@/lib/ai/text";
import { loadBriefPhoto } from "./photo";
import { briefPrompt, briefsSchema, BRIEF_INSTRUCTIONS, PHOTO_NOTE, rewritePrompt, type BriefDraft, type BriefPromptInput, type BriefsOutput } from "./prompt";
import { copyLint, rewriteAngles, rewriteTask, scenesTooSimilar, siblingProblems, type CurrentBrief, type LintContext, type RewriteMode, type Sibling } from "./lint";
import { checkBriefFields, type Angle } from "./rules";

export { rewriteAngles, rewriteTask } from "./lint";
export type { CurrentBrief, RewriteMode, Sibling } from "./lint";

// Astra writes a product's briefs in about 5-12 s (S3).
const PRIMARY_TIMEOUT_MS = 60_000;
const FALLBACK_TIMEOUT_MS = 45_000;

export type DraftOptions = {
  /**
   * The brief's reference photo (#255): the model sees it, so the scene fits
   * the person and variant the image model will draw from. Missing or
   * unreadable: the call runs text-only.
   */
  photoUrl?: string | null;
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
export type DraftCall = { attempts: TextAttempt[]; model: string; costUsd: number | null; usage: TextCallResult<unknown>["usage"] | null };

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
  /** The model saw the reference photo (on the call that wrote `drafts`). */
  sawPhoto: boolean;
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
  let photo = await loadBriefPhoto(opts.photoUrl);
  const once = async (p: string) => {
    // With a photo, the prompt is one user message: the image, then the
    // text. `Output.object` works the same with `messages` as with `prompt`.
    const input = photo
      ? { messages: [{ role: "user" as const, content: [{ type: "file" as const, mediaType: "image/jpeg", data: photo }, { type: "text" as const, text: `${PHOTO_NOTE}\n\n${p}` }] }] }
      : { prompt: p };
    try {
      const r = await generateTextWithFallback<BriefsOutput>(
        "briefs",
        { instructions: BRIEF_INSTRUCTIONS, ...input, output: Output.object({ schema, name }) },
        { timeoutMs: PRIMARY_TIMEOUT_MS, fallbackTimeoutMs: FALLBACK_TIMEOUT_MS, trace: opts.trace, model: opts.model, fallback: !opts.noFallback },
      );
      calls.push({ attempts: r.attempts, model: r.model, costUsd: r.costUsd, usage: r.usage });
      return r;
    } catch (error) {
      calls.push({ attempts: error instanceof TextCallError ? error.attempts : [], model: opts.model ?? "", costUsd: null, usage: null });
      throw error;
    }
  };
  const call = async (p: string) => {
    try {
      return await once(p);
    } catch (error) {
      // A request the model refused with the photo (a 4xx other than 429:
      // an image it can't read) is tried once more text-only, so a bad
      // photo never fails brief writing. Busy errors already had the fallback.
      const status = statusCode(error);
      if (!photo || status === undefined || status === 429 || status >= 500) throw error;
      if (!opts.quiet) console.warn(`[${tag}] ${opts.label ?? ""}: the call with the photo was refused (${status}), retrying text-only`);
      photo = null;
      return once(p);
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
  return { drafts, model, firstDrafts: first.output.briefs, firstProblems: problems, repairFailed, calls, prompt, sawPhoto: !!photo };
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
    (d) => findProblems(d, angles, input.avoid, required, lintContext(input)),
    "briefs",
    opts,
  );
}

/** What brief writing and a rewrite share: the brand, the run, the product and the brand's notes. */
export type BriefBase = Pick<BriefPromptInput, "brand" | "run" | "product" | "avoid" | "rules">;

export type RewriteInput = {
  base: BriefBase;
  /** `allowedAngles` for this run (offer and proof points). */
  allowed: Angle[];
  current: CurrentBrief;
  /** Which caller (lint.ts `RewriteMode`): it decides the task text and the angle rule. */
  mode: RewriteMode;
  /** The user's words: the instruction (revise) or feedback (regenerate). Empty for fresh. */
  feedback: string;
  /** The run's saved direction (`ad_runs.direction`), if any. */
  direction?: string | null;
  /** The product's other briefs in the run, so the new one differs from them (R9 D5, #226). */
  siblings?: Sibling[];
};

/** One brief rewritten for its caller's mode. `finalProblems` empty means it can be used. */
export async function draftRewrite(i: RewriteInput, opts: DraftOptions = {}): Promise<DraftRun & { angles: Angle[]; finalProblems: string[] }> {
  const angles = rewriteAngles(i);
  const siblings = i.siblings ?? [];
  const prompt = briefPrompt({
    ...i.base,
    allowedAngles: angles,
    count: 1,
    direction: i.direction ?? undefined,
    task: rewriteTask(i.current, i.mode, i.feedback, siblings),
  });
  if (i.mode === "photo") return photoRefit(i, prompt, angles, siblings, opts);
  // The repair fixes everything below; only the hard checks (limits, avoid,
  // angle) block the rewrite after it, as before (spec §4.3).
  const hard: Check = (d) => findProblems(d, angles, i.base.avoid);
  const check: Check = (d) => [
    ...findProblems(d, angles, i.base.avoid, [], lintContext(i.base)),
    ...d.flatMap((x) => siblingProblems(x, i.current, siblings, i.mode)),
  ];
  const run = await draftWithRepair(prompt, angles, 1, "ad_brief", check, "rewrite", opts);
  return { ...run, angles, finalProblems: hard(run.drafts) };
}

/**
 * The `photo` mode (#267): only the scene is the model's. Angle, headline,
 * CTA and show price are copied from the current brief whatever the model
 * returns, so only the scene is checked (the user's own headline may be
 * over a limit; that is the editor's to flag, not a reason to refuse the
 * refit). Without the photo the model can't fit the scene to it, so a run
 * that didn't see it counts as a miss.
 */
async function photoRefit(i: RewriteInput, prompt: string, angles: Angle[], siblings: Sibling[], opts: DraftOptions) {
  const pin = (d: BriefDraft[]): BriefDraft[] =>
    d.map((x) => ({ ...x, angle: i.current.angle, headline: i.current.headline, cta: i.current.cta, show_price: i.current.show_price }));
  const sceneProblems: Check = (d) =>
    pin(d).flatMap((x) => {
      const e = checkBriefFields(x, i.base.avoid).scene;
      return e ? [`Scene: ${e}`] : [];
    });
  const check: Check = (d) => [...sceneProblems(d), ...pin(d).flatMap((x) => siblingProblems(x, i.current, siblings, "photo"))];
  const run = await draftWithRepair(prompt, angles, 1, "ad_brief", check, "rewrite", opts);
  const finalProblems = [...sceneProblems(run.drafts), ...(run.sawPhoto ? [] : ["The model didn't see the photo."])];
  return { ...run, drafts: pin(run.drafts), angles, finalProblems };
}

function lintContext(i: Pick<BriefPromptInput, "brand" | "run">): LintContext {
  return { sampleLines: i.brand.sampleLines, offer: i.run.offer };
}

/**
 * The code checks of spec §4.3, as sentences the model can act on. With
 * `lint`, also the copy lint (#226): prices, discounts and codes, stock
 * hype, copied brand lines, a CTA with no words.
 */
export function findProblems(drafts: BriefDraft[], angles: Angle[], avoid: string[], required: Angle[] = [], lint?: LintContext): string[] {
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
    if (lint) {
      for (const x of copyLint(d, lint)) problems.push(`${d.angle} brief, ${x.field} ("${d[x.field]}") ${x.reason}.`);
    }
  }
  return problems;
}
