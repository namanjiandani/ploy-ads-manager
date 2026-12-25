"use server";

// Server actions of the kit screen (spec §1.4, pause 1, R10 D7). They run as the
// visitor (RLS applies), except the logo upload, which writes to Storage with
// the secret key (spec §3.5: server-only writes, path starts with owner_id).
import { after } from "next/server";
import type {
  KitLogo,
  LogoCandidate,
  Provenance,
  SetAsideItem,
  SuggestedProduct,
} from "@/lib/brand-kit";
import { applyBrandChange, brandChange } from "@/lib/campaigns/brand-change";
import { makeStarterCampaigns } from "@/lib/campaigns/starter";
import { imageSize } from "@/lib/research/logo";
import {
  ConfirmKitInput,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  type KitScreenData,
} from "@/lib/setup/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { kitDraftFrom, kitUpdate } from "@/lib/setup/kit-draft";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string };

/**
 * Upload a logo (spec §1.4, §3.5) to `{owner_id}/brands/{brand_id}/logo.{ext}`
 * and add it to the kit's candidates right away, so it survives a reload.
 * Picking it is saved by Confirm, like every other edit.
 */
export async function uploadLogo(formData: FormData): Promise<{ ok: true; candidate: LogoCandidate } | Fail> {
  const brandId = String(formData.get("brandId") ?? "");
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Choose an image file." };
  const ext = LOGO_TYPES[file.type as keyof typeof LOGO_TYPES];
  if (!ext) return { ok: false, error: "Use a PNG, JPEG or WebP image." };
  if (file.size > LOGO_MAX_BYTES) return { ok: false, error: "That file is over 3 MB. Try a smaller one." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const ownerId = claims?.claims.sub;
  const { data: kit } = await supabase.from("brand_kits").select("logo").eq("brand_id", brandId).maybeSingle();
  if (!ownerId || !kit) return { ok: false, error: "Brand not found." };

  const bytes = Buffer.from(await file.arrayBuffer());
  const size = imageSize(bytes);
  if (!size) return { ok: false, error: "That file doesn't look like an image we can read." };

  const path = `${ownerId}/brands/${brandId}/logo.${ext}`;
  const admin = createAdminClient();
  const { error: uploadError } = await admin.storage
    .from("ad-images")
    .upload(path, bytes, { contentType: file.type, upsert: true });
  if (uploadError) {
    console.error("[setup] logo upload failed", uploadError);
    return { ok: false, error: "The upload failed. Try again." };
  }
  // Same path on every upload, so bust caches with a version.
  const url = `${admin.storage.from("ad-images").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
  const candidate: LogoCandidate = { url, width: size.width, height: size.height, source: "upload" };

  const logo = kit.logo as KitLogo | null;
  const others = (logo?.candidates ?? []).filter((c) => c.source !== "upload");
  const next: KitLogo = logo
    ? { ...logo, candidates: [...others, candidate] }
    : { ...candidate, candidates: [candidate] };
  const { error } = await supabase
    .from("brand_kits")
    .update({ logo: next as unknown as Json })
    .eq("brand_id", brandId);
  if (error) console.error("[setup] logo candidate save failed", error);
  return { ok: true, candidate };
}

/** The brand cards' data, for the brand screen and the Brand kit tab, read fresh from the database (spec §1.4). */
export async function loadKitScreen(brandId: string): Promise<{ ok: true; data: KitScreenData } | Fail> {
  const supabase = await createClient();
  const { data: brand } = await supabase.from("brands").select("id, brand_kits(*)").eq("id", brandId).maybeSingle();
  if (!brand) return { ok: false, error: "Brand not found." };
  const kit = brand.brand_kits;
  const picks = ((kit?.sources ?? {}) as { suggested_products?: SuggestedProduct[] | null }).suggested_products ?? [];
  const { data: products } = picks.length
    ? await supabase.from("products").select("images").in("id", picks.map((p) => p.product_id))
    : await supabase.from("products").select("images").eq("brand_id", brandId).limit(3);
  return {
    ok: true,
    data: {
      brandId: brand.id,
      kit: kitDraftFrom(kit),
      provenance: (isObject(kit?.provenance) ? kit.provenance : {}) as Provenance,
      // Past the first photo, usually a packshot, stores put the product in a scene.
      photos: (products ?? []).flatMap((p) => {
        const urls = (Array.isArray(p.images) ? (p.images as { url?: string }[]) : []).flatMap((i) => i.url ?? []);
        return urls.length ? [urls[Math.min(1, urls.length - 1)]] : [];
      }),
      setAside: (Array.isArray(kit?.set_aside) ? kit.set_aside : []) as SetAsideItem[],
    },
  };
}

/**
 * Confirm brand kit (spec §1.4, §2.1 pause 1, R10 D7): saves the kit as the
 * screen left it and approves it (`confirmed_at`, `kit_updated_at`), and
 * marks the brand ready. Only a draft kit is
 * written: once approved, edits go through the Brand kit tab (R7 D2), so a
 * second Confirm (another tab, a double click) is a no-op.
 */
export async function confirmKit(raw: ConfirmKitInput): Promise<{ ok: true } | Fail> {
  const parsed = ConfirmKitInput.safeParse(raw);
  if (!parsed.success) {
    console.error("[kit] invalid confirm input", parsed.error.issues);
    return { ok: false, error: "Some fields aren't valid. Check the highlighted ones." };
  }
  const input = parsed.data;
  const supabase = await createClient();
  const { data: brand } = await supabase
    .from("brands")
    .select("id, research_status, starter_claimed_at, brand_kits(*)")
    .eq("id", input.brandId)
    .maybeSingle();
  if (!brand?.brand_kits) return { ok: false, error: "Brand not found." };
  if (brand.brand_kits.kit_status === "approved") return { ok: true };

  const now = new Date().toISOString();
  const change = brandChange(kitDraftFrom(brand.brand_kits), input.kit);
  const { error: kitError } = await supabase
    .from("brand_kits")
    .update({
      ...kitUpdate(input.kit, (brand.brand_kits.provenance ?? {}) as Provenance, input.edited, now),
      confirmed_at: now,
      kit_status: "approved",
      kit_updated_at: now,
      ...(change.style ? { picture_style_changed_at: now } : {}),
    })
    .eq("brand_id", input.brandId)
    .eq("kit_status", "draft");
  if (kitError) {
    console.error("[kit] confirm failed", kitError);
    return { ok: false, error: "We couldn't save your brand kit. Your edits are still here; try again." };
  }
  if (brand.research_status !== "ready") {
    const { error } = await supabase.from("brands").update({ research_status: "ready" }).eq("id", input.brandId);
    if (error) console.error("[kit] brand status update failed", error);
  }
  // The early ads follow the user's edits (spec §2.5). A brand filled in by hand has none yet: they start now (§5.5).
  if (brand.starter_claimed_at) await applyBrandChange(supabase, input.brandId, change);
  else after(() => makeStarterCampaigns(supabase, input.brandId));
  return { ok: true };
}

// --- helpers ----------------------------------------------------------------

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
