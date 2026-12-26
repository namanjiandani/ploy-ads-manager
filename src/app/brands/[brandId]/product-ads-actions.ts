"use server";

// Product ads (spec §1.5c, R13): one product, up to six templates, one ad
// each. A set is a campaign with `origin: 'product'`. Runs as the visitor
// (RLS); writing and drawing go on in `after()`.
import { after } from "next/server";
import { z } from "zod";
import { writeCampaignAds } from "@/lib/campaigns/write";
import { imagesLeftToday, limitMessage } from "@/lib/jobs/daily-limit";
import { LIMITS } from "@/lib/limits";
import { templateById } from "@/lib/product-ads/templates";
import { isGiftCard } from "@/lib/products/suitability";
import { createClient } from "@/lib/supabase/server";

const Input = z.object({
  /** Made by the browser, so its page opens on the click. */
  id: z.uuid(),
  brandId: z.uuid(),
  productId: z.uuid(),
  templates: z
    .array(z.union([z.string().refine((t) => !!templateById(t)), z.uuid()], "Pick another template."))
    .min(1, "Pick a template.")
    .max(LIMITS.productTemplatesMax, `Pick up to ${LIMITS.productTemplatesMax} templates.`)
    .refine((t) => new Set(t).size === t.length, "Each template can be picked once."),
});

const TRY_AGAIN = "That didn't work on our side. Try again.";

export async function makeProductAds(raw: z.infer<typeof Input>): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pick a product and templates." };
  const { id, brandId, productId, templates } = parsed.data;
  const supabase = await createClient();
  // The rest are the brand's own styles (#325).
  const own = templates.filter((t) => !templateById(t));
  const [{ data: product }, left, styles] = await Promise.all([
    supabase.from("products").select("id, title, product_type, tags, available, images, brands(brand_kits(kit_status))").eq("id", productId).eq("brand_id", brandId).maybeSingle(),
    imagesLeftToday(supabase),
    own.length ? supabase.from("brand_styles").select("id").eq("brand_id", brandId).is("removed_at", null).in("id", own) : null,
  ]);
  if (own.length !== (styles?.data?.length ?? 0)) return { ok: false, error: "One of your styles is no longer there. Pick another." };
  if (!product) return { ok: false, error: "This product is no longer in the catalog. Pick another." };
  if (product.brands?.brand_kits?.kit_status !== "approved") return { ok: false, error: "Check your brand first." };
  if (!product.available) return { ok: false, error: "This product is sold out. Pick another." };
  if (isGiftCard(product) || !Array.isArray(product.images) || !product.images.length) return { ok: false, error: "This product has no photo we can use. Pick another." };
  if (left < 1) return { ok: false, error: limitMessage(0) };

  const { error } = await supabase
    .from("campaigns")
    .insert({ id, brand_id: brandId, origin: "product", status: "writing", title: product.title.slice(0, LIMITS.campaignTitleMaxChars), templates });
  if (error?.code === "23505") {
    // The same request again, after its answer got lost: the set is already being made. RLS only shows their own.
    const { data: mine } = await supabase.from("campaigns").select("id").eq("id", id).eq("brand_id", brandId).eq("origin", "product").maybeSingle();
    return mine ? { ok: true } : { ok: false, error: TRY_AGAIN };
  }
  if (error) {
    console.error("[product-ads] insert failed", error);
    return { ok: false, error: TRY_AGAIN };
  }
  const { error: linkError } = await supabase.from("campaign_products").insert({ campaign_id: id, product_id: productId });
  if (linkError) {
    console.error("[product-ads] link failed", linkError);
    await supabase.from("campaigns").delete().eq("id", id);
    return { ok: false, error: TRY_AGAIN };
  }
  after(() => writeCampaignAds(supabase, id, { templates }));
  return { ok: true };
}
