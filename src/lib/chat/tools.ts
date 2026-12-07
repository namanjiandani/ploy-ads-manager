// The agent's tools (spec §4.2). E3 has `researchStore`, E4 `confirmSetup`,
// E5 `writeBriefs` and `generateAds`, E8 `editAd`, `regenerateAd` and
// `askUser`, E9 `proposeStandingNote`.
import "server-only";
import { tool, type InferUITools, type UIMessage } from "ai";
import { z } from "zod";
import { startGeneration } from "@/lib/briefs/generate";
import { ANGLES, type Angle } from "@/lib/briefs/rules";
import { writeBriefs } from "@/lib/briefs/write";
import { startRegenerate } from "@/lib/jobs/regenerate";
import { LIMITS } from "@/lib/limits";
import { noteInputSchema, saveStandingNote, type NoteSource } from "@/lib/notes/notes";
import { runResearch } from "@/lib/research/run";
import type { createClient } from "@/lib/supabase/server";
import { editAdForAgent } from "./ad-feedback";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** `source`: the user's message a standing note comes from (E9); empty when validating saved messages. */
export function chatTools(supabase: Supabase, brandId: string, source: NoteSource = NO_SOURCE) {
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
        "Open the setup screen in the work panel, then wait for the user to click Confirm. Call it right after researchStore succeeds, or when the user asks for a new campaign. The app decides what the screen shows: the brand kit and first campaign while the kit is a draft, only the new campaign once the kit is approved. It returns { campaignId } once the user confirms, or { cancelled: true } if they close a new-campaign screen. Call it at most once per turn.",
      // R7 D9: no `mode`. The screen follows brand_kits.kit_status, so the
      // model can't reopen the kit editor on an approved brand. Saved calls
      // from before still carry `mode`; the object strips it when validating.
      inputSchema: z.object({
        brandId: z.string().describe("The brand id from your instructions"),
        products: z
          .array(z.string())
          .max(LIMITS.productsPerCampaign.max)
          .optional()
          .describe(
            "Products the user named for this campaign, in their words (e.g. 'silky scarf'). The screen preselects the matches for the user to confirm. Omit when they named none",
          ),
      }),
      outputSchema: z.object({ campaignId: z.string().optional(), cancelled: z.boolean().optional() }),
    }),

    // R9 D10: no execute. The work panel opens the picker sheet on the
    // campaign with the named products selected; the user's Add (or close)
    // is the output. The agent never adds products without the screen.
    addProducts: tool({
      description:
        "Open the picker sheet to add products to an existing campaign, with the products the user named already selected, and wait for the user to click Add. Returns { productIds, titles } of what was added, or cancelled: true. Then write briefs for just those productIds and call generateAds with the same productIds.",
      inputSchema: z.object({
        campaignId: z.string().describe("The campaign to add to, from the current brand state"),
        products: z
          .array(z.string())
          .max(LIMITS.productsPerCampaign.max)
          .describe("The products the user named, in their words (e.g. 'merino band')"),
      }),
      outputSchema: z.object({
        productIds: z.array(z.string()),
        titles: z.array(z.string()),
        cancelled: z.boolean().optional(),
      }),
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
          .optional()
          .describe("Omit to use the campaign's Ideas per product setting"),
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
      inputSchema: z.object({
        campaignId: z.string(),
        productIds: z
          .array(z.string())
          .optional()
          .describe("Only these products' briefs: set it to the products just added to the campaign. Omit otherwise"),
      }),
      async execute({ campaignId, productIds }) {
        try {
          const result = await startGeneration(supabase, brandId, campaignId, { productIds });
          if (!result.ok) return { adIds: [], error: result.error };
          return { adIds: result.adIds, perProduct: result.perProduct, summary: result.summary };
        } catch (error) {
          console.error("[chat] generateAds failed", error);
          return { adIds: [], error: "Starting the ads failed on our side." };
        }
      },
    }),

    // Spec §2.2, §4.2: a local change to one ad's current image, on the
    // model that made it (E7's edit job). One call per ad.
    editAd: tool({
      description:
        "Edit one ad's current image for a local change: headline or button text, colour, light, warmth, a less busy background, removing an object. Uses the image model that made the ad, so the look stays the same. Refused for approved ads and ads that are updating. Starts a background job (about a minute) and returns straight away.",
      inputSchema: z.object({
        adId: z.string(),
        instruction: z
          .string()
          .min(1)
          .max(500)
          .describe('Starts with "Change only" and names exactly what changes, e.g. Change only the light to warmer, golden-hour tones. Quote new text exactly: Change only the headline to "Summer ready".'),
        feedbackText: z
          .string()
          .min(1)
          .max(1000)
          .describe("The user's own words for this change (after a quick reply, their message plus the option they picked), stored as the feedback"),
        headline: z.string().optional().describe("The new headline, only when the edit changes it (same text as quoted in instruction)"),
        cta: z.string().optional().describe("The new button text, only when the edit changes it"),
      }),
      async execute(input) {
        try {
          const r = await editAdForAgent(supabase, brandId, input);
          return r.ok ? { ok: true as const, jobId: r.jobId } : { ok: false as const, error: r.error };
        } catch (error) {
          console.error("[chat] editAd failed", error);
          return { ok: false as const, error: "Starting the edit failed on our side." };
        }
      },
    }),

    // Spec §2.2, §4.2: a concept change. The briefs model rewrites the brief
    // with the feedback, then the generate model draws a new image.
    regenerateAd: tool({
      description:
        "Rewrite one ad's brief with the user's feedback and draw a new image from it: a different scene, setting, pose, camera angle or lead message (\"show it in someone's hand\", \"lead with the sale\"). Takes 10-30 s to rewrite, then the image renders in the background (about a minute). Refused for approved ads and ads that are updating.",
      inputSchema: z.object({
        adId: z.string(),
        feedbackText: z.string().min(1).max(1000).describe("What the user wants changed, in their words"),
      }),
      async execute(input) {
        try {
          return await startRegenerate(supabase, brandId, input);
        } catch (error) {
          console.error("[chat] regenerateAd failed", error);
          return { ok: false as const, error: "Starting the new image failed on our side. The ad is unchanged." };
        }
      },
    }),

    // Spec §2.3, §4.2: a rule for every later brief and image.
    // `toolApproval: 'user-approval'` is set for this tool in the chat route,
    // so `execute` runs only after the user clicks Save on the card.
    proposeStandingNote: tool({
      description:
        "Propose a standing note: a rule the user wants for every future ad (\"never say grip\", \"no dark backgrounds\", \"always show it in use\"). The chat shows a card with Save and Don't save; the note is saved only if they click Save. It changes new briefs and images only, never existing ads.",
      inputSchema: noteInputSchema,
      async execute(input) {
        try {
          return await saveStandingNote(supabase, brandId, input, source);
        } catch (error) {
          console.error("[chat] proposeStandingNote failed", error);
          return { ok: false as const, error: "Saving the note failed on our side." };
        }
      },
    }),

    // Spec §2.1, §2.2: a clarifying question with quick replies. No
    // `execute`: the chat shows the options and a click gives the call its
    // output with `addToolOutput({ answer })`.
    askUser: tool({
      description:
        "Ask the user one short question with 2-4 quick-reply options, when feedback is unclear (\"make it pop\") or to confirm a change to several ads. The turn stops until they answer. Each option is a short, concrete reply they can click.",
      inputSchema: z.object({
        question: z.string().min(1).max(300),
        options: z.array(z.string().min(1).max(80)).min(2).max(4),
      }),
      outputSchema: z.object({ answer: z.string() }),
    }),
  };
}

const NO_SOURCE: NoteSource = { userText: null, adId: null, adCampaignId: null, openCampaignId: null };

export type ChatTools = ReturnType<typeof chatTools>;
/**
 * A user message's metadata (spec §2.2): the ad attached as a chip. `adLabel`
 * is only for showing the chip again in the chat; the server reads the ad
 * itself by `adId`.
 */
export const chatMetadataSchema = z
  .object({ adId: z.string().uuid().optional(), adLabel: z.string().max(200).optional() })
  .optional();
export type ChatMetadata = z.infer<typeof chatMetadataSchema>;
export type ChatUIMessage = UIMessage<ChatMetadata, never, InferUITools<ChatTools>>;
