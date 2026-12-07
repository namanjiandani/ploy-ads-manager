// GET /auth/confirm: where Supabase's emails land (spec §3.5, R7 D10).
// - `token_hash` and `type`: the confirm and magic-link templates pointed at
//   this route. Works in any browser.
// - `code`: Supabase's default templates (PKCE). Works in the browser that
//   asked for the link, which holds the code verifier.
// Either way the session cookies are set here, then the visitor goes home.
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["email", "magiclink", "email_change", "signup", "invite", "recovery"];

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  // Only paths on this site, so the link can't send anyone elsewhere.
  const next = url.searchParams.get("next");
  const home = new URL(next && next.startsWith("/") && !next.startsWith("//") ? next : "/", url.origin);

  const supabase = await createClient();
  let error: { message: string } | null = null;
  if (tokenHash && type && TYPES.includes(type)) {
    ({ error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash }));
  } else if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else {
    error = { message: "missing token" };
  }

  if (error) {
    console.error("[auth] confirm failed", error.message);
    home.pathname = "/";
    home.search = "?auth=failed";
  }
  return NextResponse.redirect(home);
}
