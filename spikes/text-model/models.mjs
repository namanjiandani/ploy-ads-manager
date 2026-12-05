// Candidate models. Ids come from the live Gateway catalog
// (GET https://ai-gateway.vercel.sh/v1/models, saved as out/catalog-raw.json on
// 2026-12-04). Every model here is type "language" and carries both the
// "tool-use" and "structured-output" tags. Run `node models.mjs` to re-check.
//
// No reasoning/effort or temperature settings are passed: every model runs on
// its Gateway defaults, so latency and cost reflect what a default call costs.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const MODELS = [
  {
    id: "anthropic/claude-fable-5.2",
    family: "Anthropic",
    tier: "flagship",
    why: "Newest and highest Anthropic tier on the Gateway (released 2026-11-08, above Opus 5.5 in price). Always-on adaptive thinking.",
  },
  {
    id: "anthropic/claude-haiku-5.5",
    family: "Anthropic",
    tier: "fast",
    why: "Anthropic's current low-cost tier (2026-10-06); first Haiku with adjustable effort. Cheapest Anthropic model with tools + structured output.",
  },
  {
    id: "openai/gpt-6.2-astra",
    family: "OpenAI",
    tier: "flagship",
    why: "OpenAI's newest frontier model (2026-11-16), top of the GPT-6.2 line (Astra > Sol).",
  },
  {
    id: "openai/gpt-6-luna",
    family: "OpenAI",
    tier: "fast",
    why: "OpenAI's current efficient tier ('focused, high-volume tasks'), same price point as Haiku 5.5. No 6.1/6.2 Luna exists yet.",
  },
  {
    id: "google/gemini-4-carbon",
    family: "Google",
    tier: "flagship",
    why: "Highest-priced Gemini 4 model (2026-11-09), positioned for sustained agentic workflows and multi-step plans. Neon (2026-11-17) is newer but described as Google's 'fast' reasoning model.",
  },
  {
    id: "google/gemini-4-hydrogen",
    family: "Google",
    tier: "fast",
    why: "Gemini 4's fast multimodal model (2026-11-11). Chosen over gemini-3.8-flash (half the price) to keep every family on its current generation; Google has no Gemini 4 Flash/Lite yet.",
  },
];

export function catalog() {
  const raw = JSON.parse(readFileSync(path.join(here, "out/catalog-raw.json"), "utf8"));
  return new Map(raw.data.map((m) => [m.id, m]));
}

// USD per token from the catalog snapshot.
export function pricing(id) {
  const m = catalog().get(id);
  const p = m?.pricing ?? {};
  return {
    input: Number(p.input ?? 0),
    output: Number(p.output ?? 0),
    cacheRead: p.input_cache_read != null ? Number(p.input_cache_read) : null,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cat = catalog();
  for (const m of MODELS) {
    const c = cat.get(m.id);
    const ok = c && c.type === "language" && c.tags.includes("tool-use") && c.tags.includes("structured-output");
    const p = pricing(m.id);
    console.log(
      `${ok ? "ok " : "BAD"} ${m.id.padEnd(30)} in $${(p.input * 1e6).toFixed(2)}/M out $${(p.output * 1e6).toFixed(2)}/M`,
    );
  }
}
