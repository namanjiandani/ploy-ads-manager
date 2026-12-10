// The run session (spec §4.1, §4.2, R10 D2): a chat bound to one run, so
// one Create ad on one product. Its tools take no run or product ids: they
// are bound here to the chat's run, so a session can't touch another run.
import "server-only";
import { tool, type InferUITools, type SystemModelMessage, type UIMessage } from "ai";
import { z } from "zod";
import { artifactInputSchema, offerSchema } from "@/lib/artifacts/schema";
import { createArtifact } from "@/lib/artifacts/store";
import { startGeneration } from "@/lib/briefs/generate";
import { rewriteBrief } from "@/lib/briefs/rewrite";
import { ANGLES, type Angle } from "@/lib/briefs/rules";
import { writeBriefs } from "@/lib/briefs/write";
import { kitStatusLine } from "@/lib/kit-summary";
import { LIMITS } from "@/lib/limits";
import { noteInputSchema, saveStandingNote, type NoteRow, type NoteSource } from "@/lib/notes/notes";
import { priceText } from "@/lib/price";
import { GOAL_PRESETS, GOAL_PRESET_INFO } from "@/lib/setup/goal-presets";
import type { Json, Tables } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type RunStatus = Tables<"ad_runs">["status"];

const angleEnum = z.enum(ANGLES as [Angle, ...Angle[]]);

/** Everything the run session's instructions and tools need, read per request. */
export type RunState = {
  id: string;
  brandId: string;
  status: RunStatus;
  artifactName: string | null;
  settings: {
    goalPreset: string | null;
    goal: string | null;
    offer: { text: string; code?: string; ends_at?: string } | null;
    ideasCount: number;
    preferredAngles: Angle[];
    rules: string[];
    excludeAngles: Angle[];
    referenceImage: boolean;
  };
  brand: {
    domain: string;
    kitName: string | null;
    oneLiner: string | null;
    defaultCta: string | null;
    kitLine: string;
  };
  product: { id: string; title: string; priceLine: string | null; type: string | null; description: string | null };
  briefs: { id: string; angle: Angle; headline: string; cta: string; showPrice: boolean; scene: string; status: string }[];
  ads: number;
};

export async function loadRunState(supabase: Supabase, runId: string): Promise<RunState | null> {
  const { data: run } = await supabase
    .from("ad_runs")
    .select(
      "id, brand_id, status, goal_preset, goal, offer, ideas_count, preferred_angles, rules, exclude_angles, reference_image_url, ad_artifacts(name), brands(domain, currency, brand_kits(name, one_liner, default_cta, kit_status, confirmed_at, kit_updated_at)), products(id, title, product_type, price, compare_at_price, page_copy)",
    )
    .eq("id", runId)
    .maybeSingle();
  if (!run?.brands || !run.products) return null;
  const [{ data: briefs }, { count: ads }] = await Promise.all([
    supabase
      .from("briefs")
      .select("id, angle, headline, cta, show_price, scene, status")
      .eq("run_id", runId)
      .in("status", ["proposed", "approved"])
      .order("created_at")
      .order("id"),
    supabase.from("ads").select("id", { count: "exact", head: true }).eq("run_id", runId),
  ]);
  const kit = run.brands.brand_kits;
  const p = run.products;
  const copy = p.page_copy as { description?: string } | null;
  const offer = run.offer as RunState["settings"]["offer"];
  return {
    id: run.id,
    brandId: run.brand_id,
    status: run.status,
    artifactName: run.ad_artifacts?.name ?? null,
    settings: {
      goalPreset: run.goal_preset,
      goal: run.goal,
      offer: offer?.text ? offer : null,
      ideasCount: run.ideas_count,
      preferredAngles: run.preferred_angles,
      rules: run.rules,
      excludeAngles: run.exclude_angles,
      referenceImage: !!run.reference_image_url,
    },
    brand: {
      domain: run.brands.domain,
      kitName: kit?.name ?? null,
      oneLiner: kit?.one_liner ?? null,
      defaultCta: kit?.default_cta ?? null,
      kitLine: kit ? kitStatusLine({ status: kit.kit_status, confirmedAt: kit.confirmed_at, updatedAt: kit.kit_updated_at }) : "not set up",
    },
    product: {
      id: p.id,
      title: p.title,
      type: p.product_type,
      priceLine: priceText(p.price, p.compare_at_price, run.brands.currency),
      description: copy?.description ? copy.description.slice(0, 600) : null,
    },
    briefs: (briefs ?? []).map((b) => ({
      id: b.id,
      angle: b.angle,
      headline: b.headline,
      cta: b.cta,
      showPrice: b.show_price,
      scene: b.scene,
      status: b.status,
    })),
    ads: ads ?? 0,
  };
}

const ROLE = `You are the agent inside an AI ads manager for Shopify stores. This chat is one ad run: briefs, then 9:16 image ads, for ONE product of the brand. Everything you can change here belongs to this run; its settings, product and briefs are under "This run" below, read from the database on every turn.

How you work:
- Keep replies short: at most three sentences for the whole turn. When you refuse, pass on an error or explain what to do next, two sentences: what you can't do (or what failed) and what the user can do instead; nothing more. "What can you do?": two sentences, not a list of every tool. Plain words, no hype, no emoji. Never invent facts about the store or product. Don't apologise for or correct earlier replies; answer the current message.
- The briefs show as editable brief cards in this run's brief editor, which has Generate and Discard run buttons. Point the user to the brief cards instead of repeating them.
- Status "briefing" with no briefs: call writeBriefs straight away, without count (the run has its own). If the user's message says what they want ("more playful", "focus on the gift angle", "for dads"), pass their words as direction; for a plain "Write the briefs." pass none. Then, in the same turn, write one sentence (how many briefs are ready, that they can edit the brief cards and click Generate) and call generateAds. The turn pauses there until the user answers.
  - The first message's wishes ("feel premium", "for dads") are direction for these briefs, not a brand note. Only a rule for every ad ("never say…", "always…", "in any ad") is a note: call proposeStandingNote in the same step as generateAds, after writeBriefs has run.
- If writeBriefs returns an error, say so in one sentence and that Retry on the brief cards writes them again. Don't call generateAds.
- Changes to the briefs ("make the second headline shorter", "a beach scene for the lifestyle one", "less formal"): call reviseBriefs with one change per brief, each with a short instruction in your own words. Briefs are named by their angle; take the briefId from "This run". Then say in one sentence what changed (the briefs under "This run" already show the new text) and call generateAds again so Generate is ready. A brief that isn't proposed (already generated) can't be changed here.
- A whole new set ("start over", "different ideas"): call writeBriefs again (with direction if they said what they want), then generateAds.
- While the brief cards wait for Generate (a generateAds call waiting for approval), you can't click Generate for the user. They can edit the cards directly or ask you for changes here; Discard run drops the briefs without drawing anything.
- When generateAds comes back with adIds, reply in one short sentence that the ads are rendering (about a minute each), from its summary. If it returns an error, explain it in one sentence.
- If generateAds comes back denied (the user declined), ask in one sentence what they'd like to change. Don't call generateAds again until they answer.
- Status "generated": this run's ads exist. You can't make more ads in this run or change its ads here: more ideas are "More angles" or "Make another" on the product page (a new run), and changes to one ad go in that ad's own chat (click the ad). Say so in one sentence if asked.
- Status "cancelled": the run was discarded, with any briefs still on its cards; nothing more happens in it. For new briefs, the user clicks Create ad on the product page.
- A rule for every future ad of the brand ("never say…", "always…", "no … in any ad"): call proposeStandingNote. The card asks "Save this for all future ads?" with Save and Don't save; the note is saved only on Save. Notes are always brand-wide.
  - kind "avoid" for a word or claim never to use in the copy; text is only that word or short phrase ("never say grip" → "grip", "never claim it's indestructible" → "indestructible").
  - kind "rule" for anything else; text is the rule as one short sentence in the user's words.
  - A note alone doesn't change these briefs: don't call reviseBriefs unless the user also asks to change these briefs ("and fix these briefs", "update the current ones too").
  - When they ask for both, call reviseBriefs and proposeStandingNote together, in one step: the note's card pauses the turn, so a note called first would stop the revise.
  - Direction for this run only ("for these ads, more playful") is not a note: revise the briefs.
  - Don't propose a note already listed under "Brand notes".
- When the user asks to save this setup for other products ("save this as an artifact", "I want to reuse this"), call saveArtifact with a short name (theirs, or one you suggest from the goal or offer, at most 60 characters). Leave the other fields out to save this run's settings as they are; set one only when the user asked for something different. The card asks them to confirm. If it comes back with ok false (a name already taken), ask for another name.
- A card the user approved has already run: when proposeStandingNote or saveArtifact comes back with ok true, say in one sentence that it's saved (a note applies to new briefs and images; existing ads stay as they are). Denied: ask in one sentence what to change.
- Unclear requests ("make it pop", "better"): call askUser with two or three concrete options (never more than three), each a change you would make.
- You can't approve ads, edit the brand kit or change this run's settings (goal, offer, variations): settings are fixed when the run starts. Say so in one sentence if asked.`;

export function runInstructions(run: RunState, notes: NoteRow[]): SystemModelMessage[] {
  const s = run.settings;
  const active = notes.filter((n) => n.status === "active");
  const proposed = run.briefs.filter((b) => b.status === "proposed");
  const approved = run.briefs.filter((b) => b.status === "approved");
  const state = [
    `Store: ${run.brand.domain}${run.brand.kitName ? ` (${run.brand.kitName})` : ""}`,
    run.brand.oneLiner && `One-liner: ${run.brand.oneLiner}`,
    `Default CTA: ${run.brand.defaultCta ?? "not set"}`,
    `Brand kit: ${run.brand.kitLine}`,
    active.length > 0 && ["Brand notes (every new brief and image follows them):", ...active.map((n) => `- ${n.kind} "${n.text}"`)].join("\n"),
    "",
    "This run:",
    `- Status: ${run.status}`,
    run.artifactName && `- Saved artifact: ${run.artifactName}`,
    `- Product: ${run.product.title}${run.product.type ? ` (${run.product.type})` : ""}; ${run.product.priceLine ?? "no price"}`,
    run.product.description && `- Product page: ${run.product.description}`,
    `- Goal: ${s.goal ?? (s.goalPreset ? GOAL_PRESET_INFO[s.goalPreset as keyof typeof GOAL_PRESET_INFO]?.goal : null) ?? "none"}`,
    `- Offer: ${s.offer ? [s.offer.text, s.offer.code && `code ${s.offer.code}`, s.offer.ends_at && `ends ${s.offer.ends_at}`].filter(Boolean).join(", ") : "none"}`,
    `- Variations: ${s.ideasCount}`,
    s.preferredAngles.length > 0 && `- Preferred angles: ${s.preferredAngles.join(", ")}`,
    s.excludeAngles.length > 0 && `- Angles already used on this product (not repeated): ${s.excludeAngles.join(", ")}`,
    s.rules.length > 0 && `- Rules for this run: ${s.rules.map((r) => `"${r}"`).join("; ")}`,
    s.referenceImage && "- Reference photo: chosen by the user",
    proposed.length
      ? ["- Briefs waiting for Generate:", ...proposed.map(briefLine)].join("\n")
      : approved.length
        ? null
        : "- No briefs yet.",
    approved.length > 0 && [`- Generated (${run.ads} ads):`, ...approved.map(briefLine)].join("\n"),
  ]
    .filter((l) => l !== false && l !== null && l !== undefined)
    .join("\n");

  return [
    { role: "system", content: ROLE, providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } } },
    { role: "system", content: state },
  ];
}

function briefLine(b: RunState["briefs"][number]) {
  return `  - briefId ${b.id}: ${b.angle}; headline "${b.headline}"; button "${b.cta}"; price ${b.showPrice ? "shown" : "hidden"}; scene: ${b.scene}`;
}

/** What the model is told about a call that is still waiting (see `closeWaitingCalls`). */
export const RUN_WAITING_NOTES: Record<string, string> = {
  "tool-generateAds": "The brief cards are still waiting; the user hasn't clicked Generate yet.",
  "tool-askUser": "The user didn't pick an option; their next message is the answer.",
  "tool-proposeStandingNote": "The note card is still in the chat; the user hasn't clicked Save or Don't save. Nothing is saved yet.",
  "tool-saveArtifact": "The artifact card is still in the chat; the user hasn't confirmed. Nothing is saved yet.",
};

/** The approvals of a run session (spec §2.1, §4.2). */
export const RUN_APPROVALS = {
  generateAds: "user-approval",
  proposeStandingNote: "user-approval",
  saveArtifact: "user-approval",
} as const;

/** Statuses in which the run's briefs can still change. */
const OPEN: RunStatus[] = ["briefing", "review"];
const CLOSED_ERROR: Record<string, string> = {
  generated: "This run's ads are already generated. More ideas start a new run (More angles or Make another).",
  cancelled: "This run was discarded.",
};

/**
 * The run session's tools, bound to one run. `source`: the user's message a
 * standing note comes from; empty when only validating saved messages.
 */
export function runTools(supabase: Supabase, runId: string, brandId: string, source: NoteSource = NO_SOURCE) {
  const status = async () => (await supabase.from("ad_runs").select("status").eq("id", runId).maybeSingle()).data?.status ?? null;
  const setStatus = async (next: RunStatus, from: RunStatus[]) => {
    const { error } = await supabase.from("ad_runs").update({ status: next }).eq("id", runId).in("status", from);
    if (error) console.error("[run] status update failed", error);
  };

  return {
    // Spec §4.2, §4.3: one product, the run's settings. Never throws.
    writeBriefs: tool({
      description:
        "Write this run's briefs for its product: one per angle, from the run's settings, saved as cards the user can edit. Replaces briefs still waiting for Generate. Takes 10-30 s.",
      inputSchema: z.object({
        count: z
          .number()
          .int()
          .min(LIMITS.briefsPerProduct.min)
          .max(LIMITS.briefsPerProduct.max)
          .optional()
          .describe("Omit to use the run's Variations"),
        excludeAngles: z.array(angleEnum).optional().describe("Angles not to use; the run's own exclusions always apply"),
        direction: z
          .string()
          .max(1000)
          .optional()
          .describe("The user's own words about what they want in these briefs, when they said any"),
      }),
      async execute({ count, excludeAngles, direction }) {
        const now = await status();
        if (!now || !OPEN.includes(now)) return { briefIds: [], angles: [], error: CLOSED_ERROR[now ?? "cancelled"] };
        try {
          const r = await writeBriefs(supabase, brandId, { runId, perProduct: count, excludeAngles, direction: direction?.trim() || undefined });
          const product = r.perProduct[0];
          // A failed write still leaves `review`: the cards show Retry (spec §2.4).
          await setStatus("review", ["briefing"]);
          if (!r.ok || product?.error) return { briefIds: [], angles: [], error: product?.error ?? r.error ?? "Brief writing failed." };
          return { briefIds: r.briefIds, angles: product?.angles ?? [] };
        } catch (error) {
          console.error("[run] writeBriefs failed", error);
          await setStatus("review", ["briefing"]);
          return { briefIds: [], angles: [], error: "Brief writing failed on our side." };
        }
      },
    }),

    // Spec §4.2: the editor's rewrite path, with the user's instruction.
    reviseBriefs: tool({
      description:
        "Rewrite some of this run's waiting briefs with an instruction each (\"shorter headline\", \"a beach scene\", \"lead with the gift idea\"). Takes 10-20 s. Only briefs listed under This run as waiting for Generate.",
      inputSchema: z.object({
        changes: z
          .array(z.object({ briefId: z.string(), instruction: z.string().min(1).max(500) }))
          .min(1)
          .max(LIMITS.briefsPerProduct.max),
      }),
      async execute({ changes }) {
        const now = await status();
        if (!now || !OPEN.includes(now)) return { revised: [], refused: changes.map((c) => ({ briefId: c.briefId, error: CLOSED_ERROR[now ?? "cancelled"] })) };
        const ids = changes.map((c) => c.briefId).filter((id) => z.uuid().safeParse(id).success);
        const { data: rows } = ids.length
          ? await supabase
              .from("briefs")
              .select("id, product_id, angle, headline, cta, show_price, scene, reference_image_url, status")
              .eq("run_id", runId)
              .eq("status", "proposed")
              .in("id", ids)
          : { data: [] };
        const { data: all } = await supabase.from("briefs").select("id, angle, scene").eq("run_id", runId).eq("status", "proposed");
        const results = await Promise.all(
          changes.map(async (c) => {
            const brief = rows?.find((r) => r.id === c.briefId);
            if (!brief) return { briefId: c.briefId, error: "That brief isn't one of this run's waiting briefs." };
            const r = await rewriteBrief(supabase, {
              subject: { runId },
              productId: brief.product_id,
              current: brief,
              mode: "revise",
              feedback: c.instruction,
              siblings: (all ?? []).filter((b) => b.id !== brief.id).map((b) => ({ angle: b.angle, scene: b.scene })),
              referenceImageUrl: brief.reference_image_url,
            });
            if (!r.ok) return { briefId: c.briefId, error: "Couldn't rewrite it; the brief is unchanged." };
            const { angle, headline, cta, scene, show_price } = r.brief;
            const { error } = await supabase
              .from("briefs")
              .update({ angle, headline, cta, scene, show_price })
              .eq("id", brief.id)
              .eq("status", "proposed");
            if (error) return { briefId: c.briefId, error: "Couldn't save the rewrite." };
            return { briefId: brief.id, angle, headline, cta, scene };
          }),
        );
        return {
          revised: results.filter((r): r is Extract<typeof r, { headline: string }> => "headline" in r),
          refused: results.filter((r): r is Extract<typeof r, { error: string }> => "error" in r),
        };
      },
    }),

    // Pause 2 (spec §2.1): approval is set in the chat route. On approval it
    // reads the run's saved briefs, which the cards may have changed.
    generateAds: tool({
      description:
        "Ask the user to review this run's waiting briefs and start one image ad per brief. The brief cards get a Generate button; the turn pauses until the user clicks it or changes the briefs. Call it after writeBriefs or reviseBriefs.",
      inputSchema: z.object({}),
      async execute() {
        const now = await status();
        if (now !== "review") return { adIds: [], error: CLOSED_ERROR[now ?? "cancelled"] ?? "There are no briefs to generate yet." };
        try {
          const r = await startGeneration(supabase, brandId, { runId });
          return r.ok ? { adIds: r.adIds, summary: r.summary } : { adIds: [], error: r.error };
        } catch (error) {
          console.error("[run] generateAds failed", error);
          return { adIds: [], error: "Starting the ads failed on our side." };
        }
      },
    }),

    // Spec §4.2: approval ("Save artifact '<name>' for future products?").
    saveArtifact: tool({
      description:
        "Save this run's settings as a reusable artifact for other products. Leave a field out to keep the run's value. The card asks the user to confirm.",
      inputSchema: z.object({
        name: z.string().min(1).max(60),
        goalPreset: z.enum(GOAL_PRESETS).optional(),
        goal: z.string().max(300).optional(),
        offer: z.object({ text: z.string().max(300), code: z.string().max(60).optional(), ends_at: z.string().optional().describe("YYYY-MM-DD") }).optional(),
        ideasCount: z.number().int().min(LIMITS.briefsPerProduct.min).max(LIMITS.briefsPerProduct.max).optional(),
        preferredAngles: z.array(angleEnum).optional(),
        rules: z.array(z.string().max(200)).max(10).optional(),
      }),
      async execute(input) {
        try {
          const { data: run } = await supabase
            .from("ad_runs")
            .select("artifact_id, goal_preset, goal, offer, ideas_count, preferred_angles, rules")
            .eq("id", runId)
            .maybeSingle();
          if (!run) return { ok: false as const, error: "This run wasn't found." };
          const offer = input.offer ? offerSchema.safeParse(input.offer) : null;
          const parsed = artifactInputSchema.safeParse({
            name: input.name,
            goalPreset: input.goalPreset ?? run.goal_preset,
            goal: input.goal ?? run.goal,
            offer: offer?.success ? offer.data : (run.offer as Json),
            ideasCount: input.ideasCount ?? run.ideas_count,
            preferredAngles: input.preferredAngles ?? run.preferred_angles,
            rules: input.rules ?? run.rules,
          });
          if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Those settings aren't valid." };
          const r = await createArtifact(supabase, brandId, parsed.data);
          if (!r.ok) return { ok: false as const, error: r.error };
          // The run now counts as using it (Ads tab filter, "Used on N products").
          if (!run.artifact_id) await supabase.from("ad_runs").update({ artifact_id: r.artifact.id }).eq("id", runId);
          return { ok: true as const, artifactId: r.artifact.id, name: r.artifact.name };
        } catch (error) {
          console.error("[run] saveArtifact failed", error);
          return { ok: false as const, error: "Saving the artifact failed on our side." };
        }
      },
    }),

    // Spec §2.3: brand-wide, saved only on Save.
    proposeStandingNote: tool({
      description:
        "Propose a brand note: a rule for every future ad of this brand (\"never say grip\", \"no dark backgrounds\"). The chat shows a card with Save and Don't save. It changes new briefs and images only.",
      inputSchema: noteInputSchema,
      async execute(input) {
        try {
          return await saveStandingNote(supabase, brandId, input, source);
        } catch (error) {
          console.error("[run] proposeStandingNote failed", error);
          return { ok: false as const, error: "Saving the note failed on our side." };
        }
      },
    }),

    askUser: tool({
      description:
        "Ask the user one short question with 2 or 3 quick-reply options (at most 3), when a request is unclear. The turn stops until they answer.",
      inputSchema: z.object({
        question: z.string().min(1).max(300),
        options: z.array(z.string().min(1).max(80)).min(2).max(3),
      }),
      outputSchema: z.object({ answer: z.string() }),
    }),
  };
}

const NO_SOURCE: NoteSource = { userText: null, adId: null };

export type RunTools = ReturnType<typeof runTools>;
export type RunUIMessage = UIMessage<never, never, InferUITools<RunTools>>;
