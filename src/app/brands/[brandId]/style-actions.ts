"use server";

// The brand's own styles (spec §1.5c, #325). They run as the visitor (RLS);
// only the picture's upload uses the secret key, like the logo's.
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import type { BrandStyle } from "@/lib/brand-live/types";
import { LIMITS } from "@/lib/limits";
import { readStyle } from "@/lib/product-ads/styles";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string };

const BAD_FILE = "We couldn't open that picture. Use a PNG, JPEG or WebP.";
const TRY_AGAIN = "That didn't work on our side. Try again.";

/** The visitor's id, if the brand is theirs. */
async function ownerOf(supabase: Awaited<ReturnType<typeof createClient>>, brandId: string): Promise<string | null> {
  if (!z.uuid().safeParse(brandId).success) return null;
  const [{ data: claims }, { data: brand }] = await Promise.all([supabase.auth.getClaims(), supabase.from("brands").select("id").eq("id", brandId).maybeSingle()]);
  return brand ? (claims?.claims.sub ?? null) : null;
}

/** The uploaded picture as a clean JPEG (turned upright, no metadata), or null if it isn't one we can read. */
async function pictureFrom(form: FormData): Promise<Buffer | null> {
  const file = form.get("file");
  if (!(file instanceof File)) return null;
  return sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 82 })
    .toBuffer()
    .catch(() => null);
}

/** What style a picture has, in words the user can change before saving. */
export async function readStylePicture(form: FormData): Promise<{ ok: true; name: string; description: string } | Fail> {
  const brandId = String(form.get("brandId") ?? "");
  const owner = await ownerOf(await createClient(), brandId);
  if (!owner) return { ok: false, error: "Brand not found." };
  const jpeg = await pictureFrom(form);
  if (!jpeg) return { ok: false, error: BAD_FILE };
  try {
    return { ok: true, ...(await readStyle(jpeg, { brandId, ownerId: owner })) };
  } catch (error) {
    console.error("[styles] reading a picture failed", error);
    return { ok: false, error: "We couldn't read this picture's style. Describe it in your own words." };
  }
}

const Words = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(LIMITS.styleNameMaxChars),
  description: z.string().trim().min(1, "Say what it should look like.").max(LIMITS.styleDescriptionMaxChars),
});

export async function saveStyle(form: FormData): Promise<{ ok: true; style: BrandStyle } | Fail> {
  const words = Words.safeParse({ name: form.get("name"), description: form.get("description") });
  if (!words.success) return { ok: false, error: words.error.issues[0]?.message ?? TRY_AGAIN };
  const brandId = String(form.get("brandId") ?? "");
  const supabase = await createClient();
  const owner = await ownerOf(supabase, brandId);
  if (!owner) return { ok: false, error: "Brand not found." };
  const { count } = await supabase.from("brand_styles").select("id", { count: "exact", head: true }).eq("brand_id", brandId).is("removed_at", null);
  if ((count ?? 0) >= LIMITS.stylesPerBrand) return { ok: false, error: `You can keep ${LIMITS.stylesPerBrand} styles. Remove one first.` };

  const id = randomUUID();
  let imageUrl: string | null = null;
  if (form.has("file")) {
    const jpeg = await pictureFrom(form);
    if (!jpeg) return { ok: false, error: BAD_FILE };
    // Beside the logo, so deleting the brand removes it too (brand-actions.ts).
    const path = `${owner}/brands/${brandId}/style-${id}.jpg`;
    const files = createAdminClient().storage.from("ad-images");
    const { error } = await files.upload(path, jpeg, { contentType: "image/jpeg" });
    if (error) {
      console.error("[styles] upload failed", error);
      return { ok: false, error: "The upload failed. Try again." };
    }
    imageUrl = files.getPublicUrl(path).data.publicUrl;
  }
  const { data, error } = await supabase
    .from("brand_styles")
    .insert({ id, brand_id: brandId, ...words.data, image_url: imageUrl })
    .select("id, name, description, image_url, removed_at")
    .single();
  if (error) {
    console.error("[styles] save failed", error);
    return { ok: false, error: TRY_AGAIN };
  }
  return { ok: true, style: data };
}

/** Takes a style out of the picker. Ads made from it stay as they are. */
export async function removeStyle(styleId: string): Promise<{ ok: true } | Fail> {
  if (!z.uuid().safeParse(styleId).success) return { ok: false, error: TRY_AGAIN };
  const { error } = await (await createClient()).from("brand_styles").update({ removed_at: new Date().toISOString() }).eq("id", styleId);
  if (error) console.error("[styles] remove failed", error);
  return error ? { ok: false, error: TRY_AGAIN } : { ok: true };
}
