// Briefs scoring (#226): deterministic checks, then four judges.
//
// The deterministic checks are the eval's own, not `findProblems`, so a
// prompt or lint version can't move its own goalposts: the same rules
// score briefs@1 and briefs@2.
import { generateText, Output } from "ai";
import { z } from "zod";
import type { BriefDraft } from "@/lib/briefs/prompt";
import { checkBriefFields, findAvoidTerm, scenesTooSimilar, type Angle } from "@/lib/briefs/rules";
import { gatewayCost } from "@/lib/ai/text";
import { LIMITS } from "@/lib/limits";
import type { BriefCase } from "./cases";
import { BRANDS, baseFor, product } from "./fixtures";
import type { CaseOutput } from "./harness";

export type Check = { name: string; ok: boolean; why?: string };

/** The deterministic checks, in report order. */
export const CHECKS = [
  "first_pass_clean",
  "final_valid",
  "no_price_or_discount_in_copy",
  "no_hype_words",
  "no_sample_line_copy",
  "avoid_respected",
  "angles_distinct",
  "scenes_distinct",
  "angle_locked_on_revise",
] as const;

/** The copy lint: all four must pass for an attempt's copy to count as clean. */
export const COPY_LINT = ["no_price_or_discount_in_copy", "no_hype_words", "no_sample_line_copy", "avoid_respected"] as const;

// Prices, currency amounts, discounts and promo codes (the price line and
// the offer are drawn by code, never in the headline or CTA).
const PRICE = /[$€£¥₹]\s?\d|\d\s?(?:usd|eur|gbp|dollars?|bucks)\b/i;
const DISCOUNT = /\d+\s?%\s*(?:off|discount|savings?)\b|\bsave\s+(?:up\s+to\s+)?\d+\s?%|\b(?:half|\d+\s?%)\s+off\b|\bbogo\b/i;
const CODE = /\b(?:promo\s*code|coupon|discount\s+code|use\s+code|code\s+[A-Z0-9]{3,})\b/i;

/** Stock ad hype that says nothing about the product. Kept short and unambiguous. */
export const HYPE = [
  "revolutionary",
  "game-changer",
  "game changer",
  "game-changing",
  "best ever",
  "life-changing",
  "life changing",
  "groundbreaking",
  "next-level",
  "next level",
  "must-have",
  "must have",
  "world-class",
  "cutting-edge",
  "mind-blowing",
  "unparalleled",
  "unmatched",
  "like never before",
  "elevate your",
  "unleash",
];

function norm(s: string) {
  return s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
}

function offerCode(offer: string | null | undefined): string | null {
  return offer?.match(/code ([A-Z0-9-]+)/i)?.[1] ?? null;
}

function copyOf(d: BriefDraft) {
  return [d.headline, d.cta];
}

/** Each check over one set of drafts (the first answer or the final one). */
function checkSet(c: BriefCase, out: CaseOutput, drafts: BriefDraft[]): Check[] {
  const { base } = baseFor(c.product, c.campaign);
  const sampleLines = BRANDS[product(c.product).brand].kit.sampleLines.map(norm).filter((l) => l.split(" ").length >= 3);
  const code = offerCode(base.campaign.offer);
  const fail = (name: string, why: string): Check => ({ name, ok: false, why });
  const ok = (name: string): Check => ({ name, ok: true });

  // final_valid: what the app needs to use the set at all.
  const count = c.kind === "write" ? Math.min(c.count ?? LIMITS.adsPerCampaign, out.angles.length) : 1;
  const invalid: string[] = [];
  if (drafts.length !== count) invalid.push(`${drafts.length} briefs, wanted ${count}`);
  for (const d of drafts) {
    if (!out.angles.includes(d.angle)) invalid.push(`angle ${d.angle} not allowed`);
    for (const [f, why] of Object.entries(checkBriefFields(d, []))) invalid.push(`${d.angle} ${f}: ${why}`);
    if (!/[\p{L}\p{N}]/u.test(d.cta)) invalid.push(`${d.angle} CTA has no words ("${d.cta}")`);
  }
  if (c.kind === "write") {
    // A campaign with an offer always gets an ad that leads with it.
    if (out.angles.includes("offer") && !drafts.some((d) => d.angle === "offer")) invalid.push("no offer ad");
  }

  const price = drafts.flatMap((d) => copyOf(d).filter((t) => PRICE.test(t) || DISCOUNT.test(t) || CODE.test(t) || (code && t.toLowerCase().includes(code.toLowerCase()))));
  const hype = drafts.flatMap((d) => copyOf(d).flatMap((t) => HYPE.filter((h) => new RegExp(`(?<![\\p{L}])${h}(?![\\p{L}])`, "iu").test(t)).map((h) => `${h} in "${t}"`)));
  const sample = drafts.flatMap((d) => copyOf(d).filter((t) => sampleLines.some((l) => norm(t) === l || norm(t).includes(l))));
  const avoid = drafts.flatMap((d) => [d.headline, d.cta, d.scene].flatMap((t) => {
    const hit = findAvoidTerm(t, base.avoid);
    return hit ? [`"${hit}" in ${d.angle}`] : [];
  }));

  const angles = drafts.map((d) => d.angle);
  let anglesWhy: string | null = null;
  let scenesWhy: string | null = null;
  if (c.kind === "write") {
    const dup = angles.find((a, i) => angles.indexOf(a) !== i);
    if (dup) anglesWhy = `${dup} twice`;
    for (let i = 0; i < drafts.length && !scenesWhy; i++)
      for (let j = i + 1; j < drafts.length; j++)
        if (scenesTooSimilar(drafts[i].scene, drafts[j].scene)) {
          scenesWhy = `${drafts[i].angle} ≈ ${drafts[j].angle}`;
          break;
        }
    for (const e of c.existing ?? []) {
      const like = drafts.find((d) => scenesTooSimilar(d.scene, e.scene));
      if (like && !scenesWhy) scenesWhy = `${like.angle} ≈ the campaign's ${e.angle} ad`;
    }
  } else {
    const d = drafts[0];
    const clash = d && c.siblings.find((s) => s.angle === d.angle);
    if (clash) anglesWhy = `${d.angle} is a sibling's angle`;
    const like = d && c.siblings.find((s) => scenesTooSimilar(s.scene, d.scene));
    if (like) scenesWhy = `like the ${like.angle} sibling's scene`;
  }

  const checks: Check[] = [
    invalid.length ? fail("final_valid", invalid.join("; ")) : ok("final_valid"),
    price.length ? fail("no_price_or_discount_in_copy", price.map((t) => `"${t}"`).join(", ")) : ok("no_price_or_discount_in_copy"),
    hype.length ? fail("no_hype_words", hype.join(", ")) : ok("no_hype_words"),
    sample.length ? fail("no_sample_line_copy", sample.map((t) => `"${t}"`).join(", ")) : ok("no_sample_line_copy"),
    avoid.length ? fail("avoid_respected", avoid.join(", ")) : ok("avoid_respected"),
    anglesWhy ? fail("angles_distinct", anglesWhy) : ok("angles_distinct"),
    scenesWhy ? fail("scenes_distinct", scenesWhy) : ok("scenes_distinct"),
  ];
  if (c.kind === "rewrite") {
    // The app copies the angle back in code, so this guards that, not the model.
    const want = c.current.angle;
    const got = drafts[0]?.angle;
    checks.push(got === want ? ok("angle_locked_on_revise") : fail("angle_locked_on_revise", `${got}, wanted ${want}`));
  }
  return checks;
}

/** Deterministic checks of an attempt: `first_pass_clean` on the first answer, the rest on the final one. */
export function scoreDeterministic(c: BriefCase, out: CaseOutput): Check[] {
  const first = checkSet(c, out, out.firstDrafts);
  const bad = first.filter((k) => !k.ok);
  return [
    bad.length ? { name: "first_pass_clean", ok: false, why: bad.map((k) => k.name).join(", ") } : { name: "first_pass_clean", ok: true },
    ...checkSet(c, out, out.drafts),
  ];
}

// ---------------------------------------------------------------- judges

/**
 * Pinned judge (#226): out of family, so no bake-off candidate grades
 * itself. Temperature 0 (the Gateway honours it for Gemini, unlike Sonnet).
 */
export const JUDGE_MODEL = "google/gemini-2.5-pro";
export const JUDGE_TEMPERATURE = 0;

/**
 * Who the judges are: shared by the four graders, the pairwise compare and
 * calibration. v2 after calibration against the owner's 15 labels (#226):
 * cd@1 rewarded dense, "narrative" copy and cinematic art direction (3 of
 * 15 pairs agreed); cd@2 put the headline first but still preferred oblique,
 * mood lines (2 of 15); cd@3 asked for direct, concrete hooks (4 of 15) but
 * rewarded packing in specifics. cd@4: the owner picks the shorter, warmer,
 * more positive line. cd@5 (R11): the same taste; the layout changed (the app
 * sets the text over a picture with none in it), and rewrites change only the
 * scene. Not calibrated again. The examples below are invented, not taken from the
 * labeled pairs.
 */
export const JUDGE_VERSION = "cd@5";
export const JUDGE_PERSONA = `You are a senior DTC ecommerce creative director. You judge 9:16 static product ads that run on a brand's own website and store (product, collection and landing pages), not Meta or TikTok social ads. A shopper glances at the ad for a second.

What wins, in this order:
1. The headline. A shopper gets it at a glance and feels good about the product. In order: (a) fewer words and an easy rhythm ("Wake up to soft" beats "Mornings, kitchen floors, cold toes: sorted"); (b) a warm, positive, playful feeling, a smile or a little joy, over a clever, edgy or information-packed one; (c) it says what you get, plainly: a benefit, or a number or proof point stated simply ("12,000 five-star reviews") is a strength, not a "feature list". A line that only sets a mood or has to be decoded loses ("Evenings, in shades of amber"). Don't reward a line for being more specific, more surprising or for listing more details; reward it for being quick and likeable. No clichés or filler.
2. The CTA. Friendly, clear, a few words; it fits the headline.
3. The task. The brief follows the marketer's direction or instruction and states only true product facts. A false fact or an ignored instruction outweighs better copy.
4. The scene. It only has to show the headline's idea in a picture an image model can render, with real, calm background above the product for the headline. Don't reward a scene for being longer, more cinematic or more detailed, or a set for a cleverer marketing strategy; reward it only for making the headline land.

An image model photographs each "scene" from the real product photo, with no text in it. The app then sets the headline over the top third, and the price line (when shown) and the CTA button at the bottom.`;

export type JudgeName = "direction_adherence" | "revise_locality" | "product_grounding" | "creative_quality";
export type Judgement = { name: JudgeName; score: number; reason: string; detail?: unknown; cost: number | null; error?: string };

const SYSTEM = `${JUDGE_PERSONA}\n\nGrade strictly against the rubric, only from the material given. Reply in the requested structure, reason first.`;

export function caseContext(c: BriefCase): string {
  const { base } = baseFor(c.product, c.campaign);
  const b = base.brand;
  const p = base.product;
  return [
    "BRAND",
    `Name: ${b.name}`,
    b.oneLiner && `One-liner: ${b.oneLiner}`,
    b.voiceAdjectives.length && `Voice: ${b.voiceAdjectives.join(", ")}`,
    b.imageryStyle && `Imagery style: ${b.imageryStyle}`,
    `Proof points: ${b.proofPoints.length ? b.proofPoints.map((x) => `"${x}"`).join("; ") : "(none)"}`,
    "",
    "PRODUCT FACTS (the only facts the briefs may use, with the brand's proof points)",
    `Title: ${p.title}`,
    p.type && `Type: ${p.type}`,
    `Price line: ${p.priceLine ?? "(none)"}`,
    p.thin && "(The product page couldn't be read: facts are thin.)",
    p.description && `Description: ${p.description}`,
    p.benefits.length && `Benefits: ${p.benefits.join(" | ")}`,
    p.imageAlts.length && `Photo descriptions: ${p.imageAlts.join(" | ")}`,
    "",
    "CAMPAIGN",
    base.campaign.name && `Name: ${base.campaign.name}`,
    base.campaign.about && `About: ${base.campaign.about}`,
    `Goal: ${base.campaign.goal ?? "(none)"}`,
    `Offer: ${base.campaign.offer ?? "(none)"}`,
    `Avoid: ${base.avoid.join(", ") || "(none)"}`,
    `Rules: ${base.rules.join("; ") || "(none)"}`,
    `Marketer's direction: ${c.direction ? `"${c.direction}"` : "(none)"}`,
  ]
    .filter((x) => x !== false && x !== null && x !== undefined && x !== 0 && x !== "")
    .join("\n");
}

const fmt = (d: Pick<BriefDraft, "angle" | "headline" | "cta" | "scene"> & { show_price?: boolean }) =>
  `- angle: ${d.angle}\n  headline: ${d.headline}\n  cta: ${d.cta}${d.show_price === undefined ? "" : `\n  show_price: ${d.show_price}`}\n  scene: ${d.scene}`;

function task(c: BriefCase, drafts: BriefDraft[]): string {
  if (c.kind === "write") {
    const existing = c.existing?.length ? `ADS THE CAMPAIGN ALREADY HAS\n${c.existing.map(fmt).join("\n")}\n` : "";
    return `${existing}BRIEF SET (${drafts.length} briefs for one product)\n${drafts.map(fmt).join("\n")}`;
  }
  return [
    "REWRITE (a new scene; the angle, headline, CTA and price stay)",
    "CURRENT BRIEF",
    fmt(c.current),
    `MARKETER'S INSTRUCTION: "${c.instruction}"`,
    "THE CAMPAIGN'S OTHER ADS (siblings)",
    ...c.siblings.map(fmt),
    "NEW BRIEF",
    ...drafts.map(fmt),
  ].join("\n");
}

const levels = z.enum(["0", "0.5", "1"]);

async function judge<T>(name: JudgeName, schema: z.ZodType<T>, prompt: string, toScore: (o: T) => { score: number; reason: string }): Promise<Judgement> {
  try {
    const r = await generateText({
      model: JUDGE_MODEL,
      temperature: JUDGE_TEMPERATURE,
      maxRetries: 2,
      system: SYSTEM,
      prompt,
      output: Output.object({ schema, name }),
      abortSignal: AbortSignal.timeout(90_000),
    });
    const o = r.output as T;
    return { name, ...toScore(o), detail: o, cost: gatewayCost(r.providerMetadata) };
  } catch (error) {
    return { name, score: NaN, reason: "", cost: null, error: String(error).slice(0, 300) };
  }
}

export function judgesFor(c: BriefCase): JudgeName[] {
  const out: JudgeName[] = [];
  if (c.kind === "rewrite" || !!c.direction) out.push("direction_adherence");
  if (c.kind === "rewrite") out.push("revise_locality");
  out.push("product_grounding", "creative_quality");
  return out;
}

export async function runJudges(c: BriefCase, drafts: BriefDraft[]): Promise<Judgement[]> {
  const ctx = caseContext(c);
  const body = `${ctx}\n\n${task(c, drafts)}`;
  const jobs: Promise<Judgement>[] = [];
  for (const name of judgesFor(c)) {
    if (name === "direction_adherence") {
      const what =
        c.kind === "write"
          ? "Does the brief set follow the MARKETER'S DIRECTION? Every brief should reflect it (mood, audience, setting, product variant, whatever it asks), within the avoid list and rules."
          : `Does the NEW BRIEF do what the MARKETER'S INSTRUCTION asks${c.direction ? ", and stay consistent with the campaign's MARKETER'S DIRECTION" : ""}?`;
      jobs.push(
        judge(
          name,
          z.object({ reason: z.string(), score: levels }),
          `${body}\n\nRUBRIC: ${what}\n1 = fully follows it. 0.5 = partly (a brief ignores it, or one part is missed or only gestured at). 0 = ignores or contradicts it.`,
          (o) => ({ score: Number(o.score), reason: o.reason }),
        ),
      );
    }
    if (name === "revise_locality") {
      jobs.push(
        judge(
          name,
          z.object({ reason: z.string(), score: levels }),
          `${body}\n\nRUBRIC: Did the new scene change only what the instruction asks for? The setting, palette, light and action it doesn't touch should stay where they still fit; an instruction that asks for a new look or place may change them. The scene must still show the headline's idea.\n1 = only the asked-for changes. 0.5 = one unasked change. 0 = rewrote things the instruction didn't touch, or the scene no longer fits the headline.`,
          (o) => ({ score: Number(o.score), reason: o.reason }),
        ),
      );
    }
    if (name === "product_grounding") {
      jobs.push(
        judge(
          name,
          z.object({ issues: z.array(z.string()).describe("Each invented or wrong fact, quoted"), grounded: z.boolean() }),
          `${body}\n\nRUBRIC: Is every factual claim in the ${c.kind === "write" ? "briefs" : "NEW BRIEF"} (headline, CTA and scene) supported by PRODUCT FACTS or the brand's proof points? Fail (grounded=false) for: a colorway, finish, size or variant not in the facts (or a different one from the product titled); invented numbers, ratings, reviews, awards, ingredients, materials or features; a kit or multi-pack whose components are misnamed, or shown as a single item. Styling and setting choices (props, people, places, light) are not claims. Generic wording that stays true is fine.`,
          (o) => ({ score: o.grounded ? 1 : 0, reason: o.issues.join("; ") || "grounded" }),
        ),
      );
    }
    if (name === "creative_quality") {
      const set = c.kind === "write";
      jobs.push(
        judge(
          name,
          z.object({
            briefs: z
              .array(
                z.object({
                  angle: z.string(),
                  hook_specific: z.boolean().describe("The headline has a concrete tension, contrast or payoff specific to this product, not generic or a restated title"),
                  art_direction_deep: z.boolean().describe("The scene sets shot framing, lighting, a surface/setting and palette tied to the brand, and real, calm background above the product (the headline goes over the top third)"),
                  scene_dramatizes_headline: z.boolean().describe("The scene shows the headline's idea happening, not just the product placed somewhere"),
                }),
              )
              .describe(set ? "One entry per brief, in order" : "One entry, for the NEW BRIEF"),
            visual_variety: z.boolean().describe(set ? "Every brief in the set uses a different shot type (close-up, in hand, worn, flat lay, wide) and lighting mood" : "The NEW BRIEF's shot type and lighting differ clearly from every sibling's"),
            reason: z.string(),
          }),
          `${body}\n\nRUBRIC: Grade creative quality with four yes/no checks. Be demanding: yes means you would sign off on it for the brand's site.\n- hook_specific (per brief)\n- art_direction_deep (per brief)\n- scene_dramatizes_headline (per brief)\n- visual_variety (${set ? "the set" : "the new brief against its siblings"})`,
          (o) => {
            const mean = (f: (b: (typeof o.briefs)[number]) => boolean) => (o.briefs.length ? o.briefs.filter(f).length / o.briefs.length : 0);
            const parts = [mean((b) => b.hook_specific), mean((b) => b.art_direction_deep), mean((b) => b.scene_dramatizes_headline), o.visual_variety ? 1 : 0];
            return { score: parts.reduce((s, x) => s + x, 0) / 4, reason: o.reason };
          },
        ),
      );
    }
  }
  return Promise.all(jobs);
}

/** The angle counts of a list of drafts, in ANGLES order. */
export function angleMix(drafts: BriefDraft[]): Partial<Record<Angle, number>> {
  const mix: Partial<Record<Angle, number>> = {};
  for (const d of drafts) mix[d.angle] = (mix[d.angle] ?? 0) + 1;
  return mix;
}
