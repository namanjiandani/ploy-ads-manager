// The ad session (spec §2.2, §4.1, §4.2, R10 D2): a chat bound to one ad.
// Feedback typed in the ad's drawer comes here, so there is no attaching:
// every turn gets the ad's text, scene, versions, campaign and review state.
// Its tools take no ad id: they are bound here to the chat's ad.
import "server-only";
import { tool, type InferUITools, type SystemModelMessage, type UIMessage } from "ai";
import { z } from "zod";
import { kitStatusLine } from "@/lib/kit-summary";
import { startRegenerate } from "@/lib/jobs/regenerate";
import { noteInputSchema, saveStandingNote, type NoteRow, type NoteSource } from "@/lib/notes/notes";
import { priceText } from "@/lib/price";
import { loadTemplates } from "@/lib/product-ads/styles";
import { STORE_PHOTO } from "@/lib/product-ads/templates";
import { setAdText } from "@/lib/ads/text";
import { offerLine } from "@/lib/campaigns/types";
import type { createClient } from "@/lib/supabase/server";
import { editAdForAgent } from "./ad-feedback";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Everything the ad session's instructions need, read per request. */
export type AdState = {
  id: string;
  brandId: string;
  campaignId: string | null;
  /** The words are a layer over the picture; false for ads from before R11. */
  layered: boolean;
  /** The picture shown is the store's own photo, untouched by an image model. */
  storePhoto: boolean;
  status: string;
  approvedVersionNo: number | null;
  rejected: boolean;
  warning: string | null;
  error: string | null;
  brand: { domain: string; kitName: string | null; oneLiner: string | null; kitLine: string };
  product: { title: string; priceLine: string | null };
  brief: { angle: string; headline: string; cta: string; showPrice: boolean; scene: string; template: string | null } | null;
  /** Oldest first; `current` marks the one shown. */
  versions: { no: number; kind: string; label: string | null; current: boolean }[];
  campaign: { title: string; about: string; goal: string | null; offer: string | null; rules: string[]; prompt: string | null } | null;
};

export async function loadAdState(supabase: Supabase, adId: string): Promise<AdState | null> {
  const { data: ad } = await supabase
    .from("ads")
    .select(
      "id, brand_id, status, current_version_id, approved_version_id, rejected_at, warning, error, products(title, price, compare_at_price), campaign_id, layered, headline, cta, show_price, briefs(angle, scene, template), campaigns(title, description, goal, offer, rules, prompt)",
    )
    .eq("id", adId)
    .maybeSingle();
  const brandId = ad?.brand_id;
  if (!ad || !brandId) return null;
  const [{ data: brand }, { data: versions }, [template]] = await Promise.all([
    supabase
      .from("brands")
      .select("domain, currency, brand_kits(name, one_liner, kit_status, confirmed_at, kit_updated_at)")
      .eq("id", brandId)
      .maybeSingle(),
    supabase
      .from("ad_versions")
      .select("id, version_no, kind, model, instruction, feedback(text)")
      .eq("ad_id", adId)
      .order("version_no"),
    loadTemplates(supabase, ad.briefs?.template ? [ad.briefs.template] : []),
  ]);
  if (!brand) return null;
  const kit = brand.brand_kits;
  const c = ad.campaigns;
  return {
    id: ad.id,
    brandId,
    campaignId: ad.campaign_id,
    layered: ad.layered,
    storePhoto: versions?.find((v) => v.id === ad.current_version_id)?.model === STORE_PHOTO,
    status: ad.status,
    approvedVersionNo: versions?.find((v) => v.id === ad.approved_version_id)?.version_no ?? (ad.approved_version_id ? 0 : null),
    rejected: !!ad.rejected_at,
    warning: ad.warning,
    error: ad.error,
    brand: {
      domain: brand.domain,
      kitName: kit?.name ?? null,
      oneLiner: kit?.one_liner ?? null,
      kitLine: kit ? kitStatusLine({ status: kit.kit_status, confirmedAt: kit.confirmed_at, updatedAt: kit.kit_updated_at }) : "not set up",
    },
    product: {
      title: ad.products?.title ?? "",
      priceLine: ad.products ? priceText(ad.products.price, ad.products.compare_at_price, brand.currency) : null,
    },
    brief: ad.briefs
      ? { angle: ad.briefs.angle, headline: ad.headline ?? "", cta: ad.cta ?? "", showPrice: ad.show_price, scene: ad.briefs.scene, template: template?.name ?? null }
      : null,
    versions: (versions ?? []).map((v) => ({
      no: v.version_no,
      kind: v.kind,
      label: v.feedback?.text ?? v.instruction ?? null,
      current: v.id === ad.current_version_id,
    })),
    campaign: c && { title: c.title, about: c.description, goal: c.goal, offer: offerLine(c.offer), rules: c.rules, prompt: c.prompt },
  };
}

const ROLE = `You are the agent inside an AI ads manager for Shopify stores. This chat is about ONE 9:16 image ad; its words, picture, versions and review state are under "This ad" below, read from the database on every turn. Everything you change here changes only this ad.

An ad is a picture with its headline, price, button and the campaign's offer (if it has one) set on top in code. The offer is the same on every ad of the campaign and can't be changed here. The words and the picture change separately.

How you work:
- Keep replies short: one to three sentences. Plain words, no hype, no emoji. Never invent facts about the store or product.
- Pictures are drawn by background jobs; the ad updates live and the editor shows how long it usually takes, so never give a time yourself. Don't describe the new picture before it exists.

Route every piece of feedback with these rules:
- New words for the headline or button: call setText. Examples: "change the headline to Summer ready" (headline: "Summer ready"), "make the button say Shop now" (cta: "Shop now"), "make it punchier", "shorter headline", "mention the warranty" (write it yourself, true to the product and brand). Headline: at most 40 characters; button: at most 20 characters and 4 words. If the user's exact text is longer, ask for a shorter one instead of cutting it. Nothing is redrawn, so it shows at once.
- A local change to the picture: call editAd. Examples: "warmer", "warmer light", "make the background less busy", "remove the plant", "brighter". The instruction starts with "Change only" and names exactly what changes. Never use it for the words.
- A different picture (a new scene, not a tweak): call regenerateAd with the user's words as feedbackText. Examples: "show it in someone's hand", "put it on a beach", "make it a lifestyle shot", "show it in use", "a different angle". The scene is rewritten and drawn again from the product photo; the words stay.
- How the words look (their font, colour, size or place): these are set by the layout and can't be changed here yet. The font and the button's colour come from the Brand kit. Say so in one sentence.
- The price: the Show price switch beside this chat turns it on and off. Say so in one sentence.
- Unclear feedback that could mean several different changes ("make it pop", "it's boring", "make it better"): don't guess. Call askUser with two or three concrete options (never more than three), each one change you would make, e.g. for "make it pop": "Brighter, bolder colours", "A punchier headline", "A more dramatic new scene". When the answer comes back, route it with these rules.
- A rule for every future ad of the brand ("never say…", "always…", "don't use…", "no … in any ad", "for all ads…"): call proposeStandingNote. The card asks "Save this for every new ad?"; the rule is saved only when the user clicks Save. If the user also asked to change this ad, call setText, editAd or regenerateAd too, in the same step; a rule alone never changes existing ads.
  - kind "avoid" for a word or claim never to use in the copy; text is only that word or short phrase ("never say grip" → "grip").
  - kind "rule" for anything else; text is the rule as one short sentence in the user's words ("no dark backgrounds" → "No dark backgrounds").
  - Don't propose a rule already listed under "Brand rules".
- About other ads ("make all of them warmer", "the other ads too"): say in one sentence that this chat changes only this ad; each ad has its own chat. If it reads as a rule for every ad, offer one with proposeStandingNote.
- A proposeStandingNote result with ok true means the user already clicked Save: nothing waits on the card. Say in one sentence that it's saved for new ads, and that this ad stays as it is unless they ask to change it. Denied: carry on with this ad only.
- editAd or regenerateAd started (ok true): one sentence on what is changing, with no time estimate. Refused (ok false): pass the reason on in one sentence. An approved ad can't change: tell the user to click the "Edit again" button first (those exact words). A rejected ad: Restore it first.
- You can't approve, reject or restore ads, go back to an older version, or edit the brand kit or the campaign: those are buttons for the user. Say so in one sentence if asked.`;

const OLDER_AD = `This ad was made before the words became a separate layer: they are drawn into its image. setText still works, but it redraws the image. editAd may also change how the words look (colour, size, place).`;

const OWN_PHOTO = `- The picture shown is the store's own product photo, not drawn by AI. editAd and regenerateAd still work, but an image model then redraws the picture from it: when you start one, say in your sentence that the new picture is AI-made and that the original stays under Versions. For another of the store's photos as it is, point to "Use another photo" beside this chat.`;

export function adInstructions(ad: AdState, notes: NoteRow[]): SystemModelMessage[] {
  const active = notes.filter((n) => n.status === "active");
  const b = ad.brief;
  const review =
    ad.approvedVersionNo !== null
      ? `approved${ad.approvedVersionNo ? ` (v${ad.approvedVersionNo})` : ""}: locked until the user clicks Edit again`
      : ad.rejected
        ? "rejected: hidden until the user clicks Restore"
        : ad.status === "ready"
          ? "waiting for review"
          : ad.status === "failed"
            ? "failed (the user can click Retry)"
            : "updating (a job is running)";
  const c = ad.campaign;
  const state = [
    `Store: ${ad.brand.domain}${ad.brand.kitName ? ` (${ad.brand.kitName})` : ""}`,
    ad.brand.oneLiner && `One-liner: ${ad.brand.oneLiner}`,
    `Brand kit: ${ad.brand.kitLine}`,
    active.length > 0 && ["Brand rules (every new ad follows them):", ...active.map((n) => `- ${n.kind} "${n.text}"`)].join("\n"),
    "",
    "This ad:",
    `- Product: ${ad.product.title}; ${ad.product.priceLine ?? "no price"}`,
    `- Review state: ${review}`,
    ad.warning && `- Warning: ${ad.warning}`,
    ad.error && `- Last error: ${ad.error}`,
    b && `- Angle ${b.angle}; headline "${b.headline}"; button "${b.cta}"; price ${b.showPrice ? "shown" : "hidden"}; scene: ${b.scene}`,
    b?.template && `- Made from the "${b.template}" template`,
    ad.versions.length
      ? ["- Versions (oldest first):", ...ad.versions.map((v) => `  - v${v.no}, ${v.kind}${v.label ? ` ("${v.label}")` : ""}${v.current ? " (shown now)" : ""}`)].join("\n")
      : "- No image yet (its first draw failed or is still running).",
    ad.storePhoto && OWN_PHOTO,
    !ad.layered && OLDER_AD,
    c && `The campaign it belongs to: "${c.title}"`,
    c?.about && `- About: ${c.about}`,
    c && `- Goal: ${c.goal ?? "none"}`,
    c && `- Offer: ${c.offer ?? "none"}`,
    c && c.rules.length > 0 && `- Rules: ${c.rules.map((x) => `"${x}"`).join("; ")}`,
    c?.prompt && `- The user's own words for it: "${c.prompt}"`,
  ]
    .filter((l) => l !== false && l !== null && l !== undefined)
    .join("\n");

  return [
    { role: "system", content: ROLE, providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } } },
    { role: "system", content: state },
  ];
}

/** What the model is told about a call that is still waiting (see `closeWaitingCalls`). */
export const AD_WAITING_NOTES: Record<string, string> = {
  "tool-askUser": "The user didn't pick an option; their next message is the answer.",
  "tool-proposeStandingNote": "The note card is still in the chat; the user hasn't clicked Save or Just this ad. Nothing is saved yet.",
};

/** The approvals of an ad session (spec §2.3, §4.2). */
export const AD_APPROVALS = { proposeStandingNote: "user-approval" } as const;

/**
 * The ad session's tools, bound to one ad. `source`: the user's message a
 * standing note comes from; empty when only validating saved messages.
 */
export function adTools(supabase: Supabase, adId: string, brandId: string, source: NoteSource = NO_SOURCE) {
  return {
    // Spec §2.2, §4.2: the words, with nothing redrawn.
    setText: tool({
      description:
        "Set this ad's headline and/or button text. Shows at once and nothing is redrawn. Refused for approved and rejected ads, over a length limit, or when the text uses something on the Never say list.",
      inputSchema: z.object({
        headline: z.string().optional().describe("The new headline, at most 40 characters. Leave out to keep the current one"),
        cta: z.string().optional().describe("The new button text, at most 20 characters and 4 words. Leave out to keep the current one"),
      }),
      async execute(input) {
        try {
          return await setAdText(supabase, adId, input, { text: source.userText });
        } catch (error) {
          console.error("[ad] setText failed", error);
          return { ok: false as const, error: "Saving the text failed on our side." };
        }
      },
    }),

    // Spec §2.2, §4.2: a local change to the current image, on the model that made it.
    editAd: tool({
      description:
        "Edit this ad's current picture for a local change: colour, light, warmth, a less busy background, removing an object. Never for the headline or button words. Uses the image model that made the ad, so the look stays the same. Refused for approved, rejected and updating ads. Starts a background job (about a minute) and returns straight away.",
      inputSchema: z.object({
        instruction: z
          .string()
          .min(1)
          .max(500)
          .describe('Starts with "Change only" and names exactly what changes, e.g. Change only the light to warmer, golden-hour tones.'),
        feedbackText: z
          .string()
          .min(1)
          .max(1000)
          .describe("The user's own words for this change (after a quick reply, their message plus the option they picked), stored as the feedback"),
      }),
      async execute(input) {
        try {
          const r = await editAdForAgent(supabase, brandId, { ...input, adId });
          return r.ok ? { ok: true as const, jobId: r.jobId } : { ok: false as const, error: r.error };
        } catch (error) {
          console.error("[ad] editAd failed", error);
          return { ok: false as const, error: "Starting the edit failed on our side." };
        }
      },
    }),

    // Spec §2.2, §4.2: a different picture. The briefs model rewrites the
    // scene with the feedback, then the generate model draws.
    regenerateAd: tool({
      description:
        "Rewrite this ad's scene with the user's feedback and draw a new picture from it: a different scene, setting, pose or camera angle (\"show it in someone's hand\"). The words stay. Takes 10-30 s to rewrite, then the picture renders in the background. Refused for approved, rejected and updating ads.",
      inputSchema: z.object({
        feedbackText: z.string().min(1).max(1000).describe("What the user wants changed, in their words"),
      }),
      async execute({ feedbackText }) {
        try {
          return await startRegenerate(supabase, brandId, { adId, feedbackText });
        } catch (error) {
          console.error("[ad] regenerateAd failed", error);
          return { ok: false as const, error: "Starting the new image failed on our side. The ad is unchanged." };
        }
      },
    }),

    // Spec §2.3: brand-wide, saved only on Save.
    proposeStandingNote: tool({
      description:
        "Propose a brand rule: something for every future ad of this brand (\"never say grip\", \"no dark backgrounds\"). The chat shows a card with Save and Just this ad. It changes new ads only, never existing ads.",
      inputSchema: noteInputSchema,
      async execute(input) {
        try {
          return await saveStandingNote(supabase, brandId, input, source);
        } catch (error) {
          console.error("[ad] proposeStandingNote failed", error);
          return { ok: false as const, error: "Saving the note failed on our side." };
        }
      },
    }),

    askUser: tool({
      description:
        "Ask the user one short question with 2 or 3 quick-reply options (at most 3), when feedback is unclear (\"make it pop\"). The turn stops until they answer. Each option is a short, concrete reply they can click.",
      inputSchema: z.object({
        question: z.string().min(1).max(300),
        options: z.array(z.string().min(1).max(80)).min(2).max(3),
      }),
      outputSchema: z.object({ answer: z.string() }),
    }),
  };
}

const NO_SOURCE: NoteSource = { userText: null, adId: null };

export type AdTools = ReturnType<typeof adTools>;
export type AdUIMessage = UIMessage<never, never, InferUITools<AdTools>>;
