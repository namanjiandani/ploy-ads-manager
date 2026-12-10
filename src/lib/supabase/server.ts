// Supabase client for Server Components, Server Actions and Route Handlers.
// Uses the publishable key plus the request's cookies, so it acts as the signed-in
// (anonymous) user and RLS applies. Create one per request; never share across requests.
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { supabasePublishableKey, supabaseUrl } from "./env";

export async function createClient() {
  const cookieStore = await cookies();
  // With partialPrefetching, cookies() can resolve during a runtime prerender,
  // and auth calls such as getClaims() then read Date.now() to check token
  // expiry, which Next rejects there. io() suspends that prerender; on a real
  // request, in a Server Action or a Route Handler it resolves at once.
  await io();

  return createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // Safe to ignore: proxy.ts refreshes the session on every request.
        }
      },
    },
  });
}
