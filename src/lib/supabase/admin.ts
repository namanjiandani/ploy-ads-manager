// Secret-key (service-role) Supabase client: bypasses Row Level Security. Server-only.
// Use it for trusted server work (pipeline writes, storage uploads), never
// with input you have not validated, and never import it from client code.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseUrl } from "./env";

export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("Missing env var SUPABASE_SECRET_KEY. See .env.example.");
  return createClient<Database>(supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
