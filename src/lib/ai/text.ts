// One text-model call with the text fallback (spec §4.2, D1.8): on a Gateway
// 429, a 5xx or a timeout, the same call is made once on the role's fallback
// (MODELS.researchFallback for research, MODELS.textFallback otherwise). Every one-shot text call (research, briefs, OCR) goes
// through here, so the fallback rule lives in one place.
import "server-only";
import { generateText, NoObjectGeneratedError } from "ai";
import { MODELS } from "@/lib/config";
import { recordAiCalls, type AiCall, type AiTrace } from "./calls";
import { inAiSpan, startAiSpan } from "./tracing";

type TextRole = Exclude<keyof typeof MODELS, `image${string}` | "textFallback" | "researchFallback" | "briefsFallback">;

/** The model a role falls back to: research has its own, the rest share `textFallback`. */
export function fallbackFor(role: TextRole): string {
  if (role === "research") return MODELS.researchFallback;
  if (role === "briefs" || role === "campaignBrief") return MODELS.briefsFallback;
  return MODELS.textFallback;
}

type CallOptions = Omit<Parameters<typeof generateText>[0], "model" | "abortSignal" | "maxRetries" | "tools">;

export type TextAttempt = { model: string; ms: number; ok: boolean; error?: string };

export type TextCallResult<OUTPUT> = {
  /** Structured output when `options.output` is set (validated by its schema), else the text. */
  output: OUTPUT;
  text: string;
  /** The model id that actually answered: the role's model or the fallback. */
  model: string;
  /** Gateway cost of the call that answered, in USD, when the Gateway reports it. */
  costUsd: number | null;
  /** Token usage of the call that answered (evals read the cached share). */
  usage: { inputTokens: number; outputTokens: number; cachedInputTokens: number };
  attempts: TextAttempt[];
};

export class TextCallError extends Error {
  constructor(
    message: string,
    readonly attempts: TextAttempt[],
    /** The last attempt's error, so callers can read its status (`statusCode`). */
    cause?: unknown,
  ) {
    super(message, { cause });
    this.name = "TextCallError";
  }
}

type CallSettings = { timeoutMs: number; fallbackTimeoutMs?: number; trace?: AiTrace; model?: string; fallback?: boolean };

/**
 * `generateText` for a model role, with one fallback attempt on
 * `fallbackFor(role)`.
 *
 * The primary call runs with `maxRetries: 0`: S3 saw the Gateway answer 429
 * "No access to this model at this time" for minutes, so the SDK's quick
 * retries would only delay the fallback (decisions.md, E3).
 *
 * Throws `TextCallError` when the fallback fails too, or when the primary
 * fails with an error a different model wouldn't fix (bad request, auth).
 *
 * With `trace`, every attempt is recorded in `ai_calls` (spec §3.2), after
 * the call and off the caller's path, and the attempts share one Braintrust
 * span named after the skill.
 *
 * `model` replaces the role's model and `fallback: false` turns the
 * fallback off. Only evals pass them (#85): a bake-off must see a
 * candidate's own failures, not the fallback's answer.
 */
export async function generateTextWithFallback<OUTPUT = string>(
  role: TextRole,
  options: CallOptions,
  settings: CallSettings,
): Promise<TextCallResult<OUTPUT>> {
  const { trace } = settings;
  if (!trace) return callWithFallback(role, options, settings);
  const span = startAiSpan(trace.skill, trace, promptText(options));
  return inAiSpan(span, async () => {
    const result = await callWithFallback<OUTPUT>(role, options, settings);
    span.log({ output: result.output, metadata: { answered_by: result.model }, metrics: costMetric(result.costUsd) });
    return result;
  });
}

async function callWithFallback<OUTPUT>(
  role: TextRole,
  options: CallOptions,
  { timeoutMs, fallbackTimeoutMs = timeoutMs, trace, model: modelOverride, fallback = true }: CallSettings,
): Promise<TextCallResult<OUTPUT>> {
  const attempts: TextAttempt[] = [];
  const primary = modelOverride ?? MODELS[role];
  const fallbackModel = fallbackFor(role);
  const calls: AiCall[] = [];
  const record = () => trace && recordAiCalls(trace, calls);

  const attempt = async (model: string, ms: number, maxRetries: number) => {
    const t0 = Date.now();
    try {
      const result = await generateText({
        ...options,
        model,
        maxRetries,
        abortSignal: AbortSignal.timeout(ms),
      } as Parameters<typeof generateText>[0]);
      // Read the output here, so a schema failure counts as this attempt's
      // failure and triggers the fallback.
      const output = (options.output ? result.output : result.text) as OUTPUT;
      attempts.push({ model, ms: Date.now() - t0, ok: true });
      calls.push({ modelRequested: primary, model, ms: Date.now() - t0, ok: true, usage: result.usage, providerMetadata: result.providerMetadata });
      const usage = {
        inputTokens: result.usage.inputTokens ?? 0,
        outputTokens: result.usage.outputTokens ?? 0,
        cachedInputTokens: result.usage.inputTokenDetails?.cacheReadTokens ?? 0,
      };
      return { output, text: result.text, costUsd: gatewayCost(result.providerMetadata), usage };
    } catch (error) {
      attempts.push({ model, ms: Date.now() - t0, ok: false, error: describe(error) });
      // A schema failure was still a billed call: keep its usage.
      const response = NoObjectGeneratedError.isInstance(error) ? error : undefined;
      calls.push({ modelRequested: primary, model, ms: Date.now() - t0, ok: false, error: describe(error), usage: response?.usage });
      throw error;
    }
  };

  try {
    const result = await attempt(primary, timeoutMs, 0);
    record();
    return { ...result, model: primary, attempts };
  } catch (error) {
    if (!fallback || !shouldFallBack(error)) {
      record();
      throw new TextCallError(`${primary} failed: ${describe(error)}`, attempts, error);
    }
    console.warn(`[text] ${role}: ${primary} failed (${describe(error)}), trying ${fallbackModel}`);
  }

  try {
    const result = await attempt(fallbackModel, fallbackTimeoutMs, 1);
    record();
    return { ...result, model: fallbackModel, attempts };
  } catch (error) {
    record();
    throw new TextCallError(`${primary} and ${fallbackModel} both failed: ${describe(error)}`, attempts, error);
  }
}

/** The prompt's text for the span's input; image parts are left out. */
function promptText({ prompt, messages }: CallOptions): string {
  const list = typeof prompt === "string" ? [{ content: prompt }] : (prompt ?? messages ?? []);
  return list
    .flatMap(({ content }) =>
      typeof content === "string" ? [content] : content.map((part) => (part.type === "text" ? part.text : `[${part.type}]`)),
    )
    .join("\n\n");
}

/** 429, 5xx, a timeout, or output that didn't match the schema. */
export function shouldFallBack(error: unknown): boolean {
  if (NoObjectGeneratedError.isInstance(error)) return true;
  if (isTimeout(error)) return true;
  const status = statusCode(error);
  if (status === undefined) {
    // No HTTP status: a dropped connection or a stream error. Another model
    // may well succeed.
    return true;
  }
  return status === 429 || status >= 500;
}

export function isTimeout(error: unknown): boolean {
  for (const e of chain(error)) {
    if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) return true;
  }
  return false;
}

export function statusCode(error: unknown): number | undefined {
  for (const e of chain(error)) {
    const s = (e as { statusCode?: unknown })?.statusCode;
    if (typeof s === "number") return s;
  }
  return undefined;
}

/** The error, its `lastError` (RetryError) and its `cause`s. */
/** `providerMetadata.gateway.cost` (USD, as a string or number), when present. */
export function gatewayCost(meta: unknown): number | null {
  const gw = (meta as { gateway?: { cost?: unknown; marketCost?: unknown } } | undefined)?.gateway;
  const v = gw?.cost ?? gw?.marketCost;
  const n = v === undefined || v === null || v === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** The Gateway's cost as a Braintrust metric (same name as in the evals). */
export function costMetric(costUsd: number | null): { cost_usd?: number } {
  return costUsd === null ? {} : { cost_usd: costUsd };
}

export function* chain(error: unknown): Generator<unknown> {
  let e: unknown = error;
  for (let i = 0; e && i < 5; i++) {
    yield e;
    const next = (e as { lastError?: unknown }).lastError ?? (e as { cause?: unknown }).cause;
    e = next;
  }
}

export function describe(error: unknown): string {
  const status = statusCode(error);
  const msg = error instanceof Error ? error.message : String(error);
  return `${status ? `${status} ` : ""}${msg}`.slice(0, 300);
}
