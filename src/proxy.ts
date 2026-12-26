// Runs before every page and route (not static assets). It refreshes the
// Supabase session: getClaims() renews an expiring access token and the new
// cookies are written to both the request (so Server Components in this same
// request see them) and the response (so the browser keeps them).
// Shared demo workspace (src/lib/demo-workspace.ts): if the visitor isn't the
// demo user yet, it signs them in as that user here, on the server, so the
// password never reaches the browser. Otherwise it signs no one in; the browser
// does that on the first visit (src/components/auth/anonymous-sign-in.tsx).
// See docs/decisions.md.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { demoUser } from "@/lib/demo-workspace";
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
  const { data } = await supabase.auth.getClaims();

  const demo = demoUser();
  // /api/jobs is called server to server with JOB_SECRET and no cookies: no
  // session needed, and signing in there would only spend Supabase's sign-in
  // rate limit. An old anonymous session (another email) is replaced.
  if (
    demo &&
    !request.nextUrl.pathname.startsWith("/api/jobs") &&
    String(data?.claims.email ?? "").toLowerCase() !== demo.email.toLowerCase()
  ) {
    const { error } = await supabase.auth.signInWithPassword(demo);
    if (error) console.error("[auth] demo sign-in failed", error.message);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except Next's static files, image optimizer, and files with
    // an image/font extension (public/ assets).
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf)$).*)",
  ],
};
