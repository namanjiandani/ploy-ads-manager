// Task 1: brand research. Raw Loopy scrapes in, R3's brand-kit fields out
// (docs/research/brand-kits.md section 3), as structured output.
import { Output } from "ai";
import { z } from "zod";
import { call } from "./harness.mjs";
import { BRAND_SOURCES } from "./inputs.mjs";

// R3 section 3, the inferred text fields only. Logo, colors and fonts are
// scraped, not inferred, so they are not part of this test. Each proof point
// and voice sample must quote its source, which is how R3's `provenance`
// field would be filled and how check.mjs finds invented claims.
export const BrandKit = z.object({
  name: z.string().describe("Brand name as customers see it"),
  one_liner: z.string().describe("What the brand sells and why it matters, at most 120 characters"),
  proof_points: z
    .array(
      z.object({
        claim: z.string().describe("A short, concrete, ad-ready claim"),
        source_quote: z.string().describe("Exact text copied from the sources that supports the claim"),
        source: z.string().describe("Which SOURCE number it came from, e.g. 'SOURCE 1'"),
      }),
    )
    .describe("Up to 5 concrete proof points"),
  audience: z.object({
    summary: z.string(),
    segments: z.array(z.string()).describe("2 to 4 segments"),
  }),
  voice: z.object({
    adjectives: z.array(z.string()).describe("Exactly 3 adjectives"),
    sample_lines: z.array(z.string()).describe("2 to 4 lines quoted exactly from the sources that show the voice"),
    avoid: z.array(z.string()).describe("Words or claims the ads should avoid, if the sources suggest any"),
  }),
  imagery_style: z.string().describe("What the brand's photos look like, to steer a generated scene"),
  default_cta: z.string().describe("A short call to action in the brand's voice, at most 4 words"),
});

export const INSTRUCTIONS = `You are the research step of an AI ads manager. You read what we scraped from a brand's website and fill in the brand kit that every later ad will be written from.

Rules:
- Use only the sources below. Do not add facts, numbers, certifications, materials or features that are not in them.
- proof_points: at most 5, the most concrete and ad-worthy. Copy the supporting text exactly into source_quote.
- voice.sample_lines must be exact quotes from the sources.
- one_liner: at most 120 characters, plain words, says what the product does for the customer.
- default_cta: at most 4 words.
- Some sources are LLM extractions by our scraper and may be wrong; prefer text the merchant wrote.`;

export async function runBrand(model) {
  const rec = await call({
    model,
    instructions: INSTRUCTIONS,
    prompt: `Fill in the brand kit for this store.\n\n${BRAND_SOURCES}`,
    output: Output.object({ schema: BrandKit, name: "brand_kit" }),
  });
  delete rec.responseMessages; // same content as output
  return { task: "brand", model, calls: [rec], output: rec.output ?? null, outputValid: rec.outputValid ?? false };
}
