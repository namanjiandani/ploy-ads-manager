// One timed model call through the AI Gateway with AI SDK v7 `streamText`.
// Records time to first token, total time, usage, Gateway cost and whatever
// the call produced (text, structured output, tool calls, approval requests).
import { streamText } from "ai";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pricing } from "./models.mjs";
import "./env.mjs";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, "out");

const VISIBLE = new Set(["text-delta", "tool-input-start", "tool-input-delta", "tool-call"]);

export async function call(opts) {
  const t0 = performance.now();
  let ttftAny = null; // first token of any kind, reasoning included
  let ttftVisible = null; // first text or tool-call token
  const partTypes = {};
  const streamErrors = [];
  const streamToolResults = [];
  const rec = { model: opts.model, startedAt: new Date().toISOString() };
  try {
    const r = streamText({
      maxRetries: 0, // run.mjs retries whole runs, so latency here is one attempt
      abortSignal: AbortSignal.timeout(opts.timeoutMs ?? 300_000),
      ...opts,
    });
    for await (const p of r.stream) {
      partTypes[p.type] = (partTypes[p.type] ?? 0) + 1;
      const now = performance.now() - t0;
      if (ttftAny == null && (p.type.endsWith("-delta") || p.type === "tool-call")) ttftAny = now;
      if (ttftVisible == null && VISIBLE.has(p.type)) ttftVisible = now;
      if (p.type === "error") streamErrors.push(String(p.error?.message ?? p.error));
      // Approved tools run at the start of the *next* call and do not show up
      // in steps[].toolResults, so collect results from the stream itself.
      if (p.type === "tool-result") streamToolResults.push({ toolName: p.toolName, toolCallId: p.toolCallId, output: p.output });
    }
    rec.totalMs = performance.now() - t0;
    rec.ttftAnyMs = ttftAny;
    rec.ttftVisibleMs = ttftVisible;
    rec.partTypes = partTypes;
    if (streamErrors.length) rec.streamErrors = streamErrors;

    const steps = await r.steps;
    rec.text = await r.text;
    rec.stoppedBy = await r.stoppedBy;
    rec.finishReason = await r.finishReason;
    rec.usage = await r.totalUsage;
    rec.steps = steps.length;
    rec.toolCalls = steps.flatMap((s) => s.toolCalls.map((c) => ({ toolName: c.toolName, toolCallId: c.toolCallId, input: c.input })));
    rec.toolResults = streamToolResults;
    rec.approvalRequests = steps.flatMap((s) =>
      s.content.filter((c) => c.type === "tool-approval-request").map((c) => ({ approvalId: c.approvalId, toolCallId: c.toolCall?.toolCallId, toolName: c.toolCall?.toolName, isAutomatic: c.isAutomatic })),
    );
    rec.reasoningChars = steps.reduce((n, s) => n + (s.reasoningText?.length ?? 0), 0);
    rec.warnings = steps.flatMap((s) => s.warnings ?? []);
    rec.responseMessages = await r.responseMessages;
    const gw = steps.map((s) => s.providerMetadata?.gateway).filter(Boolean);
    rec.gateway = gw.map((g) => ({ cost: g.cost, marketCost: g.marketCost, routing: g.routing?.finalProvider ?? g.routing?.resolvedProvider }));
    if (opts.output) {
      try {
        rec.output = await r.output;
        rec.outputValid = true;
      } catch (e) {
        rec.output = null;
        rec.outputValid = false;
        rec.outputError = String(e.message).slice(0, 500);
      }
    }
  } catch (e) {
    rec.totalMs = performance.now() - t0;
    // The SDK's own error is a generic "No output generated"; the Gateway's
    // message (e.g. 429 rate_limit_exceeded) arrives as a stream error part.
    rec.error = String(streamErrors[0] ?? e?.message ?? e).slice(0, 1000);
    rec.streamErrors = streamErrors;
    rec.rateLimited = streamErrors.some((m) => /rate.?limit|no access to this model at this time/i.test(m));
  }
  rec.cost = cost(opts.model, rec);
  return rec;
}

// Prefer the cost the Gateway reports; fall back to usage x catalog price.
function cost(model, rec) {
  const reported = (rec.gateway ?? []).map((g) => Number(g.cost)).filter((n) => Number.isFinite(n));
  if (reported.length && reported.length === (rec.gateway ?? []).length) {
    return { usd: reported.reduce((a, b) => a + b, 0), source: "gateway" };
  }
  const u = rec.usage;
  if (!u) return { usd: 0, source: "none" };
  const p = pricing(model);
  const cacheRead = u.inputTokenDetails?.cacheReadTokens ?? u.cachedInputTokens ?? 0;
  const inTok = (u.inputTokens ?? 0) - cacheRead;
  const usd = inTok * p.input + cacheRead * (p.cacheRead ?? p.input) + (u.outputTokens ?? 0) * p.output;
  return { usd, source: "catalog-price x usage" };
}

export function slug(model) {
  return model.replace("/", "__");
}

export function outPath(task, model, run) {
  return path.join(OUT, task, slug(model), `run-${run}.json`);
}

export function save(task, model, run, data) {
  const p = outPath(task, model, run);
  mkdirSync(path.dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify(data, null, 2));
  return p;
}

export function load(task, model, run) {
  const p = outPath(task, model, run);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
}

export const sum = (calls, k) => calls.reduce((n, c) => n + (c[k] ?? 0), 0);
