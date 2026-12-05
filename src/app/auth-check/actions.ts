"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Both actions use the visitor's own session (server.ts), so RLS decides what
// they can touch. Inserts take owner_id from the column default, auth.uid().

export async function addTestBrand() {
  const supabase = await createClient();
  const suffix = crypto.randomUUID().slice(0, 8);
  const { error } = await supabase.from("brands").insert({
    domain: `rls-check-${suffix}.example`,
    store_url: `https://rls-check-${suffix}.example`,
  });
  if (error) throw new Error(`Insert failed: ${error.message}`);
  revalidatePath("/auth-check");
}

export async function deleteTestBrands() {
  const supabase = await createClient();
  const { error } = await supabase.from("brands").delete().like("domain", "rls-check-%");
  if (error) throw new Error(`Delete failed: ${error.message}`);
  revalidatePath("/auth-check");
}
