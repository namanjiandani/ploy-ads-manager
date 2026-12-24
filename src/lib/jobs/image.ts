// One image-model call (spec §4.4 "Generation", §6.2). The call shape comes
// from IMAGE_MODELS: Sunburst (and Flux) through `generateImage`, Nano Banana
// through `generateText`, which returns the image in `result.files`.
import "server-only";
import { generateImage, generateText, NoImageGeneratedError } from "ai";
import sharp from "sharp";
import { recordAiCalls, type AiTrace } from "@/lib/ai/calls";
import { costMetric, describe, gatewayCost, isTimeout, statusCode } from "@/lib/ai/text";
import { inAiSpan, startAiSpan } from "@/lib/ai/tracing";
import { IMAGE_MODELS } from "@/lib/config";
import { LIMITS } from "@/lib/limits";

export type ImageModelId = keyof typeof IMAGE_MODELS;

export type ImageResult = {
  model: ImageModelId;
  /** PNG bytes, as stored (spec §3.2: `{version_id}.png`). */
  png: Buffer;
  width: number;
  height: number;
  ms: number;
  costUsd: number | null;
  warnings: string[];
};

/** Why an image call failed, in the two kinds the failure matrix (§4.4) tells apart. */
export class ImageCallError extends Error {
  constructor(
    message: string,
    readonly kind: "busy" | "refused",
    readonly model: string,
    readonly ms: number,
  ) {
    super(message);
    this.name = "ImageCallError";
  }
}

/**
 * Draws one image. `images` are the input pictures: the product packshot for
 * a generate, the current version for an edit. 120 s abort timeout and the
 * SDK's 2 retries (spec §4.4). With `trace`, the call is recorded in
 * `ai_calls` (spec §3.2) and gets a Braintrust span: the prompt and the
 * result's size and cost, never the pictures.
 */
export async function callImageModel(
  model: ImageModelId,
  prompt: string,
  images: Buffer[],
  trace?: AiTrace,
): Promise<ImageResult> {
  if (!trace) return drawImage(model, prompt, images);
  // The AI SDK traces `generateText` itself but not `generateImage`, whose
  // span is therefore the model call, with the model and tokens on it.
  const untraced = IMAGE_MODELS[model].call === "generateImage";
  const span = startAiSpan(trace.skill, trace, prompt, untraced ? "llm" : "task");
  span.log({ metadata: { model, input_images: images.length } });
  return inAiSpan(span, async () => {
    const r = await drawImage(model, prompt, images, trace, (usage) => {
      if (untraced) span.log({ metrics: { prompt_tokens: usage?.inputTokens, completion_tokens: usage?.outputTokens } });
    });
    span.log({ output: { width: r.width, height: r.height, warnings: r.warnings }, metrics: costMetric(r.costUsd) });
    return r;
  });
}

type ImageUsage = { inputTokens?: number; outputTokens?: number };

async function drawImage(
  model: ImageModelId,
  prompt: string,
  images: Buffer[],
  trace?: AiTrace,
  onUsage?: (usage: ImageUsage | undefined) => void,
): Promise<ImageResult> {
  const settings = IMAGE_MODELS[model];
  const t0 = Date.now();
  let usage: ImageUsage | undefined;
  let providerMetadata: unknown;
  const record = (ok: boolean, error?: string) =>
    trace &&
    recordAiCalls(trace, [{ modelRequested: trace.modelRequested ?? model, model, ms: Date.now() - t0, ok, error, usage, providerMetadata }]);
  const abortSignal = AbortSignal.timeout(LIMITS.job.imageCallTimeoutMs);
  try {
    let bytes: Uint8Array;
    let warnings: unknown[];
    let costUsd: number | null;
    if (settings.call === "generateImage") {
      const r = await generateImage({
        model,
        prompt: images.length ? { text: prompt, images } : prompt,
        size: settings.size,
        providerOptions: "providerOptions" in settings ? settings.providerOptions : undefined,
        n: 1,
        maxRetries: 2,
        abortSignal,
      });
      usage = r.usage;
      providerMetadata = r.providerMetadata;
      bytes = r.image.uint8Array;
      warnings = r.warnings ?? [];
      costUsd = gatewayCost(r.providerMetadata);
    } else {
      const r = await generateText({
        model,
        messages: [
          {
            role: "user",
            content: [
              ...images.map((data) => ({ type: "file" as const, data, mediaType: mediaTypeOf(data) })),
              { type: "text" as const, text: prompt },
            ],
          },
        ],
        providerOptions: settings.providerOptions,
        maxRetries: 2,
        abortSignal,
      });
      usage = r.usage;
      providerMetadata = r.providerMetadata;
      const file = r.files.find((f) => f.mediaType?.startsWith("image/"));
      // A Gemini model that won't draw the brief answers with text only.
      if (!file) throw new ImageCallError(`No image returned: ${r.text.slice(0, 200)}`, "refused", model, Date.now() - t0);
      bytes = file.uint8Array;
      warnings = r.warnings ?? [];
      costUsd = gatewayCost(r.providerMetadata);
    }
    // Stored as PNG at the size the model returned (spec §6.2: no crop step).
    const image = sharp(bytes);
    const meta = await image.metadata();
    const png = meta.format === "png" ? Buffer.from(bytes) : await image.png().toBuffer();
    record(true);
    onUsage?.(usage);
    return {
      model,
      png,
      width: meta.width ?? settings.output.width,
      height: meta.height ?? settings.output.height,
      ms: Date.now() - t0,
      costUsd,
      warnings: warnings.map((w) => JSON.stringify(w)),
    };
  } catch (error) {
    const e =
      error instanceof ImageCallError
        ? error
        : new ImageCallError(describe(error), isRefusal(error) ? "refused" : "busy", model, Date.now() - t0);
    record(false, `${e.kind}: ${e.message}`);
    throw e;
  }
}

/** The reference is a JPEG; an edit sends the stored PNG of the current version. */
function mediaTypeOf(data: Buffer): string {
  return data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) ? "image/png" : "image/jpeg";
}

/**
 * A content-filter refusal: `NoImageGeneratedError` with no retryable cause,
 * or a 4xx whose message names moderation or safety. Everything else (429,
 * 5xx, a timeout, a dropped connection) counts as "busy".
 */
function isRefusal(error: unknown): boolean {
  if (isTimeout(error)) return false;
  const status = statusCode(error);
  if (status === 429 || (status !== undefined && status >= 500)) return false;
  if (NoImageGeneratedError.isInstance(error)) return true;
  const text = describe(error).toLowerCase();
  return status !== undefined && /moderat|safety|content polic|blocked|refus|not allowed/.test(text);
}

/**
 * The product packshot as the model's reference (spec §4.4): from the
 * Shopify CDN with `&width=2048`, GIFs excluded, flattened to JPEG as in S2.
 * Returns null when there is no usable still.
 */
export async function fetchReference(url: string): Promise<Buffer | null> {
  const u = new URL(url);
  if (/\.gif$/i.test(u.pathname)) return null;
  u.searchParams.set("width", "2048");
  const res = await fetch(u, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Reference image ${res.status}`);
  if ((res.headers.get("content-type") ?? "").includes("gif")) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  return sharp(buf).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer();
}
