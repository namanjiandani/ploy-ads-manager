"use server";

// Runs (spec §2.4, §4.1, R10 D1, #235): one Create ad on one product, with a
// settings snapshot and its own chat. They run as the visitor, so RLS
// applies; every id is also checked to be in this brand.
import { z } from "zod";
import { runSettingsSchema, type RunSettings } from "@/lib/artifacts/schema";
import { startGeneration, type GenerateOutput, type GenerateResult } from "@/lib/briefs/generate";
import { ANGLES, type Angle } from "@/lib/briefs/rules";
import type { RunUIMessage } from "@/lib/chat/run-session";
import { loadMessages, saveMessages } from "@/lib/chat/store";
import { LIMITS } from "@/lib/limits";
import { DEFAULT_PLACEMENT, PLACEMENTS, type AdPlacement } from "@/lib/placement";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Fail = { ok: false; error: string };
export type StartedRun = { productId: string; runId: string; chatId: string };

const angle = z.enum(ANGLES as [Angle, ...Angle[]]);
const placement = z.enum(PLACEMENTS as [AdPlacement, ...AdPlacement[]]);

const startRunSchema = z.object({
  brandId: z.uuid(),
  productId: z.uuid(),
  artifactId: z.uuid().nullish(),
  parentRunId: z.uuid().nullish(),
  /** The composer's settings. Omitted: the parent run's, else the artifact's, else the defaults. */
  settings: runSettingsSchema.optional(),
  referenceImageUrl: z.url().nullish(),
  /** Website or Instagram (spec §6.3). Omitted: the parent run's, else website. */
  placement: placement.optional(),
  excludeAngles: z.array(angle).max(ANGLES.length).optional(),
  /** Overrides the variations of the settings it starts from: Make another is always 1 (R8 D8). */
  ideasCount: z.number().int().min(LIMITS.briefsPerProduct.min).max(LIMITS.briefsPerProduct.max).optional(),
});
export type StartRunInput = z.input<typeof startRunSchema>;

/**
 * Create ad on one product (spec §4.1): inserts the run (`briefing`) and its
 * chat. The browser then sends the first message to the session.
 */
export async function startRun(input: StartRunInput): Promise<({ ok: true } & StartedRun) | Fail> {
  const parsed = startRunSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That request isn't valid." };
  const { brandId, productId, ...rest } = parsed.data;
  return createRun(await createClient(), brandId, productId, rest);
}

async function createRun(
  supabase: Supabase,
  brandId: string,
  productId: string,
  opts: Omit<z.output<typeof startRunSchema>, "brandId" | "productId">,
): Promise<({ ok: true } & StartedRun) | Fail> {
  // R10 D7: nothing starts before Confirm brand kit.
  const [{ data: kit }, { data: product }] = await Promise.all([
    supabase.from("brand_kits").select("kit_status").eq("brand_id", brandId).maybeSingle(),
    supabase.from("products").select("id, images").eq("brand_id", brandId).eq("id", productId).maybeSingle(),
  ]);
  if (!kit) return { ok: false, error: "Brand not found." };
  if (kit.kit_status !== "approved") return { ok: false, error: "Confirm the brand kit first." };
  if (!product) return { ok: false, error: "That product isn't in this brand." };

  const base = await baseSettings(supabase, brandId, opts);
  if (!base.ok) return base;
  const { artifactId } = base;
  const settings = opts.ideasCount ? { ...base.settings, ideasCount: opts.ideasCount } : base.settings;

  // A reference photo must be one of the product's own (as Change photo, R9 D2).
  const reference = opts.referenceImageUrl ?? null;
  if (reference && !imageUrls(product.images).includes(reference)) {
    return { ok: false, error: "That photo isn't one of this product's." };
  }

  // A second submit of the same thing (#273): a run of this product made in
  // the last few seconds whose first message hasn't gone out is returned
  // instead of a second run.
  const recent = await sameRunJustMade(supabase, productId, opts.parentRunId ?? null);
  if (recent) return { ok: true, productId, ...recent };

  const { data: run, error } = await supabase
    .from("ad_runs")
    .insert({
      brand_id: brandId,
      product_id: productId,
      artifact_id: artifactId,
      parent_run_id: opts.parentRunId ?? null,
      status: "briefing" as const,
      goal_preset: settings.goalPreset,
      goal: settings.goal,
      offer: (settings.offer ?? null) as Json,
      ideas_count: settings.ideasCount,
      preferred_angles: settings.preferredAngles,
      rules: settings.rules,
      reference_image_url: reference,
      exclude_angles: opts.excludeAngles ?? [],
      placement: base.placement,
    })
    .select("id")
    .single();
  if (error || !run) {
    console.error("[runs] insert failed", error);
    return { ok: false, error: "Couldn't start the run. Try again." };
  }
  const { data: chat, error: chatError } = await supabase
    .from("chats")
    .insert({ brand_id: brandId, run_id: run.id })
    .select("id")
    .single();
  if (chatError || !chat) {
    console.error("[runs] chat insert failed", chatError);
    // Don't leave a run without its chat.
    await supabase.from("ad_runs").delete().eq("id", run.id);
    return { ok: false, error: "Couldn't start the run. Try again." };
  }
  return { ok: true, productId, runId: run.id, chatId: chat.id };
}

/**
 * The product's newest run, if it was made in the last
 * `LIMITS.run.duplicateWindowMs` from the same parent, is still `briefing`
 * and its chat has no message yet: what a double click on Write briefs made.
 */
async function sameRunJustMade(supabase: Supabase, productId: string, parentRunId: string | null): Promise<{ runId: string; chatId: string } | null> {
  const since = new Date(Date.now() - LIMITS.run.duplicateWindowMs).toISOString();
  let query = supabase
    .from("ad_runs")
    .select("id, chats(id, chat_messages(id))")
    .eq("product_id", productId)
    .eq("status", "briefing")
    .gte("created_at", since);
  query = parentRunId ? query.eq("parent_run_id", parentRunId) : query.is("parent_run_id", null);
  const { data } = await query.order("created_at", { ascending: false }).limit(1).maybeSingle();
  const chat = data?.chats;
  return data && chat && chat.chat_messages.length === 0 ? { runId: data.id, chatId: chat.id } : null;
}

/** The settings a new run starts from (spec §2.4): the composer's, else the parent run's, else the artifact's. */
async function baseSettings(
  supabase: Supabase,
  brandId: string,
  opts: { settings?: RunSettings; artifactId?: string | null; parentRunId?: string | null; placement?: AdPlacement },
): Promise<{ ok: true; settings: RunSettings; artifactId: string | null; placement: AdPlacement } | Fail> {
  let artifactId = opts.artifactId ?? null;
  let settings = opts.settings ?? null;
  let placement = opts.placement ?? null;
  const columns = "goal_preset, goal, offer, ideas_count, preferred_angles, rules";

  if (opts.parentRunId) {
    const { data: parent } = await supabase
      .from("ad_runs")
      .select(`artifact_id, placement, ${columns}`)
      .eq("id", opts.parentRunId)
      .eq("brand_id", brandId)
      .maybeSingle();
    if (!parent) return { ok: false, error: "That run wasn't found." };
    artifactId ??= parent.artifact_id;
    settings ??= fromRow(parent);
    placement ??= parent.placement === "instagram" ? "instagram" : "website";
  }
  if (artifactId) {
    const { data: artifact } = await supabase
      .from("ad_artifacts")
      .select(columns)
      .eq("id", artifactId)
      .eq("brand_id", brandId)
      .maybeSingle();
    if (!artifact) return { ok: false, error: "That saved artifact wasn't found." };
    settings ??= fromRow(artifact);
  }
  return { ok: true, settings: settings ?? runSettingsSchema.parse({}), artifactId, placement: placement ?? DEFAULT_PLACEMENT };
}

function fromRow(r: { goal_preset: string | null; goal: string | null; offer: Json | null; ideas_count: number; preferred_angles: Angle[]; rules: string[] }): RunSettings {
  return runSettingsSchema.parse({
    goalPreset: r.goal_preset,
    goal: r.goal,
    offer: r.offer,
    ideasCount: r.ideas_count,
    preferredAngles: r.preferred_angles,
    rules: r.rules,
  });
}

/**
 * Generate for an approval that is no longer the session's newest message
 * (the user chatted while the cards waited), for only the briefs that fit
 * today's limit (spec §4.2, R9 D4), or with no approval waiting at all
 * (`toolCallId` null: the agent didn't ask, or the user cancelled and then
 * edited the cards). The SDK resumes only an approval in the newest message,
 * so this does the same work as `generateAds`, closes the old call if there
 * is one and adds a short message saying what happened.
 */
export async function generateRunFromEditor(
  runId: string,
  toolCallId: string | null,
  scope: { onlyBriefIds?: string[] } = {},
): Promise<GenerateResult> {
  const parsed = z.object({ onlyBriefIds: z.array(z.uuid()).max(LIMITS.imagesPerOwnerPerDay).optional() }).safeParse(scope);
  if (!parsed.success || !z.uuid().safeParse(runId).success) return { ok: false, error: "Those briefs aren't valid." };
  const supabase = await createClient();
  const run = await openRun(supabase, runId);
  if (!run) return { ok: false, error: "This run can't be generated any more." };
  const result = await startGeneration(supabase, run.brand_id, { runId }, parsed.data);
  if (result.ok) {
    const { adIds, perProduct, summary } = result;
    await closeApproval(supabase, run.chatId, toolCallId, { adIds, perProduct, summary }, `Started ${adIds.length} ad${adIds.length === 1 ? "" : "s"}. They render below in about a minute.`);
  }
  return result;
}

/** Cancel for an approval that is no longer the session's newest message. The run stays `review`. */
export async function cancelRunFromEditor(runId: string, toolCallId: string): Promise<{ ok: true } | Fail> {
  if (!z.uuid().safeParse(runId).success) return { ok: false, error: "That run isn't valid." };
  const supabase = await createClient();
  const run = await openRun(supabase, runId);
  if (!run) return { ok: false, error: "This run isn't waiting any more." };
  await closeApproval(supabase, run.chatId, toolCallId, null, "Cancelled. Tell me what to change in the briefs.");
  return { ok: true };
}

/** Discard run (spec §2.4): `cancelled`, its waiting briefs discarded. */
export async function discardRun(runId: string): Promise<{ ok: true } | Fail> {
  if (!z.uuid().safeParse(runId).success) return { ok: false, error: "That run isn't valid." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ad_runs")
    .update({ status: "cancelled" })
    .eq("id", runId)
    .in("status", ["briefing", "review"])
    .select("id");
  if (error || !data?.length) return { ok: false, error: "This run can't be discarded." };
  await supabase.from("briefs").update({ status: "discarded" }).eq("run_id", runId).eq("status", "proposed");
  return { ok: true };
}

/**
 * A `briefing` run opened in a tab that has no first message queued for it,
 * whose chat has no message (#273): its first message never went out, so no
 * turn will write its briefs. It moves to `review`, where the editor shows
 * the product with Retry, as a failed write does.
 */
export async function releaseEmptyRun(runId: string): Promise<void> {
  if (!z.uuid().safeParse(runId).success) return;
  const supabase = await createClient();
  const { data: chat } = await supabase.from("chats").select("id, chat_messages(id)").eq("run_id", runId).maybeSingle();
  if (!chat || chat.chat_messages.length) return;
  await supabase.from("ad_runs").update({ status: "review" }).eq("id", runId).eq("status", "briefing");
}

async function openRun(supabase: Supabase, runId: string) {
  const [{ data: run }, { data: chat }] = await Promise.all([
    supabase.from("ad_runs").select("brand_id").eq("id", runId).eq("status", "review").maybeSingle(),
    supabase.from("chats").select("id").eq("run_id", runId).maybeSingle(),
  ]);
  return run && chat ? { brand_id: run.brand_id, chatId: chat.id } : null;
}

type GeneratePart = Extract<RunUIMessage["parts"][number], { type: "tool-generateAds" }>;

async function closeApproval(supabase: Supabase, chatId: string, toolCallId: string | null, output: GenerateOutput | null, note: string) {
  try {
    const messages = await loadMessages<RunUIMessage>(supabase, chatId);
    const changed = messages
      .filter((m) => m.parts.some((p) => p.type === "tool-generateAds" && p.toolCallId === toolCallId))
      .map((m) => ({ ...m, parts: m.parts.map((p) => (p.type === "tool-generateAds" && p.toolCallId === toolCallId ? closePart(p, output) : p)) }));
    if (!changed.length && toolCallId) return;
    const said: RunUIMessage = { id: `msg-${crypto.randomUUID()}`, role: "assistant", parts: [{ type: "text", text: note }] };
    await saveMessages(supabase, chatId, [...changed, said]);
  } catch (error) {
    console.error("[runs] closing the approval in the chat failed", error);
  }
}

/** Generate: a plain result without the approval. Cancel: a denied approval, as the SDK would save it. */
function closePart(p: GeneratePart, output: GenerateOutput | null): GeneratePart {
  if (p.state !== "approval-requested") return p;
  const { approval, ...rest } = p;
  return output
    ? ({ ...rest, state: "output-available", output: { adIds: output.adIds, summary: output.summary } } as GeneratePart)
    : ({ ...rest, state: "output-denied", approval: { id: approval.id, approved: false, reason: "The user clicked Cancel." } } as GeneratePart);
}

function imageUrls(images: Json): string[] {
  if (!Array.isArray(images)) return [];
  return (images as { url?: string }[]).map((i) => i?.url).filter((u): u is string => typeof u === "string");
}
