// Campaign shapes shared by the server and the browser (spec §2.4). Limits
// and checks only, no server-only imports.
import { z } from "zod";
import { LIMITS } from "../limits.ts";

export const OfferInput = z.object({
  text: z.string().trim().min(1, "Say what the offer is.").max(LIMITS.offerMaxChars, `Keep the offer under ${LIMITS.offerMaxChars} characters.`),
  code: z.string().trim().max(LIMITS.offerCodeMaxChars, `Keep the code under ${LIMITS.offerCodeMaxChars} characters.`).optional(),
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

/** `note`: what the writer couldn't do, for the user to read. It isn't saved and never reaches the ads. */
export type CampaignBrief = BriefInput & { id: string; note: string | null };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-01-05" → "Jan 5". Read as text: a Date would shift the day in some time zones. */
function shortDate(date: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);
  return m && MONTHS[Number(m[1]) - 1] ? `${MONTHS[Number(m[1]) - 1]} ${Number(m[2])}` : date;
}

/** The offer as every ad of its campaign shows it (spec §4.4): the offer, then a smaller line. */
export type OfferText = { text: string; detail: string | null };
export function offerText(offer: unknown): OfferText | null {
  const o = offer as Partial<CampaignOffer> | null;
  if (!o?.text) return null;
  return { text: o.text, detail: [o.code && `Code ${o.code}`, o.ends_at && `Ends ${shortDate(o.ends_at)}`].filter(Boolean).join(" · ") || null };
}

/** "20% off, code MERRY20, ends Dec 24": how prompts and the page show an offer. */
export function offerLine(offer: unknown): string | null {
  const o = offer as Partial<CampaignOffer> | null;
  if (!o?.text) return null;
  return [o.text, o.code && `code ${o.code}`, o.ends_at && `ends ${shortDate(o.ends_at)}`].filter(Boolean).join(", ");
}

/** `campaigns.error` on a live campaign whose headlines a brand edit couldn't rewrite (spec §2.5). */
export const RETEXT_FAILED = "We couldn't update these headlines.";
