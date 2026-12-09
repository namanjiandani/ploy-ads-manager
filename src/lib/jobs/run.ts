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
import { IMAGE_GENERATE_WITH_PLAN } from "@/lib/ai/prompt-versions";
import type { TextAttempt } from "@/lib/ai/text";
import type { KitColors, KitFonts, KitVoice } from "@/lib/brand-kit";
import { IMAGE_MODELS, LIMITS, MODELS } from "@/lib/config";
import { toPlacement, type AdPlacement } from "@/lib/placement";
import { priceText } from "@/lib/price";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";

type JsonValue = NonNullable<Json>;
import { callImageModel, fetchReference, ImageCallError, type ImageModelId, type ImageResult } from "./image";
import { checkText, ocrScore, passed, TEXT_NOT_CHECKED, warningFor, type OcrResult } from "./ocr";
import { editPrompt, imagePrompt, retryNote, type ImagePromptInput } from "./prompt";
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

type Drawn = { image: ImageResult; prompt: string; path: string; versionId: string; ocr: OcrResult | null };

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
    const trace = { ownerId: owner, brandId: ctx.brandId, runId: ctx.runId, adId: job.ad_id, jobId };
    const imageTrace: AiTrace = {
      ...trace,
      skill: job.kind === "edit" ? "image_edit" : "image_generate",
      // A generate or regenerate drawn from an art-direction plan (Track 5).
      ...(job.kind !== "edit" && ctx.promptInput.artDirection ? { promptVersion: IMAGE_GENERATE_WITH_PLAN } : {}),
    };
    const plan = job.kind === "edit" ? await editPlan(admin, owner, job.ad_id, input, ctx) : await generatePlan(ctx);
    attempts.push({ phase: "prepare", ms: Date.now() - t0, ok: true });
    if (!(await beat("generating"))) return;

    // --- image, upload, ocr (first try) -----------------------------------
    // Generate, regenerate and edit all check the price line when the brief shows it (#83).
    const expected = { headline: ctx.promptInput.brief.headline, cta: ctx.promptInput.brief.cta, price: ctx.promptInput.priceText };
    const draw = async (note: string | null, models?: ImageModelId[]): Promise<Drawn> => {
      const image = await drawWithFallback(plan, note, remaining, attempts, imageTrace, models);
      if (!(await beat())) throw new SweptError();
      const versionId = randomUUID();
      const path = `${owner}/${job.ad_id}/${versionId}.png`;
      await upload(admin, path, image.png, attempts);
      uploaded.push(path);
      return { image, prompt: plan.prompt(image.model, note), path, versionId, ocr: null };
    };
    const check = async (d: Drawn) => {
      if (!(await beat("checking_text"))) throw new SweptError();
      const t = Date.now();
      const r = await checkText(d.image.png, expected, trace, ctx.placement);
      logText(attempts, r.attempts, Date.now() - t, r.ok ? r.result.cost_usd : null, r.ok ? undefined : r.error);
      if (r.ok) attempts.at(-1)!.problems = r.result.problems;
      d.ocr = r.ok ? r.result : null;
      return r.ok;
    };

    const first = await draw(null);
    let best = first;
    const checked = await check(first);

    // --- one retry on a miss (spec §4.4) ------------------------------------
    if (checked && first.ocr && !passed(first.ocr)) {
      if (remaining() >= LIMITS.job.minMsForImageCall) {
        if (!(await beat("generating"))) return;
        try {
          // The retry stays on the model that drew the first image: if that was
          // the fallback, the generate model just failed.
          const second = await draw(retryNote(first.ocr.problems), [first.image.model]);
          const ok = await check(second);
          if (ok && second.ocr && ocrScore(second.ocr) > ocrScore(first.ocr)) best = second;
        } catch (error) {
          if (error instanceof SweptError) throw error;
          // The first image is still good to show, with its warning.
          console.warn(`[job ${jobId}] retry failed, keeping the first image`, error);
        }
      }
    }

    // --- finalize ------------------------------------------------------------
    const tf = Date.now();
    const ocr = best.ocr;
    const warning = !ocr ? TEXT_NOT_CHECKED : passed(ocr) ? null : warningFor(ocr, ctx.placement);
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
      ocr: ocr ? ({ ...ocr, attempts: tries } as unknown as JsonValue) : ({ checked: false, attempts: tries } as JsonValue),
      cost_usd: cost > 0 ? Number(cost.toFixed(4)) : null,
      latency_ms: Date.now() - started,
    });
    if (versionError) throw new Error(`ad_versions insert: ${versionError.message}`);

    // An edit can change the headline or CTA: the brief follows the version
    // the ad now shows, so the card, a later edit and the agent read the new text.
    if (job.kind === "edit") {
      await admin
        .from("briefs")
        .update({ headline: ctx.snapshot.headline, cta: ctx.snapshot.cta })
        .eq("id", ctx.snapshot.id)
        .eq("owner_id", owner);
    } else if (job.kind === "regenerate") {
      // A regenerate's rewritten brief becomes the brief once its image is
      // shown, so a failed regenerate leaves the brief matching the old image (E8).
      const b = ctx.snapshot;
      await admin
        .from("briefs")
        .update({ angle: b.angle, headline: b.headline, cta: b.cta, scene: b.scene, show_price: b.show_price })
        .eq("id", b.id)
        .eq("owner_id", owner);
    }

    // The image that lost the comparison is never shown; drop its file.
    const losers = uploaded.filter((p) => p !== best.path);
    if (losers.length) await admin.storage.from(BUCKET).remove(losers);

    attempts.push({ phase: "finalize", ms: Date.now() - tf, ok: true });
    await admin
      .from("ads")
      .update({ status: "ready", current_version_id: best.versionId, warning, error: null })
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
  images: Buffer[];
  models: ImageModelId[];
  prompt: (model: ImageModelId, note: string | null) => string;
  refused: string;
};

async function generatePlan(ctx: JobContext): Promise<DrawPlan> {
  const reference = ctx.referenceUrl ? await fetchReference(ctx.referenceUrl).catch(() => null) : null;
  if (!reference) throw new JobFailure(MESSAGES.noReference);
  return {
    images: [reference],
    models: [MODELS.imageGenerate, MODELS.imageFallback] as ImageModelId[],
    prompt: (model, note) => withNote(imagePrompt({ ...ctx.promptInput, size: IMAGE_MODELS[model].output }), note),
    refused: MESSAGES.refused,
  };
}

async function editPlan(admin: Admin, owner: string, adId: string, input: JobInput, ctx: JobContext): Promise<DrawPlan> {
  if (!input.instruction || !input.source_version_id) throw new Error("edit job without an instruction or source version");
  const { data: source } = await admin
    .from("ad_versions")
    .select("model, image_path")
    .eq("id", input.source_version_id)
    .eq("ad_id", adId)
    .eq("owner_id", owner)
    .maybeSingle();
  if (!source) throw new JobFailure(MESSAGES.noSource);
  const { data: file, error } = await admin.storage.from(BUCKET).download(source.image_path);
  if (error || !file) throw new JobFailure(MESSAGES.noSource);
  // The model that made the version being edited, so an edit never changes
  // the look (D1.5). `imageEditCrossModel` stays null until #22 says otherwise.
  const model = (MODELS.imageEditCrossModel ?? source.model) as ImageModelId;
  if (!(model in IMAGE_MODELS)) throw new Error(`edit: unknown image model ${model}`);
  const instruction = input.instruction;
  return {
    images: [Buffer.from(await file.arrayBuffer())],
    models: [model],
    prompt: (m, note) =>
      withNote(
        editPrompt({ instruction, brief: ctx.promptInput.brief, priceText: ctx.promptInput.priceText, placement: ctx.placement, size: IMAGE_MODELS[m].output }),
        note,
      ),
    refused: MESSAGES.refusedEdit,
  };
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

type PromptBase = Omit<ImagePromptInput, "size">;

type JobContext = {
  brandId: string;
  runId: string | null;
  /** Stored as the version's `brief_snapshot`, with the placement it was drawn for. */
  snapshot: JobInput["brief_snapshot"];
  /** Where the ad runs (spec §6.3): the prompt's layout, the OCR band and the warning wording. */
  placement: AdPlacement;
  referenceUrl: string | null;
  currentVersionId: string | null;
  promptInput: PromptBase;
};

/** Everything the prompt needs, read for this owner only. */
async function loadJobContext(admin: Admin, owner: string, adId: string, input: JobInput): Promise<JobContext> {
  const { data: ad } = await admin
    .from("ads")
    .select(
      "id, current_version_id, brand_id, run_id, products(title, product_type, price, compare_at_price, images), ad_runs(rules, placement)",
    )
    .eq("id", adId)
    .eq("owner_id", owner)
    .maybeSingle();
  const brandId = ad?.brand_id;
  if (!ad || !ad.products || !brandId) throw new Error(`ad ${adId} not found for its owner`);

  const [{ data: brand }, { data: notes }] = await Promise.all([
    admin
      .from("brands")
      .select("currency, brand_kits(name, colors, fonts, imagery_style, voice)")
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
  ]);
  if (!brand) throw new Error(`brand of ad ${adId} not found for its owner`);
  // The brand's notes, then the run's own rules (spec §2.3).
  const rules = [
    ...(notes ?? []).map((n) => n.text),
    ...(ad.ad_runs?.rules ?? []),
  ];

  const brief = input.brief_snapshot;
  // The snapshot's placement (an edit copies it from the version it edits), else the run's.
  const placement = toPlacement(brief.placement ?? ad.ad_runs?.placement);
  const kit = brand.brand_kits;
  const voice = (kit?.voice ?? null) as KitVoice | null;
  const p = ad.products;
  return {
    brandId,
    runId: ad.run_id,
    snapshot: { ...brief, placement },
    placement,
    referenceUrl: brief.reference_image_url ?? packshotUrl(p.images),
    currentVersionId: ad.current_version_id,
    promptInput: {
      product: { title: p.title, productType: p.product_type },
      brief: { headline: brief.headline, cta: brief.cta, scene: brief.scene },
      priceText: brief.show_price ? priceText(p.price, p.compare_at_price, brand.currency) : null,
      kit: {
        name: kit?.name ?? "",
        colors: (kit?.colors ?? null) as Partial<KitColors> | null,
        fonts: (kit?.fonts ?? null) as Partial<KitFonts> | null,
        imageryStyle: kit?.imagery_style ?? null,
        voiceAdjectives: voice?.adjectives ?? [],
      },
      rules,
      placement,
      artDirection: brief.art_direction ?? null,
    },
  };
}

/** The first packshot that isn't a GIF (spec §4.4, S1). */
function packshotUrl(images: Json): string | null {
  if (!Array.isArray(images)) return null;
  const list = (images as { url?: string; kind?: string }[]).filter((i) => i?.url && !/\.gif(\?|$)/i.test(i.url));
  return (list.find((i) => i.kind === "packshot") ?? list[0])?.url ?? null;
}
