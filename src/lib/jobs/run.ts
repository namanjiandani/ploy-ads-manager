// `runAdJob` (spec §5.1-5.2, §4.4): one ad, in phases (prepare, image,
// upload, ocr, finalize). Each phase writes `ads.status` and
// `jobs.heartbeat_at`, so the card and the stale sweep can follow it. Runs
// in the job route's `after()`, with the admin client: there is no user
// session, so every query is scoped to the job's `owner_id` (spec §3.5).
//
// Phases pass their data along rather than reading back what an earlier
// phase wrote, so each could become a Workflow `'use step'` later (D2.5).
import "server-only";
import { randomUUID } from "node:crypto";
import type { AiTrace } from "@/lib/ai/calls";
import type { TextAttempt } from "@/lib/ai/text";
import type { KitColors, KitVoice } from "@/lib/brand-kit";
import { IMAGE_MODELS, LIMITS, MODELS } from "@/lib/config";
import { curatedFont } from "@/lib/ads/curated-fonts";
import { ensureAdFont } from "@/lib/ads/font";
import { layStorePhoto } from "@/lib/ads/store-photo";
import { offerText, type OfferText } from "@/lib/campaigns/types";
import { loadTemplates } from "@/lib/product-ads/styles";
import { STORE_PHOTO, templatePrompt } from "@/lib/product-ads/templates";
import { toPlacement, type AdPlacement } from "@/lib/placement";
import { priceText } from "@/lib/price";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";

type JsonValue = NonNullable<Json>;
import { callImageModel, fetchReference, ImageCallError, type ImageModelId, type ImageResult } from "./image";
import { checkText, ocrScore, passed, TEXT_NOT_CHECKED, warningFor } from "./ocr";
import { AD_SIZE, FALLBACK_WIDTHS, textBottom, type TextTone } from "@/lib/ads/text-layer";
import { checkPicture, measureTone } from "./picture-check";
import { pictureEditPrompt, picturePrompt, type PicturePromptInput } from "./picture-prompt";
import { judgePicture, picturePassed, pictureScore, pictureWarning, type PictureCheck } from "./picture-rules";
import { editPrompt, retryNote } from "./prompt";
import type { JobInput } from "./start";
import { sweepStaleJobs } from "./sweep";

type Admin = ReturnType<typeof createAdminClient>;
type AdStatus = Database["public"]["Enums"]["ad_status"];

const BUCKET = "ad-images";

/** One line of `jobs.attempts` (spec §3.2: `[{ phase, model, ms, ok, error? }]`). */
type Attempt = {
  phase: "prepare" | "image" | "upload" | "ocr" | "finalize";
  model?: string;
  ms: number;
  ok: boolean;
  error?: string;
  warnings?: string[];
  cost_usd?: number | null;
  /** OCR: what missed, empty when the text passed. */
  problems?: string[];
};

/** A failure with the plain reason the card shows (spec §4.4 failure matrix). */
class JobFailure extends Error {}

export const MESSAGES = {
  busy: "The image model is busy. Try again in a minute.",
  refused: "The image model declined this brief.",
  refusedEdit: "The image model declined this edit.",
  noSource: "The image to edit is gone. Restore another version and try again.",
  upload: "Couldn't save the image.",
  noReference: "This product has no photo we can use.",
  tooLong: "This took too long.",
  internal: "Something went wrong on our side. Try again.",
} as const;

/** What either check concluded, in one shape: the layered ads' picture check, or the text check of ads from before R11. */
type Verdict = { ok: boolean; score: number; problems: string[]; warning: string | null; tone: TextTone | null; stored: object };

/** `model` is the template's id when no image model made the picture. */
type Picture = Omit<ImageResult, "model"> & { model: ImageModelId | typeof STORE_PHOTO };

type Drawn = { image: Picture; prompt: string; path: string; versionId: string; verdict: Verdict | null; tone: TextTone | null };

export const PICTURE_NOT_CHECKED = "We couldn't check this picture. Look it over before you approve.";

/**
 * Runs a claimed job to the end. Never throws: any failure ends as a failed
 * job and a failed card with a plain reason.
 */
export async function runAdJob(jobId: string, claimedAt = Date.now()): Promise<void> {
  const deadline = claimedAt + LIMITS.job.deadlineMs;
  const remaining = () => deadline - Date.now();
  const admin = createAdminClient();
  const attempts: Attempt[] = [];
  const started = Date.now();

  const { data: job } = await admin.from("jobs").select("id, owner_id, ad_id, kind, input, status").eq("id", jobId).maybeSingle();
  if (!job || job.status !== "running") return;
  const owner = job.owner_id;

  /** Heartbeat, the attempts log, and the card's status. False if the job was swept meanwhile. */
  const beat = async (adStatus?: AdStatus): Promise<boolean> => {
    const { data } = await admin
      .from("jobs")
      .update({ heartbeat_at: new Date().toISOString(), attempts: attempts as unknown as JsonValue })
      .eq("id", jobId)
      .eq("status", "running")
      .select("id");
    if (!data?.length) return false;
    if (adStatus) {
      await admin.from("ads").update({ status: adStatus, error: null }).eq("id", job.ad_id).eq("owner_id", owner);
    }
    return true;
  };

  const uploaded: string[] = [];
  try {
    // --- prepare ---------------------------------------------------------
    const t0 = Date.now();
    // Spec §5.3: the sweep also runs at the start of every job for this owner.
    await sweepStaleJobs(admin, owner);
    const input = job.input as unknown as JobInput;
    const ctx = await loadJobContext(admin, owner, job.ad_id, input);
    // ai_calls trace ids for this job's image and OCR calls (spec §3.2).
    const trace = { ownerId: owner, brandId: ctx.brandId, campaignId: ctx.campaignId, adId: job.ad_id, jobId };
    const imageTrace: AiTrace = { ...trace, skill: job.kind === "edit" ? "image_edit" : "image_generate" };
    const plan = job.kind === "edit" ? await editPlan(admin, owner, job.ad_id, input, ctx) : ctx.template === STORE_PHOTO && (job.kind === "generate" || input.store_photo) ? await storePhotoPlan(ctx) : await generatePlan(ctx);
    attempts.push({ phase: "prepare", ms: Date.now() - t0, ok: true });
    if (!(await beat("generating"))) return;

    // --- image, upload, ocr (first try) -----------------------------------
    const draw = async (note: string | null, models?: ImageModelId[]): Promise<Drawn> => {
      const image: Picture = plan.ready?.image ?? (await drawWithFallback(plan, note, remaining, attempts, imageTrace, models));
      if (plan.ready) attempts.push({ phase: "image", model: image.model, ms: image.ms, ok: true });
      if (!(await beat())) throw new SweptError();
      const versionId = randomUUID();
      const path = `${owner}/${job.ad_id}/${versionId}.png`;
      await upload(admin, path, image.png, attempts);
      uploaded.push(path);
      return { image, prompt: plan.prompt(image.model as ImageModelId, note), path, versionId, verdict: null, tone: null };
    };
    const check = async (d: Drawn) => {
      if (plan.ready?.verdict) {
        d.verdict = plan.ready.verdict;
        d.tone = d.verdict.tone;
        return true;
      }
      if (!(await beat("checking_text"))) throw new SweptError();
      const t = Date.now();
      const r = await (plan.layered ? pictureVerdict(d.image.png, trace) : textVerdict(d.image.png, ctx, trace));
      logText(attempts, r.attempts, Date.now() - t, r.cost, r.error);
      if (r.verdict) attempts.at(-1)!.problems = r.verdict.problems;
      d.verdict = r.verdict;
      d.tone = r.tone;
      return !!r.verdict;
    };

    const first = await draw(null);
    let best = first;
    const checked = await check(first);

    // --- one retry on a miss (spec §4.4) ------------------------------------
    if (checked && first.verdict && !first.verdict.ok && !plan.ready) {
      if (remaining() >= LIMITS.job.minMsForImageCall) {
        if (!(await beat("generating"))) return;
        try {
          // The retry stays on the model that drew the first image: if that was
          // the fallback, the generate model just failed.
          const second = await draw(retryNote(first.verdict.problems), [first.image.model as ImageModelId]);
          const ok = await check(second);
          if (ok && second.verdict && second.verdict.score > first.verdict.score) best = second;
        } catch (error) {
          if (error instanceof SweptError) throw error;
          // The first image is still good to show, with its warning.
          console.warn(`[job ${jobId}] retry failed, keeping the first image`, error);
        }
      }
    }

    // --- finalize ------------------------------------------------------------
    const tf = Date.now();
    const { verdict } = best;
    const warning = verdict ? verdict.warning : plan.layered ? PICTURE_NOT_CHECKED : TEXT_NOT_CHECKED;
    const tries = uploaded.length;
    const cost = attempts.reduce((sum, a) => sum + (a.ok && a.cost_usd ? a.cost_usd : 0), 0);
    const { data: last } = await admin
      .from("ad_versions")
      .select("version_no")
      .eq("ad_id", job.ad_id)
      .order("version_no", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error: versionError } = await admin.from("ad_versions").insert({
      id: best.versionId,
      owner_id: owner,
      // When it was started, which is when it read the brand: "drawn before the picture style changed" (spec §2.5) compares this.
      created_at: new Date(started).toISOString(),
      ad_id: job.ad_id,
      version_no: (last?.version_no ?? 0) + 1,
      parent_version_id: ctx.currentVersionId,
      kind: job.kind,
      model: best.image.model,
      prompt: best.prompt,
      brief_snapshot: ctx.snapshot as unknown as JsonValue,
      instruction: input.instruction ?? null,
      feedback_id: input.feedback_id ?? null,
      image_path: best.path,
      image_url: admin.storage.from(BUCKET).getPublicUrl(best.path).data.publicUrl,
      width: best.image.width,
      height: best.image.height,
      ocr: { ...(verdict?.stored ?? { checked: false, ...(plan.layered ? { layered: true, tone: best.tone } : {}) }), attempts: tries } as JsonValue,
      cost_usd: cost > 0 ? Number(cost.toFixed(4)) : null,
      latency_ms: Date.now() - started,
    });
    if (versionError) throw new Error(`ad_versions insert: ${versionError.message}`);

    if (!plan.layered) {
      // The edited image has its text drawn in: the brief follows it, so a later edit reads the new text.
      await admin
        .from("briefs")
        .update({ headline: ctx.snapshot.headline, cta: ctx.snapshot.cta })
        .eq("id", ctx.snapshot.id)
        .eq("owner_id", owner);
    } else if (job.kind === "regenerate") {
      // The rewritten scene and photo become the brief's once their picture is
      // shown, so a failed regenerate leaves the brief matching the old one (E8).
      const b = ctx.snapshot;
      await admin
        .from("briefs")
        .update({ scene: b.scene, ...(b.reference_image_url ? { reference_image_url: b.reference_image_url } : {}) })
        .eq("id", b.id)
        .eq("owner_id", owner);
    }

    // The image that lost the comparison is never shown; drop its file.
    const losers = uploaded.filter((p) => p !== best.path);
    if (losers.length) await admin.storage.from(BUCKET).remove(losers);

    attempts.push({ phase: "finalize", ms: Date.now() - tf, ok: true });
    await admin
      .from("ads")
      .update({
        status: "ready",
        current_version_id: best.versionId,
        warning,
        error: null,
        layered: plan.layered,
        // The finished file was made from the old picture.
        final_path: null,
        final_url: null,
        // A layered ad's words are the user's, and may have changed while this drew.
        ...(plan.layered ? { text_tone: best.tone ?? "dark" } : { headline: ctx.snapshot.headline, cta: ctx.snapshot.cta }),
      })
      .eq("id", job.ad_id)
      .eq("owner_id", owner);
    await admin
      .from("jobs")
      .update({
        status: "succeeded",
        result_version_id: best.versionId,
        finished_at: new Date().toISOString(),
        heartbeat_at: new Date().toISOString(),
        attempts: attempts as unknown as JsonValue,
      })
      .eq("id", jobId)
      .eq("status", "running");
  } catch (error) {
    if (error instanceof SweptError) {
      // The sweep already failed the card; drop files no version will point at.
      if (uploaded.length) await admin.storage.from(BUCKET).remove(uploaded);
      return;
    }
    const message = error instanceof JobFailure ? error.message : MESSAGES.internal;
    if (!(error instanceof JobFailure)) console.error(`[job ${jobId}] failed`, error);
    if (uploaded.length) await admin.storage.from(BUCKET).remove(uploaded);
    const { data } = await admin
      .from("jobs")
      .update({ status: "failed", error: message, finished_at: new Date().toISOString(), attempts: attempts as unknown as JsonValue })
      .eq("id", jobId)
      .eq("status", "running")
      .select("id");
    // Failed, with any previous image kept as current (spec §1.6).
    if (data?.length) await admin.from("ads").update({ status: "failed", error: message }).eq("id", job.ad_id).eq("owner_id", owner);
  }
}

class SweptError extends Error {}

/**
 * What one job draws with: the input pictures, the models to try in order,
 * and the prompt for a model. A generate (or regenerate) sends the packshot
 * and may fall back; an edit sends the current image to the model that made
 * it, and never falls back (spec §4.4, D1.5).
 */
type DrawPlan = {
  /** A picture with no text, to set the words over (R11 D4). False: an edit of an ad whose image has its text drawn in. */
  layered: boolean;
  images: Buffer[];
  models: ImageModelId[];
  prompt: (model: ImageModelId, note: string | null) => string;
  refused: string;
  /** Already made, with no image model: the store's own photo. Its verdict is null when the vision model has to look (a cropped photo). */
  ready?: { image: Picture; verdict: Verdict | null };
};

/** The price tag's top edge, in pixels of the ad. Kept clear with the price off too: it can be switched on later. */
const PRICE_TOP = 1555;

/** The Store photo ad (spec §4.4): the store's own photo, laid out by code under the ad's real last line. */
async function storePhotoPlan(ctx: JobContext): Promise<DrawPlan> {
  const photo = ctx.referenceUrl ? await fetchReference(ctx.referenceUrl).catch(() => null) : null;
  if (!photo) throw new JobFailure(MESSAGES.noReference);
  const font = curatedFont(ctx.textFont) ?? (await ensureAdFont(ctx.brandId).catch(() => null));
  const t = Date.now();
  const headlineEnd = textBottom({ headline: ctx.headline, offer: ctx.offer, widths: font?.widths ?? FALLBACK_WIDTHS });
  const { png, how } = await layStorePhoto(photo, { headlineEnd, priceTop: PRICE_TOP });
  // On a plain backdrop code placed the product, so only the tone is left to measure.
  const c = how === "extended" ? judgePicture({ strayText: [], productTopPct: null, pastedBand: false }, await measureTone(png), STORE_PHOTO) : null;
  return {
    layered: true,
    images: [photo],
    models: [],
    prompt: () => `No image model: the store's own photo, ${how}. ${ctx.referenceUrl}`,
    refused: MESSAGES.refused,
    ready: {
      image: { model: STORE_PHOTO, png, ...AD_SIZE, ms: Date.now() - t, costUsd: null, warnings: [] },
      verdict: c && { ok: picturePassed(c), score: pictureScore(c), problems: c.problems, warning: pictureWarning(c), tone: c.tone, stored: c },
    },
  };
}

async function generatePlan(ctx: JobContext): Promise<DrawPlan> {
  const reference = ctx.referenceUrl ? await fetchReference(ctx.referenceUrl).catch(() => null) : null;
  if (!reference) throw new JobFailure(MESSAGES.noReference);
  return {
    layered: true,
    images: [reference],
    models: [MODELS.imageGenerate, MODELS.imageFallback] as ImageModelId[],
    prompt: (_model, note) => withNote(picturePrompt(ctx.promptInput), note),
    refused: MESSAGES.refused,
  };
}

async function editPlan(admin: Admin, owner: string, adId: string, input: JobInput, ctx: JobContext): Promise<DrawPlan> {
  if (!input.instruction || !input.source_version_id) throw new Error("edit job without an instruction or source version");
  const { data: source } = await admin
    .from("ad_versions")
    .select("model, image_path, ocr")
    .eq("id", input.source_version_id)
    .eq("ad_id", adId)
    .eq("owner_id", owner)
    .maybeSingle();
  if (!source) throw new JobFailure(MESSAGES.noSource);
  const { data: file, error } = await admin.storage.from(BUCKET).download(source.image_path);
  if (error || !file) throw new JobFailure(MESSAGES.noSource);
  // The model that made the version being edited, so an edit never changes
  // the look (D1.5). `imageEditCrossModel` stays null until #22 says otherwise.
  // A store's own photo had no model: the generate model takes over.
  const model = (MODELS.imageEditCrossModel ?? (source.model === STORE_PHOTO ? MODELS.imageGenerate : source.model)) as ImageModelId;
  if (!(model in IMAGE_MODELS)) throw new Error(`edit: unknown image model ${model}`);
  const instruction = input.instruction;
  const layered = isLayered(source.ocr);
  return {
    layered,
    images: [Buffer.from(await file.arrayBuffer())],
    models: [model],
    prompt: (m, note) =>
      withNote(
        layered
          ? pictureEditPrompt(instruction)
          : editPrompt({ instruction, brief: ctx.snapshot, priceText: ctx.priceText, placement: ctx.placement, size: IMAGE_MODELS[m].output }),
        note,
      ),
    refused: MESSAGES.refusedEdit,
  };
}

type Checked = { verdict: Verdict | null; tone: TextTone | null; attempts: TextAttempt[]; cost: number | null; error?: string };

async function pictureVerdict(png: Buffer, trace: Omit<AiTrace, "skill">): Promise<Checked> {
  const r = await checkPicture(png, trace);
  if (!r.ok) return { verdict: null, tone: r.tone, attempts: r.attempts, cost: null, error: r.error };
  const c: PictureCheck = r.check;
  return {
    verdict: { ok: picturePassed(c), score: pictureScore(c), problems: c.problems, warning: pictureWarning(c), tone: c.tone, stored: c },
    tone: c.tone,
    attempts: r.attempts,
    cost: c.cost_usd,
  };
}

/** The price line is checked too when the ad shows it (#83). */
async function textVerdict(png: Buffer, ctx: JobContext, trace: Omit<AiTrace, "skill">): Promise<Checked> {
  const r = await checkText(png, { headline: ctx.snapshot.headline, cta: ctx.snapshot.cta, price: ctx.priceText }, trace, ctx.placement);
  if (!r.ok) return { verdict: null, tone: null, attempts: r.attempts, cost: null, error: r.error };
  const o = r.result;
  return {
    verdict: { ok: passed(o), score: ocrScore(o), problems: o.problems, warning: passed(o) ? null : warningFor(o, ctx.placement), tone: null, stored: o },
    tone: null,
    attempts: r.attempts,
    cost: o.cost_usd,
  };
}

/** Whether a version is a text-free picture, from its stored check (`ad_versions.ocr`). */
export function isLayered(ocr: Json | null | undefined): boolean {
  return (ocr as { layered?: boolean } | null | undefined)?.layered === true;
}

/** Tries the plan's models in order, each only if at least 125 s are left. */
async function drawWithFallback(
  plan: DrawPlan,
  note: string | null,
  remaining: () => number,
  attempts: Attempt[],
  trace: AiTrace,
  models = plan.models,
): Promise<ImageResult> {
  let lastError: ImageCallError | null = null;
  const messageFor = (e: ImageCallError) => (e.kind === "refused" ? plan.refused : MESSAGES.busy);
  for (const model of models) {
    if (remaining() < LIMITS.job.minMsForImageCall) {
      throw new JobFailure(lastError ? messageFor(lastError) : MESSAGES.tooLong);
    }
    try {
      const image = await callImageModel(model, plan.prompt(model, note), plan.images, { ...trace, modelRequested: plan.models[0] });
      attempts.push({ phase: "image", model, ms: image.ms, ok: true, warnings: image.warnings.length ? image.warnings : undefined, cost_usd: image.costUsd });
      if (image.warnings.length) console.warn(`[job] ${model} warnings`, image.warnings);
      return image;
    } catch (error) {
      const e = error instanceof ImageCallError ? error : new ImageCallError(String(error), "busy", model, 0);
      attempts.push({ phase: "image", model, ms: e.ms, ok: false, error: `${e.kind}: ${e.message}`.slice(0, 300) });
      console.warn(`[job] ${model} failed (${e.kind}): ${e.message}`);
      lastError = e;
    }
  }
  throw new JobFailure(messageFor(lastError!));
}

function withNote(prompt: string, note: string | null): string {
  return note ? `${prompt}\n\n${note}` : prompt;
}

/** Upload, retried once (spec §4.4). */
async function upload(admin: Admin, path: string, png: Buffer, attempts: Attempt[]) {
  for (let i = 0; i < 2; i++) {
    const t = Date.now();
    const { error } = await admin.storage.from(BUCKET).upload(path, png, { contentType: "image/png", upsert: true });
    attempts.push({ phase: "upload", ms: Date.now() - t, ok: !error, error: error?.message });
    if (!error) return;
    console.warn(`[job] upload failed (${i + 1}/2): ${error.message}`);
  }
  throw new JobFailure(MESSAGES.upload);
}

function logText(attempts: Attempt[], text: TextAttempt[], ms: number, cost: number | null, error?: string) {
  if (!text.length) {
    attempts.push({ phase: "ocr", ms, ok: false, error });
    return;
  }
  text.forEach((a, i) =>
    attempts.push({ phase: "ocr", model: a.model, ms: a.ms, ok: a.ok, error: a.error, cost_usd: i === text.length - 1 && a.ok ? cost : undefined }),
  );
}

type JobContext = {
  brandId: string;
  campaignId: string | null;
  /** Stored as the version's `brief_snapshot`, with the placement it was drawn for. */
  snapshot: JobInput["brief_snapshot"];
  /** Where the ad runs (spec §6.3): the prompt's layout, the OCR band and the warning wording. */
  placement: AdPlacement;
  referenceUrl: string | null;
  currentVersionId: string | null;
  template: string | null;
  /** The words as they are on the ad now, which a Store photo is laid out under. */
  headline: string;
  textFont: string | null;
  offer: OfferText | null;
  priceText: string | null;
  promptInput: PicturePromptInput;
};

/** Everything the prompt needs, read for this owner only. */
async function loadJobContext(admin: Admin, owner: string, adId: string, input: JobInput): Promise<JobContext> {
  const { data: ad } = await admin
    .from("ads")
    .select(
      "id, current_version_id, brand_id, campaign_id, headline, text_font, products(title, product_type, price, compare_at_price, images), campaigns(rules, placement, offer), briefs(template)",
    )
    .eq("id", adId)
    .eq("owner_id", owner)
    .maybeSingle();
  const brandId = ad?.brand_id;
  if (!ad || !ad.products || !brandId) throw new Error(`ad ${adId} not found for its owner`);

  const [template] = ad.briefs?.template ? await loadTemplates(admin, [ad.briefs.template], owner) : [];
  const [{ data: brand }, { data: notes }, asked] = await Promise.all([
    admin
      .from("brands")
      .select("currency, brand_kits(name, colors, imagery_style, voice)")
      .eq("id", brandId)
      .eq("owner_id", owner)
      .maybeSingle(),
    admin
      .from("standing_notes")
      .select("text")
      .eq("owner_id", owner)
      .eq("brand_id", brandId)
      .eq("kind", "rule")
      .eq("status", "active"),
    // Has the user asked for a different picture in their own words? Not the one-click "Try a different picture".
    template
      ? admin.from("feedback").select("id", { count: "exact", head: true }).eq("owner_id", owner).eq("ad_id", adId).eq("route", "regenerate").eq("source", "chat")
      : null,
  ]);
  if (!brand) throw new Error(`brand of ad ${adId} not found for its owner`);
  // The brand's notes, then the campaign's own rules (spec §2.3).
  const rules = [
    ...(notes ?? []).map((n) => n.text),
    ...(ad.campaigns?.rules ?? []),
  ];

  const brief = input.brief_snapshot;
  // The snapshot's placement (an edit copies it from the version it edits), else the campaign's.
  const placement = toPlacement(brief.placement ?? ad.campaigns?.placement);
  const kit = brand.brand_kits;
  const voice = (kit?.voice ?? null) as KitVoice | null;
  const p = ad.products;
  return {
    brandId,
    campaignId: ad.campaign_id,
    snapshot: { ...brief, placement },
    placement,
    referenceUrl: brief.reference_image_url ?? packshotUrl(p.images),
    currentVersionId: ad.current_version_id,
    template: ad.briefs?.template ?? null,
    headline: ad.headline ?? brief.headline,
    textFont: ad.text_font,
    offer: offerText(ad.campaigns?.offer),
    priceText: brief.show_price ? priceText(p.price, p.compare_at_price, brand.currency) : null,
    promptInput: {
      product: { title: p.title, productType: p.product_type },
      scene: brief.scene,
      kit: {
        name: kit?.name ?? "",
        colors: (kit?.colors ?? null) as Partial<KitColors> | null,
        imageryStyle: kit?.imagery_style ?? null,
        voiceAdjectives: voice?.adjectives ?? [],
      },
      rules,
      template: template && templatePrompt(template, !!asked?.count),
    },
  };
}

/** The first packshot that isn't a GIF (spec §4.4, S1). */
function packshotUrl(images: Json): string | null {
  if (!Array.isArray(images)) return null;
  const list = (images as { url?: string; kind?: string }[]).filter((i) => i?.url && !/\.gif(\?|$)/i.test(i.url));
  return (list.find((i) => i.kind === "packshot") ?? list[0])?.url ?? null;
}
