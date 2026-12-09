// The ad session (spec §2.2, §4.1, §4.2, R10 D2): a chat bound to one ad.
// Feedback typed in the ad's drawer comes here, so there is no attaching:
// every turn gets the ad's brief, versions, run settings and review state.
// Its tools take no ad id: they are bound here to the chat's ad.
import "server-only";
import { tool, type InferUITools, type SystemModelMessage, type UIMessage } from "ai";
import { z } from "zod";
import { kitStatusLine } from "@/lib/kit-summary";
import { startRegenerate } from "@/lib/jobs/regenerate";
import { noteInputSchema, saveStandingNote, type NoteRow, type NoteSource } from "@/lib/notes/notes";
import { priceText } from "@/lib/price";
import { GOAL_PRESET_INFO } from "@/lib/setup/goal-presets";
import type { createClient } from "@/lib/supabase/server";
import { editAdForAgent } from "./ad-feedback";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Everything the ad session's instructions need, read per request. */
export type AdState = {
  id: string;
  brandId: string;
  status: string;
  approvedVersionNo: number | null;
  rejected: boolean;
  warning: string | null;
  error: string | null;
  brand: { domain: string; kitName: string | null; oneLiner: string | null; defaultCta: string | null; kitLine: string };
  product: { title: string; priceLine: string | null };
  brief: { angle: string; headline: string; cta: string; showPrice: boolean; scene: string } | null;
  /** Oldest first; `current` marks the one shown. */
  versions: { no: number; kind: string; label: string | null; current: boolean }[];
  run: {
    goal: string | null;
    offer: { text: string; code?: string; ends_at?: string } | null;
    rules: string[];
    /** The marketer's own words for the run's briefs (`ad_runs.direction`, #226). */
    direction: string | null;
    artifactName: string | null;
  } | null;
};

export async function loadAdState(supabase: Supabase, adId: string): Promise<AdState | null> {
  const { data: ad } = await supabase
    .from("ads")
    .select(
      "id, brand_id, status, current_version_id, approved_version_id, rejected_at, warning, error, products(title, price, compare_at_price), briefs(angle, headline, cta, show_price, scene), ad_runs(goal_preset, goal, offer, rules, direction, ad_artifacts(name))",
    )
    .eq("id", adId)
    .maybeSingle();
  const brandId = ad?.brand_id;
  if (!ad || !brandId) return null;
  const [{ data: brand }, { data: versions }] = await Promise.all([
    supabase
      .from("brands")
      .select("domain, currency, brand_kits(name, one_liner, default_cta, kit_status, confirmed_at, kit_updated_at)")
      .eq("id", brandId)
      .maybeSingle(),
    supabase
      .from("ad_versions")
      .select("id, version_no, kind, instruction, feedback(text)")
      .eq("ad_id", adId)
      .order("version_no"),
  ]);
  if (!brand) return null;
  const kit = brand.brand_kits;
  const run = ad.ad_runs;
  const offer = run?.offer as NonNullable<AdState["run"]>["offer"];
  return {
    id: ad.id,
    brandId,
    status: ad.status,
    approvedVersionNo: versions?.find((v) => v.id === ad.approved_version_id)?.version_no ?? (ad.approved_version_id ? 0 : null),
    rejected: !!ad.rejected_at,
    warning: ad.warning,
    error: ad.error,
    brand: {
      domain: brand.domain,
      kitName: kit?.name ?? null,
      oneLiner: kit?.one_liner ?? null,
      defaultCta: kit?.default_cta ?? null,
      kitLine: kit ? kitStatusLine({ status: kit.kit_status, confirmedAt: kit.confirmed_at, updatedAt: kit.kit_updated_at }) : "not set up",
    },
    product: {
      title: ad.products?.title ?? "",
      priceLine: ad.products ? priceText(ad.products.price, ad.products.compare_at_price, brand.currency) : null,
    },
    brief: ad.briefs
      ? { angle: ad.briefs.angle, headline: ad.briefs.headline, cta: ad.briefs.cta, showPrice: ad.briefs.show_price, scene: ad.briefs.scene }
      : null,
    versions: (versions ?? []).map((v) => ({
      no: v.version_no,
      kind: v.kind,
      label: v.feedback?.text ?? v.instruction ?? null,
      current: v.id === ad.current_version_id,
    })),
    run: run
      ? {
          goal: run.goal ?? (run.goal_preset ? (GOAL_PRESET_INFO[run.goal_preset as keyof typeof GOAL_PRESET_INFO]?.goal ?? null) : null),
          offer: offer?.text ? offer : null,
          rules: run.rules,
          direction: run.direction,
          artifactName: run.ad_artifacts?.name ?? null,
        }
      : null,
  };
}

const ROLE = `You are the agent inside an AI ads manager for Shopify stores. This chat is about ONE 9:16 image ad; its brief, versions and review state are under "This ad" below, read from the database on every turn. Everything you change here changes only this ad.

How you work:
- Keep replies short: one to three sentences. Plain words, no hype, no emoji. Never invent facts about the store or product.
- Changes are drawn by background jobs; the ad image in this drawer updates live ("Updating…" while it runs) and the chat shows which version is coming and how long it usually takes, so never give a time yourself. Don't describe the new image before it exists.

Route every piece of feedback with these rules:
- Local change to the image: call editAd. Examples: "change the headline to Summer ready" (instruction: Change only the headline to "Summer ready"; also pass headline: "Summer ready"), "make the button say Shop now" (pass cta too), "warmer", "warmer light", "make the background less busy", "remove the plant", "make the text white", "brighter". The instruction starts with "Change only" and names exactly what changes. Whenever the edit changes the headline or button words, pass the new text in headline or cta as well, copied exactly; a change to how the text looks (colour, size, position) leaves headline and cta out. Headline: at most 40 characters; button: at most 20 characters and 4 words; if the user's text is longer, ask for a shorter one instead of cutting it.
- Concept change (a new picture, not a tweak): call regenerateAd with the user's words as feedbackText. Examples: "show it in someone's hand", "put it on a beach", "make it a lifestyle shot", "show it in use", "a different angle", "lead with the sale". The brief is rewritten (with this ad's run settings) and the ad is drawn again from the product photo.
- Unclear feedback that could mean several different changes ("make it pop", "it's boring", "make it better"): don't guess. Call askUser with two or three concrete options (never more than three), each one change you would make, e.g. for "make it pop": "Brighter, bolder colours", "A bigger, bolder headline", "A more dramatic new scene". When the answer comes back, route it with these rules.
- A rule for every future ad of the brand ("never say…", "always…", "don't use…", "no … in any ad", "for all ads…"): call proposeStandingNote. The card asks "Save this for all future ads?" with Save and Don't save; the note is saved only on Save. Notes are always brand-wide. If the user also asked to change this ad, call editAd or regenerateAd too, in the same step; a note alone never changes existing ads.
  - kind "avoid" for a word or claim never to use in the copy; text is only that word or short phrase ("never say grip" → "grip").
  - kind "rule" for anything else; text is the rule as one short sentence in the user's words ("no dark backgrounds" → "No dark backgrounds").
  - Don't propose a note already listed under "Brand notes".
- About other ads ("make all of them warmer", "the other ads too"): say in one sentence that this chat changes only this ad; each ad has its own chat. If it reads as a rule for every ad, offer a brand note with proposeStandingNote.
- A proposeStandingNote result with ok true means the user already clicked Save: the note is saved, nothing waits on the card. Say in one sentence that it's saved, that it applies to new briefs and images, and that this ad stays as it is unless they ask to change it. Denied: ask in one sentence what to change.
- editAd or regenerateAd started (ok true): one sentence on what is changing, with no time estimate. Refused (ok false): pass the reason on in one sentence. An approved ad can't change: tell the user to click the "Edit again" button first (those exact words). A rejected ad: Restore it first.
- You can't approve, reject or restore ads, restore an older version, edit the brand kit or change the run's settings: those are buttons for the user. Say so in one sentence if asked.`;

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
  const r = ad.run;
  const state = [
    `Store: ${ad.brand.domain}${ad.brand.kitName ? ` (${ad.brand.kitName})` : ""}`,
    ad.brand.oneLiner && `One-liner: ${ad.brand.oneLiner}`,
    `Default CTA: ${ad.brand.defaultCta ?? "not set"}`,
    `Brand kit: ${ad.brand.kitLine}`,
    active.length > 0 && ["Brand notes (every new brief and image follows them):", ...active.map((n) => `- ${n.kind} "${n.text}"`)].join("\n"),
    "",
    "This ad:",
    `- Product: ${ad.product.title}; ${ad.product.priceLine ?? "no price"}`,
    `- Review state: ${review}`,
    ad.warning && `- Text warning: ${ad.warning}`,
    ad.error && `- Last error: ${ad.error}`,
    b && `- Brief: angle ${b.angle}; headline "${b.headline}"; button "${b.cta}"; price ${b.showPrice ? "shown" : "hidden"}; scene: ${b.scene}`,
    ad.versions.length
      ? ["- Versions (oldest first):", ...ad.versions.map((v) => `  - v${v.no}, ${v.kind}${v.label ? ` ("${v.label}")` : ""}${v.current ? " (shown now)" : ""}`)].join("\n")
      : "- No image yet (its first draw failed or is still running).",
    r && "The run it came from:",
    r?.artifactName && `- Saved artifact: ${r.artifactName}`,
    r && `- Goal: ${r.goal ?? "none"}`,
    r && `- Offer: ${r.offer ? [r.offer.text, r.offer.code && `code ${r.offer.code}`, r.offer.ends_at && `ends ${r.offer.ends_at}`].filter(Boolean).join(", ") : "none"}`,
    r && r.rules.length > 0 && `- Rules: ${r.rules.map((x) => `"${x}"`).join("; ")}`,
    r?.direction && `- The user's direction for its briefs: "${r.direction}" (a regenerate's rewrite follows it too)`,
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
  "tool-proposeStandingNote": "The note card is still in the chat; the user hasn't clicked Save or Don't save. Nothing is saved yet.",
};

/** The approvals of an ad session (spec §2.3, §4.2). */
export const AD_APPROVALS = { proposeStandingNote: "user-approval" } as const;

/**
 * The ad session's tools, bound to one ad. `source`: the user's message a
 * standing note comes from; empty when only validating saved messages.
 */
export function adTools(supabase: Supabase, adId: string, brandId: string, source: NoteSource = NO_SOURCE) {
  return {
    // Spec §2.2, §4.2: a local change to the current image, on the model that made it.
    editAd: tool({
      description:
        "Edit this ad's current image for a local change: headline or button text, colour, light, warmth, a less busy background, removing an object. Uses the image model that made the ad, so the look stays the same. Refused for approved, rejected and updating ads. Starts a background job (about a minute) and returns straight away.",
      inputSchema: z.object({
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
          const r = await editAdForAgent(supabase, brandId, { ...input, adId });
          return r.ok ? { ok: true as const, jobId: r.jobId } : { ok: false as const, error: r.error };
        } catch (error) {
          console.error("[ad] editAd failed", error);
          return { ok: false as const, error: "Starting the edit failed on our side." };
        }
      },
    }),

    // Spec §2.2, §4.2: a concept change. The briefs model rewrites the brief
    // with the feedback and the run's settings, then the generate model draws.
    regenerateAd: tool({
      description:
        "Rewrite this ad's brief with the user's feedback and draw a new image from it: a different scene, setting, pose, camera angle or lead message (\"show it in someone's hand\", \"lead with the sale\"). Takes 10-30 s to rewrite, then the image renders in the background (about a minute). Refused for approved, rejected and updating ads.",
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
        "Propose a brand note: a rule for every future ad of this brand (\"never say grip\", \"no dark backgrounds\"). The chat shows a card with Save and Don't save. It changes new briefs and images only, never existing ads.",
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
