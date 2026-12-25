// POST /api/campaigns/brief (spec §1.5b, §4.2): the prompt box's text turned
// into a campaign brief for the user to check. The user waits about 10 s for
// it, so it is a route, not an action (decisions.md, #292). The campaign row
// is only inserted once there is a brief: Cancel, or a failed call, leaves
// nothing behind.
import { loadBrandContext } from "@/lib/campaigns/context";
import { draftCampaignBrief, type DraftBrief } from "@/lib/campaigns/brief";
import { imagesLeftToday, limitMessage } from "@/lib/jobs/daily-limit";
import { PromptInput, type CampaignBrief } from "@/lib/campaigns/types";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 90;

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const parsed = PromptInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the text.", 400);
  const input = parsed.data;
  const supabase = await createClient();
  const [{ data: brand }, { data: products }, context] = await Promise.all([
    supabase.from("brands").select("id, brand_kits(kit_status)").eq("id", input.brandId).maybeSingle(),
    supabase
      .from("products")
      .select("id, title, price, compare_at_price, tags, product_type, available, images, published_at")
      .eq("brand_id", input.brandId)
      .in("id", input.productIds),
    loadBrandContext(supabase, input.brandId),
  ]);
  if (!brand || !context) return fail("Brand not found.", 404);
  if (brand.brand_kits?.kit_status !== "approved") return fail("Check your brand first.", 409);
  const picked = input.productIds.flatMap((id) => products?.find((p) => p.id === id) ?? []);
  if (picked.length !== input.productIds.length) return fail("One of those products is no longer in the catalog. Pick again.", 409);

  const left = await imagesLeftToday(supabase);
  if (left < 1) return fail(limitMessage(0), 429);

  let draft: DraftBrief = { title: "", description: input.prompt.slice(0, 300), goal: "", productIds: picked.map((p) => p.id), offer: input.offer, note: null };
  if (!input.byHand) {
    try {
      draft = await draftCampaignBrief(supabase, input.brandId, context, { prompt: input.prompt, offer: input.offer, picked });
    } catch (error) {
      console.error("[campaigns] brief failed", error);
      return fail("We couldn't write the brief.", 502);
    }
  }
  const { productIds, note, ...text } = draft;
  const { data: row, error } = await supabase
    .from("campaigns")
    .insert({ brand_id: input.brandId, origin: "prompt", status: "review", prompt: input.prompt || null, ...text })
    .select("id")
    .single();
  if (error) {
    console.error("[campaigns] insert failed", error);
    return fail("We couldn't save the brief.", 500);
  }
  if (productIds.length) await supabase.from("campaign_products").insert(productIds.map((product_id, position) => ({ campaign_id: row.id, product_id, position })));
  return Response.json({ id: row.id, ...text, productIds, note } satisfies CampaignBrief);
}
