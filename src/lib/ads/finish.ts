// The finished file of a layered ad (spec §4.4, R11 D12): its current
// picture with the words, price and button set in. Made on Approve and kept;
// made on the fly for the download of an ad that isn't approved yet. The row
// is read as the visitor; only the upload uses the admin client.
import "server-only";
import type { KitColors } from "@/lib/brand-kit";
import type { Supabase } from "@/lib/campaigns/context";
import { offerText } from "@/lib/campaigns/types";
import { priceText } from "@/lib/price";
import { createAdminClient } from "@/lib/supabase/admin";
import { curatedFont } from "./curated-fonts";
import { ensureAdFont } from "./font";
import { renderAd } from "./render";
import { fetchStored } from "./stored-file";
import type { TextTone } from "./text-layer";

const BUCKET = "ad-images";

export async function loadFinishable(supabase: Supabase, adId: string) {
  const { data } = await supabase
    .from("ads")
    .select(
      "id, owner_id, brand_id, layered, headline, cta, show_price, text_tone, text_font, final_url, current_version_id, approved_version_id, brands(currency, brand_kits(colors)), products(handle, title, price, compare_at_price), briefs(angle), campaigns(offer), ad_versions!ads_current_version_id_fkey(image_url, version_no)",
    )
    .eq("id", adId)
    .maybeSingle();
  return data;
}
export type Finishable = NonNullable<Awaited<ReturnType<typeof loadFinishable>>>;

export async function finishedPng(ad: Finishable): Promise<Buffer> {
  const url = ad.ad_versions?.image_url;
  if (!url) throw new Error("no picture");
  const [picture, font] = await Promise.all([
    fetchStored(url).then((file) => Buffer.from(file)),
    curatedFont(ad.text_font) ?? ensureAdFont(ad.brand_id!, { keep: true }),
  ]);
  if (!ad.layered) return picture;
  const p = ad.products;
  return renderAd(
    picture,
    {
      headline: ad.headline ?? "",
      cta: ad.cta ?? "",
      price: ad.show_price && p ? priceText(p.price, p.compare_at_price, ad.brands?.currency ?? null) : null,
      offer: offerText(ad.campaigns?.offer),
      tone: ad.text_tone as TextTone,
      primary: (ad.brands?.brand_kits?.colors as Partial<KitColors> | null)?.primary ?? null,
    },
    font,
  );
}

/** Renders and stores the finished file, with one retry. Null when it couldn't be made. */
export async function storeFinished(ad: Finishable): Promise<{ path: string; url: string } | null> {
  const storage = createAdminClient().storage.from(BUCKET);
  const path = `${ad.owner_id}/${ad.id}/final-${ad.current_version_id}-${Date.now()}.png`;
  for (let i = 0; i < 2; i++) {
    try {
      const { error } = await storage.upload(path, await finishedPng(ad), { contentType: "image/png", upsert: true });
      if (error) throw error;
      return { path, url: storage.getPublicUrl(path).data.publicUrl };
    } catch (error) {
      console.error(`[finish] ${ad.id} (${i + 1}/2)`, error);
    }
  }
  return null;
}

/** The path comes from a row the visitor can write, so only a file in their own folder is ever deleted. */
export async function removeFinished(ownerId: string, path: string | null): Promise<void> {
  if (path?.startsWith(`${ownerId}/`) && !path.includes("..")) await createAdminClient().storage.from(BUCKET).remove([path]);
}
