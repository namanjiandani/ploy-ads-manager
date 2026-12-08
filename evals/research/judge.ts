// brand_fit_vs_golden (#85): an LLM judge comparing the kit's one-liner,
// audience and voice with the hand-written golden. Pinned model and
// temperature 0. The judge is a Google model, outside the bake-off's
// Anthropic and OpenAI candidates, so no candidate grades its own family.
import { generateText, Output } from "ai";
import { z } from "zod";
import { gatewayCost } from "@/lib/ai/text";
import type { Golden } from "./golden";
import type { Attempt } from "./harness";

export const JUDGE_MODEL = "google/gemini-2.5-pro";

const Verdict = z.object({
  one_liner: z.number().int().min(1).max(5),
  audience: z.number().int().min(1).max(5),
  voice: z.number().int().min(1).max(5),
  notes: z.string().describe("One or two sentences: the biggest difference from the reference"),
});

const RUBRIC = `You grade a brand kit that an AI wrote from a store's website, against a reference written by a person who read the same site.

Score each field from 1 to 5:
5 = says the same thing as the reference (wording may differ), nothing wrong or invented
4 = right in substance, misses a detail or adds a minor, plausible one
3 = partly right: a real aspect is missing or something is over- or under-stated
2 = mostly off: generic, or centred on the wrong thing (for example a seasonal promotion)
1 = wrong or invented

Judge meaning, not style or length. Time-limited promotions in a field count against it. Answer with the JSON only.`;

export async function judge(a: Attempt, g: Golden): Promise<{ score: number; verdict: z.infer<typeof Verdict>; costUsd: number | null } | null> {
  if (!a.kit || !a.raw) return null;
  const prompt = `REFERENCE
one_liner: ${g.one_liner}
audience: ${g.audience}
voice: ${g.voice}
facts the site states: ${g.facts.join("; ")}

KIT
one_liner: ${a.kit.one_liner ?? "(empty)"}
audience: ${a.kit.audience ?? "(empty)"}; segments: ${a.raw.audience.segments.join(", ")}
voice: adjectives ${a.kit.voice?.adjectives.join(", ") ?? "(none)"}; sample lines: ${(a.kit.voice?.sample_lines ?? []).map((l) => `"${l}"`).join(" / ") || "(none)"}`;
  const result = await generateText({
    model: JUDGE_MODEL,
    system: RUBRIC,
    prompt,
    temperature: 0,
    output: Output.object({ schema: Verdict, name: "verdict" }),
    maxRetries: 2,
  });
  const v = result.output;
  return { score: (v.one_liner + v.audience + v.voice - 3) / 12, verdict: v, costUsd: gatewayCost(result.providerMetadata) };
}
