"use server";

// Server actions of the setup screen (spec §1.4, pause 1). They run as the
// visitor (RLS applies), except the logo upload, which writes to Storage with
// the secret key (spec §3.5: server-only writes, path starts with owner_id).
import type {
  KitLogo,
  LogoCandidate,
  Provenance,
  SetAsideItem,
  SuggestedProduct,
} from "@/lib/brand-kit";
import { loadChat, saveMessages } from "@/lib/chat/store";
import type { ChatUIMessage } from "@/lib/chat/tools";
import { fallbackReason, rankCandidates } from "@/lib/research/candidates";
import { imageSize } from "@/lib/research/logo";
import { LIMITS } from "@/lib/config";
import { isBestseller, isNewProduct } from "@/lib/products/labels";
import { isGiftCard, isSmallPhoto } from "@/lib/products/suitability";
import { FIRECRAWL_SKIPPED } from "@/lib/research/steps";
import {
  ConfirmInput,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  type CampaignDraft,
  type CatalogCheck,
  type SetupData,
  type SetupMode,
  type SetupProduct,
} from "@/lib/setup/types";
import { CATALOG_STALE_MS, syncCatalog } from "@/lib/store/sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { kitDraftFrom, kitUpdate } from "@/lib/setup/kit-draft";
import type { Json, Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Fail = { ok: false; error: string };

const PRODUCT_COLUMNS = "id, title, product_type, price, compare_at_price, available, images, tags, published_at" as const;
type ProductRow = Pick<
  Tables<"products">,
  "id" | "title" | "product_type" | "price" | "compare_at_price" | "available" | "images" | "tags" | "published_at"
>;

/**
 * Everything the setup screen shows, read fresh from the database. Products
 * start empty, or with the ones chat named (`preselectIds`), never with our
 * picks (R9 D1: intent first). Our picks wait behind "Suggest products for
 * me": research's 3 on the first campaign; on a later one (campaign-only
 * mode, spec §2.4), picks that leave out the last campaign's products where
 * the catalog allows. Both vary product types.
 */
export async function loadSetup(
  brandId: string,
  mode: SetupMode = "brand_and_campaign",
  preselectIds: string[] = [],
): Promise<{ ok: true; data: SetupData } | Fail> {
  const supabase = await createClient();
  const [{ data: brand }, products, { data: campaigns }] = await Promise.all([
    supabase
      .from("brands")
      .select("id, domain, currency, research_warnings, catalog_synced_at, brand_kits(*)")
      .eq("id", brandId)
      .maybeSingle(),
    loadAllProducts(supabase, brandId),
    supabase
      .from("campaigns")
      .select("name, campaign_products(product_id)")
      .eq("brand_id", brandId)
      .order("created_at", { ascending: false }),
  ]);
  if (!brand) return { ok: false, error: "Brand not found." };
  if (!products) return { ok: false, error: "We couldn't load the product catalog. Try again." };
  const kit = brand.brand_kits;

  const sources = (isObject(kit?.sources) ? kit.sources : {}) as { suggested_products?: SuggestedProduct[] | null };
  const byId = new Map(products.map((p) => [p.id, p]));
  const suggested = (Array.isArray(sources.suggested_products) ? sources.suggested_products : []).filter((s) =>
    byId.has(s.product_id),
  );
  const rankedRows = rankCandidates(products);
  const ranked = rankedRows.map((p) => p.id);
  const lastCampaign = mode === "campaign_only" ? campaigns?.[0] : undefined;
  const suggestions = suggestPicks(
    suggested,
    rankedRows,
    new Set(lastCampaign?.campaign_products.map((cp) => cp.product_id) ?? []),
    brand.currency,
  );
  // Newest campaign first, so each product gets the latest one it was in.
  const usedIn = new Map<string, string>();
  for (const c of campaigns ?? []) for (const cp of c.campaign_products) if (!usedIn.has(cp.product_id)) usedIn.set(cp.product_id, c.name);
  const preselected = [...new Set(preselectIds)]
    .filter((id) => byId.has(id))
    .slice(0, LIMITS.productsPerCampaign.max)
    .map((product_id) => ({ product_id, reason: null }));

  const name = kit?.name?.trim() || brand.domain;
  const month = new Date().toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  // "Loopy · December", then "Loopy · December 2" for a second campaign that
  // month, so the switcher never shows two campaigns with one name.
  const taken = new Set((campaigns ?? []).map((c) => c.name));
  let campaignName = `${name} · ${month}`;
  for (let n = 2; taken.has(campaignName); n++) campaignName = `${name} · ${month} ${n}`;
  return {
    ok: true,
    data: {
      brandId: brand.id,
      domain: brand.domain,
      currency: brand.currency,
      kit: kitDraftFrom(kit),
      provenance: (isObject(kit?.provenance) ? kit.provenance : {}) as Provenance,
      setAside: (Array.isArray(kit?.set_aside) ? kit.set_aside : []) as SetAsideItem[],
      // Gift cards never reach the screen (R9 D3).
      products: products.filter((p) => !isGiftCard(p)).map((p) => toSetupProduct(p, usedIn.get(p.id) ?? null)),
      rankedIds: ranked,
      suggestions,
      campaign: {
        id: crypto.randomUUID(),
        name: campaignName,
        goal: "",
        goalPreset: null,
        offer: { text: "", code: "", ends_at: "" },
        products: preselected,
        ideasPerProduct: LIMITS.briefsPerProduct.default,
      },
      firecrawlSkipped: brand.research_warnings.includes(FIRECRAWL_SKIPPED),
      catalogSyncedAt: brand.catalog_synced_at,
    },
  };
}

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

/**
 * Confirm (spec §1.4, §2.1): save the kit and the campaign, mark the brand
 * ready and give any waiting `confirmSetup` call in the saved chat its
 * output. The client then calls `addToolOutput({ campaignId })`.
 *
 * The campaign id comes from the client, so Retry after a failure writes the
 * same campaign instead of a second one. A failure part-way removes the
 * campaign again, so nothing half-saved is left behind.
 */
export async function confirmSetup(raw: ConfirmInput): Promise<{ ok: true; campaignId: string } | Fail> {
  const parsed = ConfirmInput.safeParse(raw);
  if (!parsed.success) {
    console.error("[setup] invalid confirm input", parsed.error.issues);
    return { ok: false, error: "Some fields aren't valid. Check the highlighted ones." };
  }
  const input = parsed.data;
  const supabase = await createClient();

  const { data: brand } = await supabase
    .from("brands")
    .select("id, research_status, brand_kits(provenance, fonts, kit_status)")
    .eq("id", input.brandId)
    .maybeSingle();
  if (!brand) return { ok: false, error: "Brand not found." };
  // R7 D2, D9: the kit's state decides, not the screen or the agent. A draft
  // kit is saved and approved with this campaign; an approved one is never
  // written here.
  const saveKit = brand.brand_kits?.kit_status !== "approved";
  if (saveKit && !input.kit) return { ok: false, error: "The brand section is missing." };

  const productIds = input.campaign.products.map((p) => p.product_id);
  if (new Set(productIds).size !== productIds.length) return { ok: false, error: "A product is in the list twice." };
  const { data: owned } = await supabase.from("products").select("id").eq("brand_id", input.brandId).in("id", productIds);
  if ((owned ?? []).length !== productIds.length) return { ok: false, error: "A product isn't in this store's catalog." };

  const fail = async (what: string, error: unknown): Promise<Fail> => {
    console.error(`[setup] ${what} failed`, error);
    await supabase.from("campaigns").delete().eq("id", input.campaign.id);
    return { ok: false, error: "We couldn't save your setup. Your edits are still here; try again." };
  };

  const { offer } = input.campaign;
  const { error: campaignError } = await supabase.from("campaigns").upsert({
    id: input.campaign.id,
    brand_id: input.brandId,
    name: input.campaign.name,
    goal: input.campaign.goal || null,
    goal_preset: input.campaign.goalPreset,
    ideas_per_product: input.campaign.ideasPerProduct,
    offer: offer.text
      ? ({ text: offer.text, ...(offer.code ? { code: offer.code } : {}), ...(offer.ends_at ? { ends_at: offer.ends_at } : {}) } as Json)
      : null,
  });
  if (campaignError) return fail("campaign save", campaignError);

  const { error: clearError } = await supabase.from("campaign_products").delete().eq("campaign_id", input.campaign.id);
  if (clearError) return fail("campaign products clear", clearError);
  const { error: productsError } = await supabase.from("campaign_products").insert(
    input.campaign.products.map((p, position) => ({
      campaign_id: input.campaign.id,
      product_id: p.product_id,
      position,
      reason: p.reason,
    })),
  );
  if (productsError) return fail("campaign products save", productsError);

  const now = new Date().toISOString();
  if (saveKit && input.kit) {
    const { error: kitError } = await supabase
      .from("brand_kits")
      .update({
        ...kitUpdate(input.kit, (brand.brand_kits?.provenance ?? {}) as Provenance, input.edited, now),
        confirmed_at: now,
        // R7 D8: the first Confirm approves the kit for good.
        kit_status: "approved",
        kit_updated_at: now,
      })
      .eq("brand_id", input.brandId);
    if (kitError) return fail("kit save", kitError);
  }

  if (brand.research_status !== "ready") {
    const { error: brandError } = await supabase
      .from("brands")
      .update({ research_status: "ready" })
      .eq("id", input.brandId);
    if (brandError) return fail("brand status", brandError);
  }

  // Not fatal: the client gives the call its output too, and that message
  // replaces this one when it reaches the chat route.
  try {
    await closeSetupCalls(supabase, input.brandId, input.campaign.id);
  } catch (error) {
    console.error("[setup] chat update failed", error);
  }
  return { ok: true, campaignId: input.campaign.id };
}

/** Give every waiting `confirmSetup` call in the saved chat its output. */
async function closeSetupCalls(supabase: Supabase, brandId: string, campaignId: string) {
  const chat = await loadChat(supabase, brandId);
  if (!chat) return;
  const changed: ChatUIMessage[] = [];
  for (const m of chat.messages) {
    if (!m.parts.some((p) => p.type === "tool-confirmSetup" && p.state === "input-available")) continue;
    changed.push({
      ...m,
      parts: m.parts.map((p) =>
        p.type === "tool-confirmSetup" && p.state === "input-available"
          ? { ...p, state: "output-available" as const, output: { campaignId } }
          : p,
      ),
    } as ChatUIMessage);
  }
  await saveMessages(supabase, chat.chatId, changed);
}

// --- helpers ----------------------------------------------------------------

/**
 * "Suggest products for me" (R9 D1): research's picks that weren't in the
 * last campaign (they keep the research model's reason), then the best of
 * research's ranking that wasn't either (reason written in code). A first
 * pass takes one per product type. Only if the catalog runs out does a
 * product from the last campaign come back. `last` is empty on the first
 * campaign.
 */
function suggestPicks(
  suggested: SuggestedProduct[],
  ranked: ProductRow[],
  last: Set<string>,
  currency: string | null,
): CampaignDraft["products"] {
  const byId = new Map(ranked.map((p) => [p.id, p]));
  // Every candidate in order of preference, with its reason.
  const order: { p: ProductRow; reason: string }[] = [
    ...suggested.filter((s) => !last.has(s.product_id) && byId.has(s.product_id)).map((s) => ({ p: byId.get(s.product_id)!, reason: s.reason })),
    ...ranked.filter((p) => !last.has(p.id)).map((p) => ({ p, reason: fallbackReason(p, currency) })),
    ...ranked.map((p) => ({ p, reason: fallbackReason(p, currency) })),
  ];
  const out: CampaignDraft["products"] = [];
  const types = new Set<string>();
  const take = (varied: boolean) => {
    for (const { p, reason } of order) {
      if (out.length >= LIMITS.productsPerCampaign.suggested) return;
      if (out.some((o) => o.product_id === p.id)) continue;
      // R9 D1: first pass, one per product type, so 3 picks aren't 3 of a kind.
      const type = p.product_type?.trim().toLowerCase() || p.id;
      if (varied && types.has(type)) continue;
      types.add(type);
      out.push({ product_id: p.id, reason });
    }
  };
  take(true);
  take(false);
  return out;
}

async function loadAllProducts(supabase: Supabase, brandId: string): Promise<ProductRow[] | null> {
  const out: ProductRow[] = [];
  // PostgREST returns at most 1000 rows per request.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("products")
      .select(PRODUCT_COLUMNS)
      .eq("brand_id", brandId)
      .order("title")
      .range(from, from + 999);
    if (error) {
      console.error("[setup] products load failed", error);
      return null;
    }
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

function toSetupProduct(p: ProductRow, usedIn: string | null = null): SetupProduct {
  return {
    id: p.id,
    title: p.title,
    productType: p.product_type,
    price: p.price,
    compareAtPrice: p.compare_at_price,
    available: p.available,
    image: packshotUrl(p.images),
    smallPhoto: isSmallPhoto(p),
    tags: p.tags,
    bestseller: isBestseller(p),
    isNew: isNewProduct(p, Date.now()),
    usedIn,
  };
}

function packshotUrl(images: Json): string | null {
  if (!Array.isArray(images)) return null;
  const list = images as { url?: string; kind?: string }[];
  return (list.find((i) => i?.kind === "packshot") ?? list[0])?.url ?? null;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
