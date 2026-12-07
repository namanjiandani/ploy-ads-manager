"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { claimAndRunResearch } from "@/lib/research/start";
import { detectStore, parseStoreUrl, type DetectFailure } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export type StartBrandState =
  | { status: "idle" }
  | { status: "error"; reason: DetectFailure | "no_session" | "save_failed"; url: string };

/**
 * Home page URL submit (spec §1.2). Detects the store before any row exists,
 * then creates the brand and its chat, starts research (spec §5.4) and opens
 * the workspace. Research runs in `after()`, so closing the tab right after
 * submitting doesn't stop it. A domain that
 * is already in this workspace opens the existing brand instead.
 *
 * Runs as the visitor (server.ts), so RLS scopes every read and write.
 */
export async function startBrand(
  _prev: StartBrandState,
  formData: FormData,
): Promise<StartBrandState> {
  const url = String(formData.get("url") ?? "").trim();
  const address = parseStoreUrl(url);
  if (!address) return { status: "error", reason: "invalid_url", url };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return { status: "error", reason: "no_session", url };

  // Cheap check first: the same domain as typed is already here.
  const existing = await findBrandId(supabase, address.domain);
  if (existing) redirect(`/brands/${existing}`);

  const detected = await detectStore(url);
  if (!detected.ok) return { status: "error", reason: detected.reason, url };
  const { store } = detected;

  // The store may have redirected to another domain we already have.
  if (store.domain !== address.domain) {
    const existingAfterRedirect = await findBrandId(supabase, store.domain);
    if (existingAfterRedirect) redirect(`/brands/${existingAfterRedirect}`);
  }

  const { data: brand, error: brandError } = await supabase
    .from("brands")
    .insert({
      domain: store.domain,
      store_url: store.origin,
      platform: store.platform,
      currency: store.currency,
    })
    .select("id")
    .single();

  if (brandError) {
    // 23505 = unique (owner_id, domain): a double submit won the race.
    const raced = brandError.code === "23505" ? await findBrandId(supabase, store.domain) : null;
    if (raced) redirect(`/brands/${raced}`);
    console.error("startBrand: brand insert failed", brandError);
    return { status: "error", reason: "save_failed", url };
  }

  // The store name from /meta.json, so the brand card has a name before
  // research runs. Research fills in the rest of the kit. Chats belong to a
  // run or an ad (R10 D2), so a new brand has none.
  const now = new Date().toISOString();
  const { error: kitError } = await supabase.from("brand_kits").insert({
    brand_id: brand.id,
    name: store.name,
    provenance: store.name
      ? { name: { source: "scraped", url: `${store.origin}/meta.json`, at: now } }
      : {},
    sources: { meta: store.meta },
  });
  if (kitError) {
    console.error("startBrand: kit insert failed", kitError);
    // Don't leave a brand without its kit.
    await supabase.from("brands").delete().eq("id", brand.id);
    return { status: "error", reason: "save_failed", url };
  }

  await claimAndRunResearch(supabase, brand.id);
  revalidatePath("/");
  redirect(`/brands/${brand.id}`);
}

async function findBrandId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  domain: string,
): Promise<string | null> {
  const { data } = await supabase.from("brands").select("id").eq("domain", domain).maybeSingle();
  return data?.id ?? null;
}
