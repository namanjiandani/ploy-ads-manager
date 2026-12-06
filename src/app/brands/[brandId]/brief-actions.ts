"use server";

// Server actions of the brief editor (pause 2, spec §1.5). They run as the
// visitor, so RLS applies. Edits only touch `proposed` briefs: approved ones
// are a snapshot of what was generated.
import { z } from "zod";
import { loadChat, saveMessages } from "@/lib/chat/store";
import type { ChatUIMessage } from "@/lib/chat/tools";
import { COST_BUFFER, IMAGE_MODELS, MODELS } from "@/lib/config";
import { markProductRetried } from "@/lib/briefs/chat-patch";
import type { EditorBrief, EditorData } from "@/lib/briefs/editor-types";
import { imagesUsedToday, startGeneration, type GenerateOutput, type GenerateResult } from "@/lib/briefs/generate";
import { allowedAngles, ANGLES, type Angle } from "@/lib/briefs/rules";
import { loadBriefContext, writeBriefs, type ProductResult } from "@/lib/briefs/write";
import { LIMITS } from "@/lib/limits";
import { priceText } from "@/lib/price";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string };
type Supabase = Awaited<ReturnType<typeof createClient>>;

const BRIEF_COLUMNS = "id, product_id, angle, headline, cta, show_price, scene, status" as const;

export async function loadBriefEditor(brandId: string, campaignId: string): Promise<{ ok: true; data: EditorData } | Fail> {
  const supabase = await createClient();
  const ctx = await loadBriefContext(supabase, campaignId);
  if (!ctx || ctx.campaign.brandId !== brandId) return { ok: false, error: "Campaign not found." };

  const [{ data: briefs, error }, usedToday] = await Promise.all([
    supabase
      .from("briefs")
      .select(BRIEF_COLUMNS)
      .eq("campaign_id", campaignId)
      .in("status", ["proposed", "approved"])
      .order("created_at")
      .order("id"),
    imagesUsedToday(supabase),
  ]);
  if (error || !briefs) return { ok: false, error: "We couldn't load the briefs. Try again." };

  const generateModel = MODELS.imageGenerate as keyof typeof IMAGE_MODELS;
  return {
    ok: true,
    data: {
      campaign: { id: ctx.campaign.id, name: ctx.campaign.name, offer: ctx.campaign.offer },
      products: ctx.products.map((p) => ({
        id: p.id,
        title: p.title,
        image: packshotUrl(p.images),
        priceLine: priceText(p.price, p.compare_at_price, ctx.currency),
        briefs: briefs.filter((b) => b.product_id === p.id && b.status === "proposed").map(toEditorBrief),
        approvedAngles: briefs.filter((b) => b.product_id === p.id && b.status === "approved").map((b) => b.angle),
      })),
      allowedAngles: allowedAngles({ hasOffer: !!ctx.campaign.offer, hasProofPoints: ctx.kit.proofPoints.length > 0 }),
      avoid: ctx.avoid,
      costPerAd: IMAGE_MODELS[generateModel].pricePerImage * COST_BUFFER,
      usedToday,
      dailyLimit: LIMITS.imagesPerOwnerPerDay,
    },
  };
}

// Lengths are not limited here: an over-long headline is saved as typed and
// flagged in the editor, so the user's text is never lost. Generate checks.
const BriefPatch = z
  .object({
    headline: z.string().max(500),
    cta: z.string().max(200),
    scene: z.string().max(5000),
    show_price: z.boolean(),
  })
  .partial();

/** Inline edits, debounced in the browser (spec §1.5). */
export async function updateBrief(briefId: string, patch: z.infer<typeof BriefPatch>): Promise<{ ok: true } | Fail> {
  const parsed = BriefPatch.safeParse(patch);
  if (!parsed.success) return { ok: false, error: "That edit isn't valid." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("briefs")
    .update(parsed.data)
    .eq("id", briefId)
    .eq("status", "proposed")
    .select("id");
  if (error) return { ok: false, error: "Couldn't save. Check your connection." };
  if (!data?.length) return { ok: false, error: "This brief can't be edited any more." };
  return { ok: true };
}

/** Remove works down to 1 brief per product (spec §1.5). */
export async function removeBrief(briefId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: brief } = await supabase
    .from("briefs")
    .select("campaign_id, product_id")
    .eq("id", briefId)
    .eq("status", "proposed")
    .maybeSingle();
  if (!brief) return { ok: false, error: "This brief can't be removed any more." };
  const { count } = await supabase
    .from("briefs")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", brief.campaign_id)
    .eq("product_id", brief.product_id)
    .eq("status", "proposed");
  if ((count ?? 0) <= 1) return { ok: false, error: "Each product keeps at least one brief." };
  const { error } = await supabase.from("briefs").update({ status: "discarded" }).eq("id", briefId);
  if (error) return { ok: false, error: "Couldn't remove it. Try again." };
  return { ok: true };
}

/** Add angle: the briefs model writes one brief with this angle for the product. */
export async function addAngle(
  brandId: string,
  campaignId: string,
  productId: string,
  angle: Angle,
): Promise<{ ok: true; brief: EditorBrief } | Fail> {
  if (!ANGLES.includes(angle)) return { ok: false, error: "Unknown angle." };
  const supabase = await createClient();
  const result = await writeBriefs(supabase, brandId, { campaignId, productIds: [productId], angle });
  const product = result.perProduct[0];
  if (!result.ok || !product || product.error || !result.briefIds.length) {
    return { ok: false, error: product?.error ?? result.error ?? "Couldn't write that brief. Try again." };
  }
  const brief = await loadBrief(supabase, result.briefIds[0]);
  return brief ? { ok: true, brief } : { ok: false, error: "Couldn't load the new brief." };
}

/**
 * Retry for one product whose brief writing failed (spec §1.5). Also marks
 * the product as written in the saved writeBriefs result, so the agent
 * doesn't keep telling the user it failed.
 */
export async function retryProductBriefs(
  brandId: string,
  campaignId: string,
  productId: string,
  perProduct?: number,
): Promise<{ ok: true; briefs: EditorBrief[]; angles: Angle[]; briefIds: string[] } | Fail> {
  const supabase = await createClient();
  const result = await writeBriefs(supabase, brandId, { campaignId, productIds: [productId], perProduct });
  const product: ProductResult | undefined = result.perProduct[0];
  if (!result.ok || !product || product.error) {
    return { ok: false, error: product?.error ?? result.error ?? "Couldn't write briefs. Try again." };
  }
  try {
    const chat = await loadChat(supabase, brandId);
    const { changed } = chat
      ? markProductRetried(chat.messages, campaignId, productId, { angles: product.angles, briefIds: result.briefIds })
      : { changed: null };
    if (chat && changed) await saveMessages(supabase, chat.chatId, [changed]);
  } catch (error) {
    console.error("[briefs] updating the writeBriefs result failed", error);
  }
  const { data } = await supabase.from("briefs").select(BRIEF_COLUMNS).in("id", result.briefIds).order("created_at");
  return { ok: true, briefs: (data ?? []).map(toEditorBrief), angles: product.angles, briefIds: result.briefIds };
}

/**
 * Generate for an approval that is no longer in the newest chat message (the
 * user chatted while the editor was open). The AI SDK resumes only an
 * approval in the newest message, so this runs the same work as
 * `generateAds` and closes the old call in the saved chat, like Confirm does
 * for pause 1 (decisions.md, E4).
 */
export async function generateFromEditor(brandId: string, campaignId: string, toolCallId: string): Promise<GenerateResult> {
  const supabase = await createClient();
  const result = await startGeneration(supabase, brandId, campaignId);
  if (result.ok) {
    const { adIds, perProduct, summary } = result;
    await closeApproval(supabase, brandId, toolCallId, { adIds, perProduct, summary });
  }
  return result;
}

/** Cancel for an approval that is no longer in the newest chat message. */
export async function cancelFromEditor(brandId: string, toolCallId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  await closeApproval(supabase, brandId, toolCallId, null);
  return { ok: true };
}

async function closeApproval(supabase: Supabase, brandId: string, toolCallId: string, output: GenerateOutput | null) {
  try {
    const chat = await loadChat(supabase, brandId);
    if (!chat) return;
    const changed = chat.messages
      .filter((m) => m.parts.some((p) => p.type === "tool-generateAds" && p.toolCallId === toolCallId))
      .map((m) => ({ ...m, parts: m.parts.map((p) => (p.type === "tool-generateAds" && p.toolCallId === toolCallId ? closePart(p, output) : p)) }));
    await saveMessages(supabase, chat.chatId, changed as ChatUIMessage[]);
  } catch (error) {
    console.error("[briefs] closing the approval in the chat failed", error);
  }
}

type GeneratePart = Extract<ChatUIMessage["parts"][number], { type: "tool-generateAds" }>;

/**
 * Generate: a plain result, without the approval (nothing will replay it,
 * and an unsigned approved approval in the history could be re-checked).
 * Cancel: a denied approval, which is what the SDK itself would save.
 */
function closePart(p: GeneratePart, output: GenerateOutput | null): GeneratePart {
  if (p.state !== "approval-requested") return p;
  const { approval, ...rest } = p;
  return output
    ? ({ ...rest, state: "output-available", output } as GeneratePart)
    : ({ ...rest, state: "output-denied", approval: { id: approval.id, approved: false, reason: "The user clicked Cancel." } } as GeneratePart);
}

async function loadBrief(supabase: Supabase, id: string): Promise<EditorBrief | null> {
  const { data } = await supabase.from("briefs").select(BRIEF_COLUMNS).eq("id", id).maybeSingle();
  return data ? toEditorBrief(data) : null;
}

function toEditorBrief(b: { id: string; angle: Angle; headline: string; cta: string; show_price: boolean; scene: string }): EditorBrief {
  return { id: b.id, angle: b.angle, headline: b.headline, cta: b.cta, show_price: b.show_price, scene: b.scene };
}

function packshotUrl(images: Json): string | null {
  if (!Array.isArray(images)) return null;
  const list = images as { url?: string; kind?: string }[];
  return (list.find((i) => i?.kind === "packshot") ?? list[0])?.url ?? null;
}
