// The agent's tools (spec §4.2). E3 has `researchStore`, E4 `confirmSetup`;
// later issues add writeBriefs, generateAds and the rest here.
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

    // Pause 1 (spec §2.1): no `execute`. The client shows the setup screen,
    // saves it with a server action on Confirm, then gives this call its
    // output with `addToolOutput({ campaignId })`.
    confirmSetup: tool({
      description:
        "Open the setup screen in the work panel, where the user checks the brand kit and the campaign's products, then clicks Confirm. Call it right after researchStore succeeds (mode brand_and_campaign), or when the user asks for a new campaign on a brand that is already set up (mode campaign_only). It returns { campaignId } once the user confirms. Call it at most once per turn.",
      inputSchema: z.object({
        brandId: z.string().describe("The brand id from your instructions"),
        mode: z.enum(["brand_and_campaign", "campaign_only"]),
      }),
      outputSchema: z.object({ campaignId: z.string() }),
    }),
  };
}

export type ChatTools = ReturnType<typeof chatTools>;
export type ChatUIMessage = UIMessage<never, never, InferUITools<ChatTools>>;
