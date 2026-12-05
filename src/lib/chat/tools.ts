// The agent's tools (spec §4.2). E3 has `researchStore`; later issues add
// confirmSetup, writeBriefs, generateAds and the rest here.
import "server-only";
import { tool, type InferUITools, type UIMessage } from "ai";
import { z } from "zod";
import { runResearch } from "@/lib/research/run";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export function chatTools(supabase: Supabase, brandId: string) {
  return {
    researchStore: tool({
      description:
        "Research the brand's store: read the Shopify catalog, the site's colours and fonts, write the brand kit and pick 3 products. Takes about a minute and streams progress. Call it once, when the brand hasn't been researched yet or the user asks to retry.",
      inputSchema: z.object({ brandId: z.string().describe("The brand id from your instructions") }),
      // A chat belongs to one brand, so the tool only ever researches that
      // one, whatever id the model passes.
      async *execute(input) {
        if (input.brandId !== brandId) {
          yield { status: "failed" as const, lines: [], steps: [], ok: false, reason: `Use brandId ${brandId}.` };
          return;
        }
        yield* runResearch(supabase, brandId);
      },
    }),
  };
}

export type ChatTools = ReturnType<typeof chatTools>;
export type ChatUIMessage = UIMessage<never, never, InferUITools<ChatTools>>;
