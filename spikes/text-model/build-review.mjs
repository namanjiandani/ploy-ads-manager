// Build review.html: every output side by side, by model, task and run, with
// latency, cost and the automatic checks, plus score inputs and a blind mode.
// Run after run.mjs and check.mjs. All data is inlined; no network needed.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { HERE, OUT, slug } from "./harness.mjs";
import { MODELS } from "./models.mjs";
import { PRODUCTS, LIMITS } from "./inputs.mjs";

const checks = JSON.parse(readFileSync(path.join(OUT, "checks.json"), "utf8"));
const summary = JSON.parse(readFileSync(path.join(OUT, "summary.json"), "utf8"));
const claimsPath = path.join(OUT, "claims-review.json");
const claims = existsSync(claimsPath) ? JSON.parse(readFileSync(claimsPath, "utf8")) : {};

const metrics = (r) => ({
  totalSec: +(r.totalMs / 1000).toFixed(1),
  ttftSec: r.calls[0]?.ttftVisibleMs != null ? +(r.calls[0].ttftVisibleMs / 1000).toFixed(1) : null,
  costUsd: +r.costUsd.toFixed(5),
  outTokens: r.calls.reduce((n, c) => n + (c.usage?.outputTokens ?? 0), 0),
  reasoningTokens: r.calls.reduce((n, c) => n + (c.usage?.outputTokenDetails?.reasoningTokens ?? 0), 0),
  calls: r.calls.length,
  errors: r.calls.filter((c) => c.error).map((c) => c.error.slice(0, 200)),
  retried: Boolean(r.failedAttempts),
});

function runsFor(task, id) {
  const dir = path.join(OUT, task, slug(id));
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^run-\d+\.json$/.test(f)).sort().map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));
}

const data = { models: MODELS.map(({ id, family, tier, why }) => ({ id, family, tier, why })), products: PRODUCTS, limits: LIMITS, summary, brand: {}, briefs: {}, chat: {} };
for (const m of MODELS) {
  const ck = (task) => checks[`${task}/${m.id}`] ?? [];
  data.brand[m.id] = runsFor("brand", m.id).map((r, i) => ({ run: r.run, output: r.output, checks: ck("brand")[i]?.checks, claims: claims[m.id]?.[r.run] ?? null, ...metrics(r) }));
  data.briefs[m.id] = runsFor("briefs", m.id).map((r, i) => ({
    run: r.run,
    output: r.output,
    checks: ck("briefs")[i]?.checks,
    perProduct: Object.fromEntries(r.calls.map((c) => [c.product, { totalSec: +(c.totalMs / 1000).toFixed(1), ttftSec: c.ttftVisibleMs != null ? +(c.ttftVisibleMs / 1000).toFixed(1) : null, costUsd: c.cost?.usd }])),
    ...metrics(r),
  }));
  data.chat[m.id] = runsFor("chat", m.id).map((r) => ({
    run: r.run,
    checks: r.checks,
    trace: r.trace.map((t) =>
      t.model
        ? { turn: t.turn, text: t.text, toolCalls: t.toolCalls, toolResults: t.toolResults, approvalRequests: t.approvalRequests, stoppedBy: t.stoppedBy, clientReplies: t.clientReplies, totalSec: +(t.totalMs / 1000).toFixed(1), ttftSec: t.ttftVisibleMs != null ? +(t.ttftVisibleMs / 1000).toFixed(1) : null, costUsd: t.cost?.usd, error: t.error }
        : { turn: t.turn, note: t.note },
    ),
    ...metrics(r),
  }));
}
const { SCRIPT } = await import("./task-chat.mjs");
data.script = SCRIPT;

const template = readFileSync(path.join(HERE, "review.template.html"), "utf8");
const html = template.replace("/*__DATA__*/null", JSON.stringify(data).replace(/</g, "\\u003c"));
writeFileSync(path.join(HERE, "review.html"), html);
console.log(`wrote review.html (${(html.length / 1024).toFixed(0)} KB)`);
