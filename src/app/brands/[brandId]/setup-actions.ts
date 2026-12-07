"use server";

// Server actions of the kit screen (spec §1.4, pause 1, R10 D7). They run as the
// visitor (RLS applies), except the logo upload, which writes to Storage with
// the secret key (spec §3.5: server-only writes, path starts with owner_id).
import type {
  KitLogo,
  LogoCandidate,
  Provenance,
  SetAsideItem,
} from "@/lib/brand-kit";
import { imageSize } from "@/lib/research/logo";
import { loadAllProducts, toSetupProduct } from "@/lib/products/catalog";
import { isGiftCard } from "@/lib/products/suitability";
import {
  ConfirmKitInput,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  type CatalogCheck,
  type KitScreenData,
} from "@/lib/setup/types";
import { CATALOG_STALE_MS, syncCatalog } from "@/lib/store/sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { kitDraftFrom, kitUpdate } from "@/lib/setup/kit-draft";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

type Fail = { ok: false; error: string };


/**
 * The new-campaign screen's catalog check (spec §1.4a, R7 D6). If the last
 * read is over 24 h old, re-read Shopify's `products.json` (no Firecrawl, no
 * model) and return the fresh catalog, with the picked products whose price
 * or stock changed. The screen calls this after it opens, so a large catalog
 * never holds it up. A failed read keeps the old rows.
 */
export async function syncCatalogIfStale(brandId: string, pickedIds: string[]): Promise<CatalogCheck> {
  const supabase = await createClient();
  const { data: brand } = await supabase.from("brands").select("domain, catalog_synced_at").eq("id", brandId).maybeSingle();
  if (!brand) return { status: "failed", syncedAt: null };
  const last = brand.catalog_synced_at;
  if (last && Date.now() - Date.parse(last) < CATALOG_STALE_MS) return { status: "fresh", syncedAt: last };

  const ids = pickedIds.slice(0, 10);
  const { data: before } = ids.length
    ? await supabase.from("products").select("id, price, available").in("id", ids)
    : { data: [] };
  let syncedAt: string;
  try {
    syncedAt = await syncCatalog(supabase, brandId, brand.domain);
  } catch (error) {
    console.error("[setup] catalog re-read failed", error);
    return { status: "failed", syncedAt: last };
  }
  const products = await loadAllProducts(supabase, brandId);
  if (!products) return { status: "failed", syncedAt };
  const now = new Map(products.map((p) => [p.id, p]));
  const changed = (before ?? []).flatMap((b) => {
    const p = now.get(b.id);
    if (!p || (p.price === b.price && p.available === b.available)) return [];
    return [{ id: b.id, oldPrice: b.price, wasAvailable: b.available }];
  });
  return { status: "synced", syncedAt, products: products.filter((p) => !isGiftCard(p)).map((p) => toSetupProduct(p)), changed };
}

/**
 * Ask the store whether these products are still in stock (spec §1.4: "sold
 * out since research"), via Shopify's `/products/<handle>.js`. Saves any
 * change to `products.available`. A product the store no longer has counts
 * as sold out; a request that fails keeps what we had.
 */
export async function refreshAvailability(
  brandId: string,
  productIds: string[],
): Promise<{ id: string; available: boolean }[]> {
  const supabase = await createClient();
  const ids = productIds.slice(0, 10);
  const [{ data: brand }, { data: rows }] = await Promise.all([
    supabase.from("brands").select("store_url").eq("id", brandId).maybeSingle(),
    supabase.from("products").select("id, handle, available").eq("brand_id", brandId).in("id", ids),
  ]);
  if (!brand || !rows) return [];

  const checked = await Promise.all(
    rows.map(async (p) => {
      try {
        const res = await fetch(`${brand.store_url}/products/${encodeURIComponent(p.handle)}.js`, {
          signal: AbortSignal.timeout(5_000),
          headers: { accept: "application/json" },
          cache: "no-store",
        });
        if (res.status === 404) return { id: p.id, available: false, was: p.available };
        if (!res.ok) return { id: p.id, available: p.available, was: p.available };
        const json = (await res.json()) as { available?: unknown };
        return { id: p.id, available: json.available === true, was: p.available };
      } catch {
        return { id: p.id, available: p.available, was: p.available };
      }
    }),
  );
  await Promise.all(
    checked
      .filter((c) => c.available !== c.was)
      .map((c) => supabase.from("products").update({ available: c.available }).eq("id", c.id)),
  );
  return checked.map(({ id, available }) => ({ id, available }));
}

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

/** The kit screen's data, read fresh from the database (spec §1.4). */
export async function loadKitScreen(brandId: string): Promise<{ ok: true; data: KitScreenData } | Fail> {
  const supabase = await createClient();
  const { data: brand } = await supabase.from("brands").select("id, brand_kits(*)").eq("id", brandId).maybeSingle();
  if (!brand) return { ok: false, error: "Brand not found." };
  const kit = brand.brand_kits;
  return {
    ok: true,
    data: {
      brandId: brand.id,
      kit: kitDraftFrom(kit),
      provenance: (isObject(kit?.provenance) ? kit.provenance : {}) as Provenance,
      setAside: (Array.isArray(kit?.set_aside) ? kit.set_aside : []) as SetAsideItem[],
    },
  };
}

/**
 * Confirm brand kit (spec §1.4, §2.1 pause 1, R10 D7): saves the kit as the
 * screen left it and approves it (`confirmed_at`, `kit_updated_at`), and
 * marks the brand ready. Nothing else is created. Only a draft kit is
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
    .select("id, research_status, brand_kits(provenance, kit_status)")
    .eq("id", input.brandId)
    .maybeSingle();
  if (!brand?.brand_kits) return { ok: false, error: "Brand not found." };
  if (brand.brand_kits.kit_status === "approved") return { ok: true };

  const now = new Date().toISOString();
  const { error: kitError } = await supabase
    .from("brand_kits")
    .update({
      ...kitUpdate(input.kit, (brand.brand_kits.provenance ?? {}) as Provenance, input.edited, now),
      confirmed_at: now,
      kit_status: "approved",
      kit_updated_at: now,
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
  return { ok: true };
}

// --- helpers ----------------------------------------------------------------

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
