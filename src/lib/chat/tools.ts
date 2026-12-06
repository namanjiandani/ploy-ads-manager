// The agent's tools (spec §4.2). E3 has `researchStore`, E4 `confirmSetup`,
// E5 `writeBriefs` and `generateAds`; later issues add the rest here.
import "server-only";
import { tool, type InferUITools, type UIMessage } from "ai";
import { z } from "zod";
import { startGeneration } from "@/lib/briefs/generate";
import { ANGLES, type Angle } from "@/lib/briefs/rules";
import { writeBriefs } from "@/lib/briefs/write";
import { LIMITS } from "@/lib/limits";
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

    // Spec §4.2, §4.3: per product in parallel; a product that fails comes
    // back with an `error` and the others go ahead. Never throws.
    writeBriefs: tool({
      description:
        "Write ad briefs for a confirmed campaign: per product, briefs with different selling angles, saved for the user to review. Takes 10-30 s. Call it right after confirmSetup returns a campaignId, or for 'More for <product>' with productIds set to that product and excludeAngles set to the angles it already has.",
      inputSchema: z.object({
        campaignId: z.string(),
        productIds: z.array(z.string()).optional().describe("Product ids from the campaign; omit for all its products"),
        perProduct: z
          .number()
          .int()
          .min(LIMITS.briefsPerProduct.min)
          .max(LIMITS.briefsPerProduct.max)
          .default(LIMITS.briefsPerProduct.default),
        excludeAngles: z.array(z.enum(ANGLES as [Angle, ...Angle[]])).optional(),
      }),
      async execute(input) {
        try {
          return await writeBriefs(supabase, brandId, input);
        } catch (error) {
          console.error("[chat] writeBriefs failed", error);
          return { ok: false, briefIds: [], perProduct: [], error: "Brief writing failed on our side." };
        }
      },
    }),

    // Pause 2 (spec §2.1): `toolApproval: 'user-approval'` is set for this
    // tool in the chat route. The work panel shows the brief editor while
    // the approval waits. On approval it reads the saved briefs, not this
    // input (the user may have edited, removed or added some).
    generateAds: tool({
      description:
        "Ask the user to review the proposed briefs and start generating one ad per brief. The brief editor opens on the right with Generate and Cancel. Call it after writeBriefs, when at least one product has briefs. It generates the campaign's briefs as the user leaves them in the editor.",
      // No briefIds (spec §4.2 had them): approval reads the saved briefs,
      // which the editor can change, and in testing the model compared the
      // ids it passed with what was generated and misreported the result.
      inputSchema: z.object({ campaignId: z.string() }),
      async execute({ campaignId }) {
        try {
          const result = await startGeneration(supabase, brandId, campaignId);
          if (!result.ok) return { adIds: [], error: result.error };
          return { adIds: result.adIds, perProduct: result.perProduct, summary: result.summary };
        } catch (error) {
          console.error("[chat] generateAds failed", error);
          return { adIds: [], error: "Starting the ads failed on our side." };
        }
      },
    }),
  };
}

export type ChatTools = ReturnType<typeof chatTools>;
export type ChatUIMessage = UIMessage<never, never, InferUITools<ChatTools>>;
