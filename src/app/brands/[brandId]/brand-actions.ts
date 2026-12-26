"use server";

// Deleting a brand (spec §1.8, #184). Runs as the visitor, so RLS limits it
// to their own brand; only the Storage cleanup uses the admin client, on
// paths read from that brand's own rows.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "ad-images";
const REMOVE_CHUNK = 100;

/**
 * Delete the brand row; everything below it (kit, products, campaigns, briefs,
 * ads, versions, jobs, feedback, notes, chats) cascades. Then
 * remove its files from Storage: every ad version's picture, the finished
 * files, the logo, the pictures of its own styles and the ad font. Refused while one of its ads is drawing, so no job writes into a
 * brand that is gone. A Storage failure is logged, not shown: the brand is
 * already deleted.
 */
export async function deleteBrand(brandId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!z.uuid().safeParse(brandId).success) return { ok: false, error: "Brand not found." };
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const ownerId = claims?.claims.sub;
  const { data: brand } = await supabase.from("brands").select("id").eq("id", brandId).maybeSingle();
  if (!ownerId || !brand) return { ok: false, error: "Brand not found." };

  const { count: running } = await supabase
    .from("jobs")
    .select("id, ads!inner(brand_id)", { count: "exact", head: true })
    .eq("ads.brand_id", brandId)
    .in("status", ["queued", "running"]);
  if (running) return { ok: false, error: "An ad is still being drawn. Try again when it's done." };

  // Read the file paths before the rows go. Named FK: ads also points at
  // ad_versions (current and approved version).
  const { data: versions, error: readError } = await supabase
    .from("ad_versions")
    .select("image_path, ads!ad_versions_ad_id_fkey!inner(brand_id, final_path)")
    .eq("ads.brand_id", brandId)
    .range(0, 9999);
  if (readError) {
    console.error("[brand] reading image paths failed", readError);
    return { ok: false, error: "We couldn't delete the brand. Try again." };
  }

  const { error } = await supabase.from("brands").delete().eq("id", brandId);
  if (error) {
    console.error("[brand] delete failed", error);
    return { ok: false, error: "We couldn't delete the brand. Try again." };
  }

  try {
    const admin = createAdminClient();
    const logoFolder = `${ownerId}/brands/${brandId}`;
    const { data: logos } = await admin.storage.from(BUCKET).list(logoFolder, { limit: 1000 });
    const paths = [
      // Only this owner's files, whatever a row says.
      ...new Set((versions ?? []).flatMap((v) => [v.image_path, v.ads.final_path]).filter((p): p is string => !!p && p.startsWith(`${ownerId}/`))),
      ...(logos ?? []).map((f) => `${logoFolder}/${f.name}`),
    ];
    for (let i = 0; i < paths.length; i += REMOVE_CHUNK) {
      const { error: removeError } = await admin.storage.from(BUCKET).remove(paths.slice(i, i + REMOVE_CHUNK));
      if (removeError) console.error("[brand] storage cleanup failed", removeError);
    }
  } catch (cleanupError) {
    console.error("[brand] storage cleanup failed", cleanupError);
  }

  revalidatePath("/");
  return { ok: true };
}
