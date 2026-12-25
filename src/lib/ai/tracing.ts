// Braintrust tracing of the app's model calls (spec §3.2). `ai_calls` stays
// the record for cost and reports; this shows what a call was told and what
// it said. Off unless BRAINTRUST_API_KEY is set. Text only: no image is sent.
import "server-only";
import { registerTelemetry } from "ai";
import { braintrustAISDKTelemetry, currentLogger, initLogger, NOOP_SPAN, setMaskingFunction, startSpan, withCurrent, type Span } from "braintrust";
import type { AiTrace } from "./calls";
import { omitFiles } from "./omit-files";
import { PROMPT_VERSIONS } from "./prompt-versions";

/**
 * Called once per server instance, from `src/instrumentation.ts`. After it,
 * the AI SDK reports every `generateText` and `streamText` (steps, tool
 * calls, tokens) by itself; `generateImage` has no telemetry, so
 * `callImageModel` logs its own span. Sending happens in the background
 * (the SDK uses Vercel's `waitUntil`).
 */
export function startTracing(): void {
  if (!process.env.BRAINTRUST_API_KEY) return;
  initLogger({
    projectName: "ploy-ads-manager",
    autoCaptureAttachments: false,
  });
  // No photos or ads (owner's decision). The option above covers input
  // pictures, but a picture Nano Banana returns was still sent as base64.
  setMaskingFunction(omitFiles);
  registerTelemetry(braintrustAISDKTelemetry());
}

/**
 * Starts the span that names one piece of work and carries its ids; the SDK's
 * own spans go under it when they start inside `withCurrent`. The caller ends
 * it. A no-op when tracing is off, and in evals, which log their own way.
 */
export function startAiSpan(name: string, ids: Partial<AiTrace>, input?: unknown, type: "task" | "llm" = "task"): Span {
  if (!currentLogger()) return NOOP_SPAN;
  return startSpan({
    name,
    type,
    event: {
      input,
      metadata: {
        environment: environment(),
        skill: ids.skill,
        prompt_version: ids.skill && PROMPT_VERSIONS[ids.skill],
        brand_id: ids.brandId,
        campaign_id: ids.campaignId,
        ad_id: ids.adId,
        job_id: ids.jobId,
        chat_id: ids.chatId,
      },
    },
  });
}

/** Runs `fn` inside a span from `startAiSpan`: logs what it throws, then ends the span. */
export async function inAiSpan<T>(span: Span, fn: () => Promise<T>): Promise<T> {
  try {
    return await withCurrent(span, fn);
  } catch (error) {
    span.log({ error });
    throw error;
  } finally {
    span.end();
  }
}

function environment(): string {
  return process.env.VERCEL_ENV ?? "development";
}
