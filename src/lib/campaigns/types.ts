// Campaign shapes shared by the server and the browser (spec §2.4). Limits
// and checks only, no server-only imports.
import { z } from "zod";
import { LIMITS } from "../limits.ts";

export const OfferInput = z.object({
  text: z.string().trim().min(1, "Say what the offer is.").max(120, "Keep the offer under 120 characters."),
  code: z.string().trim().max(40).optional(),
  ends_at: z.string().trim().max(40).optional(),
});
export type CampaignOffer = z.infer<typeof OfferInput>;

/** The prompt box (spec §1.5): what `POST /api/campaigns/brief` takes. Words, a product, or both. */
export const PromptInput = z
  .object({
    brandId: z.uuid(),
    prompt: z.string().trim().max(LIMITS.campaignPromptMaxChars),
    productIds: z.array(z.uuid()).max(LIMITS.campaignProductsMax),
    offer: OfferInput.nullable(),
    /** The writing failed: open the form with the prompt in it, to fill in by hand. */
    byHand: z.boolean().optional(),
  })
  .refine((v) => v.prompt || v.productIds.length, "Describe a campaign, or pick a product.");
export type PromptInput = z.infer<typeof PromptInput>;

/** The campaign brief as the user confirms it (spec §1.5b). */
export const BriefInput = z.object({
  title: z.string().trim().min(1, "Give the campaign a title.").max(LIMITS.campaignTitleMaxChars, `Keep the title under ${LIMITS.campaignTitleMaxChars} characters.`),
  description: z.string().trim().min(1, "Say what it's about.").max(LIMITS.campaignDescriptionMaxChars, `Keep this under ${LIMITS.campaignDescriptionMaxChars} characters.`),
  goal: z.string().trim().max(LIMITS.goalMaxChars, `Keep the goal under ${LIMITS.goalMaxChars} characters.`),
  offer: OfferInput.nullable(),
  productIds: z.array(z.uuid()).min(1, "Pick at least one product.").max(LIMITS.campaignProductsMax),
});
export type BriefInput = z.infer<typeof BriefInput>;

export type CampaignBrief = BriefInput & { id: string };

/** "20% off, code MERRY20, ends 24 Dec": how prompts and the page show an offer. */
export function offerLine(offer: unknown): string | null {
  const o = offer as Partial<CampaignOffer> | null;
  if (!o?.text) return null;
  return [o.text, o.code && `code ${o.code}`, o.ends_at && `ends ${o.ends_at}`].filter(Boolean).join(", ");
}

/** `campaigns.error` on a live campaign whose headlines a brand edit couldn't rewrite (spec §2.5). */
export const RETEXT_FAILED = "We couldn't update these headlines.";
