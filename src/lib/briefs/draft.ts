// The model side of brief writing and rewriting, with no database (#226):
// the exact prompt, schema, code checks and one-rewrite repair that
// `writeCampaignAds` (campaigns/write.ts) and `rewriteScene` (rewrite.ts) run. Those two
// load the context and save the result; the offline eval (evals/briefs)
// calls these helpers directly on frozen fixtures, so it measures what ships.
import "server-only";
import { Output } from "ai";
import type { AiTrace } from "@/lib/ai/calls";
import { generateTextWithFallback, statusCode, TextCallError, type TextAttempt, type TextCallResult } from "@/lib/ai/text";
import { loadBriefPhoto } from "./photo";
import { briefPrompt, briefsSchema, BRIEF_INSTRUCTIONS, PHOTO_NOTE, rewritePrompt, templateTask, type BriefDraft, type BriefPromptInput, type BriefsOutput } from "./prompt";
import type { Template } from "@/lib/product-ads/templates";
import { copyLint, repeatedHooks, rewriteTask, scenesTooSimilar, siblingProblems, type CurrentBrief, type LintContext, type RewriteMode, type Sibling } from "./lint";
import { checkBriefFields, type Angle } from "./rules";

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
  /** Set for a template set, whose briefs also come back in the templates' order. */
  perAngle?: number,
): Promise<DraftRun> {
  const schema = briefsSchema(angles, count, perAngle, perAngle !== undefined);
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

/** Brief writing for one product: `input.allowedAngles`, `input.count`, `input.preferredAngles` first. */
export async function draftBriefs(input: BriefPromptInput, opts: DraftOptions = {}): Promise<DraftRun> {
  const angles = input.allowedAngles;
  const required = input.preferredAngles ?? [];
  return draftWithRepair(
    briefPrompt(input),
    angles,
    input.count,
    "ad_briefs",
    (d) => [...findProblems(d, angles, input.avoid, required, lintContext(input)), ...setProblems(d, input.existing ?? [])],
    "briefs",
    opts,
  );
}

/**
 * Product ads (R13): one brief per template, in the templates' order. There
 * can be more templates than angles, so an angle may come back, but as few
 * times as the count allows. `otherHeadlines`: the product's other ads.
 */
export async function draftTemplateBriefs(input: Omit<BriefPromptInput, "count" | "task">, templates: Pick<Template, "name" | "shot">[], otherHeadlines: string[] = [], opts: DraftOptions = {}): Promise<DraftRun> {
  const count = templates.length;
  const angles = input.allowedAngles;
  const perAngle = Math.ceil(count / angles.length);
  return draftWithRepair(
    briefPrompt({ ...input, count, task: templateTask(templates, perAngle, otherHeadlines) }),
    angles,
    count,
    "ad_briefs",
    (d) => [...findProblems(d, angles, input.avoid, [], lintContext(input), perAngle), ...setProblems(d, input.existing ?? []), ...repeatedHooks([...(input.existing ?? []), ...d])],
    "briefs",
    opts,
    perAngle,
  );
}

/** What brief writing and a rewrite share: the brand, the campaign, the product and the brand's rules. */
export type BriefBase = Pick<BriefPromptInput, "brand" | "campaign" | "product" | "avoid" | "rules">;

export type RewriteInput = {
  base: BriefBase;
  current: CurrentBrief;
  mode: RewriteMode;
  /** The user's words (regenerate). Empty for photo. */
  feedback: string;
  /** The user's prompt for the campaign, if any. */
  direction?: string | null;
  /** The campaign's other ads, so the new scene differs from theirs (R9 D5, #226). */
  siblings?: Sibling[];
};

/**
 * One scene rewritten. Angle, headline, CTA and show price are copied from
 * the current brief whatever the model returns, so only the scene is
 * checked. In `photo` mode a model that didn't see the photo can't fit the
 * scene to it, so that counts as a miss. `finalProblems` empty: usable.
 */
export async function draftRewrite(i: RewriteInput, opts: DraftOptions = {}): Promise<DraftRun & { finalProblems: string[] }> {
  const siblings = i.siblings ?? [];
  const angles = [i.current.angle];
  const prompt = briefPrompt({
    ...i.base,
    allowedAngles: angles,
    count: 1,
    direction: i.direction ?? undefined,
    task: rewriteTask(i.current, i.mode, i.feedback, siblings),
  });
  const { angle, headline, cta, show_price } = i.current;
  const pin = (d: BriefDraft[]): BriefDraft[] => d.map((x) => ({ ...x, angle, headline, cta, show_price }));
  const sceneProblems: Check = (d) =>
    d.flatMap((x) => {
      const e = checkBriefFields(x, i.base.avoid).scene;
      return e ? [`Scene: ${e}`] : [];
    });
  const check: Check = (d) => [...sceneProblems(d), ...d.flatMap((x) => siblingProblems(x, siblings))];
  const run = await draftWithRepair(prompt, angles, 1, "ad_brief", check, "rewrite", opts);
  const finalProblems = [...sceneProblems(run.drafts), ...(i.mode === "photo" && !run.sawPhoto ? ["The model didn't see the photo."] : [])];
  return { ...run, drafts: pin(run.drafts), finalProblems };
}

function lintContext(i: Pick<BriefPromptInput, "brand" | "campaign">): LintContext {
  return { sampleLines: i.brand.sampleLines, offer: i.campaign.offer };
}

/** Every CTA in a campaign differs, and a new scene isn't one the campaign already has. */
function setProblems(drafts: BriefDraft[], existing: { angle: Angle; cta: string; scene: string }[]): string[] {
  const problems = drafts.flatMap((d) => siblingProblems(d, existing));
  const seen = new Set(existing.map((e) => e.cta.trim().toLowerCase()));
  for (const d of drafts) {
    const cta = d.cta.trim().toLowerCase();
    if (seen.has(cta)) problems.push(`The CTA "${d.cta}" is used twice in this campaign; every ad needs its own.`);
    seen.add(cta);
  }
  return problems;
}

/**
 * The code checks of spec §4.3, as sentences the model can act on. With
 * `lint`, also the copy lint (#226): prices, discounts and codes, stock
 * hype, copied brand lines, a CTA with no words.
 */
export function findProblems(drafts: BriefDraft[], angles: Angle[], avoid: string[], required: Angle[] = [], lint?: LintContext, perAngle = 1): string[] {
  const problems: string[] = [];
  const missing = required.filter((a) => !drafts.some((d) => d.angle === a));
  if (missing.length) problems.push(`Use these preferred angles: ${missing.join(", ")}.`);
  const counts = new Map<Angle, number>();
  for (const d of drafts) counts.set(d.angle, (counts.get(d.angle) ?? 0) + 1);
  for (const [angle, n] of counts) if (n > perAngle) problems.push(`The ${angle} angle is used ${n} times; ${perAngle > 1 ? `use it at most ${perAngle} times` : "every brief needs a different angle"}.`);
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
