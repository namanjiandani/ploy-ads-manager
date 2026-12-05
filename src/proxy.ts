// Runs before every page and route (not static assets). Its one job is to
// refresh the Supabase session: getClaims() renews an expiring access token and
// the new cookies are written to both the request (so Server Components in this
// same request see them) and the response (so the browser keeps them).
// It does not sign anyone in; the browser does that on the first visit
// (src/components/auth/anonymous-sign-in.tsx). See docs/decisions.md.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        // Cache-Control headers from @supabase/ssr stop a CDN from caching a
        // response that sets someone's auth cookie.
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  // Do not put code between createServerClient and getClaims: the refresh must
  // happen first, or users get signed out at random.
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    // Everything except Next's static files, image optimizer, and files with
    // an image/font extension (public/ assets).
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
  ],
};
