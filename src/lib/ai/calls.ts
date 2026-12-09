// `ai_calls` telemetry (spec §3.2, #194): one row per model call, written
// after the call and never on the user's path. A failed write is logged and
// dropped; it never fails the call it describes.
import "server-only";
import type { LanguageModelUsage } from "ai";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { describe, gatewayCost } from "./text";
import { PROMPT_VERSIONS, type Skill } from "./prompt-versions";

/** What a call was for. `brandId` is enough to find the owner. */
export type AiTrace = {
  skill: Skill;
  brandId: string | null;
  /** Known in jobs (admin client); otherwise looked up from the brand. */
  ownerId?: string | null;
  runId?: string | null;
  adId?: string | null;
  jobId?: string | null;
  chatId?: string | null;
  /** A version other than the skill's (image_generate@4 when the job drew from an art-direction plan). */
  promptVersion?: string;
  /** Image jobs pick the fallback model themselves: the plan's first model. */
  modelRequested?: string;
};

/** One call, as the call site saw it. */
export type AiCall = {
  /** The model the code asked for (the role's model, before any fallback). */
  modelRequested: string;
  /** The model that answered, or was tried and failed. */
  model: string;
  ms: number;
  ok: boolean;
  error?: string | null;
  usage?: Partial<Pick<LanguageModelUsage, "inputTokens" | "outputTokens" | "inputTokenDetails">> | null;
  providerMetadata?: unknown;
  /** Session turns: the step number within the turn. */
  step?: number | null;
};

type Insert = Database["public"]["Tables"]["ai_calls"]["Insert"];

/**
 * Records calls in the background: inside a request (or a job's `after()`)
 * through `after()`, so a serverless instance stays up for the write;
 * outside one (a script), as a floating promise.
 */
export function recordAiCalls(trace: AiTrace, calls: AiCall[]): void {
  if (!calls.length) return;
  const write = insert(trace, calls).catch((error) => console.error("[ai_calls] write failed", error));
  try {
    after(write);
  } catch {
    // Not in a request scope; the promise above is already running.
  }
}

// Brand → owner, per server instance. A brand never changes owner.
const owners = new Map<string, string>();

async function insert(trace: AiTrace, calls: AiCall[]): Promise<void> {
  const admin = createAdminClient();
  let ownerId = trace.ownerId ?? (trace.brandId ? owners.get(trace.brandId) : undefined);
  if (!ownerId && trace.brandId) {
    const { data } = await admin.from("brands").select("owner_id").eq("id", trace.brandId).maybeSingle();
    ownerId = data?.owner_id;
    if (ownerId) owners.set(trace.brandId, ownerId);
  }
  if (!ownerId) {
    console.warn("[ai_calls] no owner for", trace);
    return;
  }
  const rows: Insert[] = calls.map((c) => {
    const gw = gateway(c.providerMetadata);
    return {
      owner_id: ownerId,
      skill: trace.skill,
      prompt_version: trace.promptVersion ?? PROMPT_VERSIONS[trace.skill],
      model_requested: c.modelRequested,
      model: c.model,
      provider: gw.provider,
      generation_id: gw.generationId,
      step: c.step ?? null,
      brand_id: trace.brandId,
      run_id: trace.runId ?? null,
      ad_id: trace.adId ?? null,
      job_id: trace.jobId ?? null,
      chat_id: trace.chatId ?? null,
      input_tokens: int(c.usage?.inputTokens),
      output_tokens: int(c.usage?.outputTokens),
      cached_input_tokens: int(c.usage?.inputTokenDetails?.cacheReadTokens),
      cache_write_tokens: int(c.usage?.inputTokenDetails?.cacheWriteTokens),
      cost_usd: gatewayCost(c.providerMetadata),
      ms: Math.round(c.ms),
      ok: c.ok,
      error: c.error ? c.error.slice(0, 500) : null,
    };
  });
  const { error } = await admin.from("ai_calls").insert(rows);
  if (error) console.error("[ai_calls] insert failed", error.message);
}

function int(n: number | undefined | null): number | null {
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n) : null;
}

/**
 * `providerMetadata.gateway`: `routing` is the provider that served the call
 * (a string, or an object with `finalProvider` in newer Gateway versions);
 * `generationId` links to the Gateway's own logs.
 */
function gateway(meta: unknown): { provider: string | null; generationId: string | null } {
  const gw = (meta as { gateway?: Record<string, unknown> } | undefined)?.gateway;
  const routing = gw?.routing as string | { finalProvider?: unknown; resolvedProvider?: unknown } | undefined;
  const provider =
    typeof routing === "string" ? routing : (routing?.finalProvider ?? routing?.resolvedProvider ?? null);
  const generationId = gw?.generationId ?? gw?.generation_id ?? null;
  return {
    provider: typeof provider === "string" ? provider : null,
    generationId: typeof generationId === "string" ? generationId : null,
  };
}

/**
 * `streamText` callbacks that record one row per step of a session turn
 * (each step is one model call). Spread into the `streamText` options. The
 * step's `responseTimeMs` is the model call alone, without tool execution.
 */
export function stepTelemetry(trace: AiTrace, modelRequested: string) {
  const started = new Map<number, number>();
  return {
    onStepStart: (e: { stepNumber: number }) => {
      started.set(e.stepNumber, Date.now());
    },
    onStepEnd: (step: {
      stepNumber: number;
      model: { modelId: string };
      usage: LanguageModelUsage;
      providerMetadata: unknown;
      performance?: { responseTimeMs?: number };
    }) => {
      const ms = step.performance?.responseTimeMs ?? Date.now() - (started.get(step.stepNumber) ?? Date.now());
      recordAiCalls(trace, [
        {
          modelRequested,
          model: step.model.modelId,
          ms,
          ok: true,
          usage: step.usage,
          providerMetadata: step.providerMetadata,
          step: step.stepNumber,
        },
      ]);
    },
    onStepError: (e: { stepNumber: number; modelId: string; error: unknown }) => {
      recordAiCalls(trace, [
        {
          modelRequested,
          model: e.modelId,
          ms: Date.now() - (started.get(e.stepNumber) ?? Date.now()),
          ok: false,
          error: describe(e.error),
          step: e.stepNumber,
        },
      ]);
    },
  };
}
