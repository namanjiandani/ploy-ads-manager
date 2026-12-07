"use client";

// Gives every visitor their own workspace with no login screen [D2.4].
// On mount: if the browser has no Supabase session, sign in anonymously, then
// refresh the route so Server Components re-render as the new user.
// Runs in the browser (not in proxy.ts) so Supabase's per-IP rate limit on
// anonymous sign-ins sees the visitor's IP, and crawlers that don't run JS
// don't create users. See docs/decisions.md.
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

// One sign-in per page load, even if React mounts this twice (Strict Mode).
let pending: Promise<boolean> | null = null;

async function ensureSession(): Promise<boolean> {
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  if (data.session) return false;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.error("Anonymous sign-in failed:", error.message);
    return false;
  }
  return true;
}

/**
 * Resolves once the browser has a session (or sign-in has failed). Forms that
 * write rows await this first, so a fast first-visit submit doesn't reach the
 * server before the anonymous user exists.
 */
export function whenSignedIn(): Promise<boolean> {
  pending ??= ensureSession();
  return pending;
}

/**
 * After Sign out (R7 D10): forget the old answer and start a fresh anonymous
 * workspace, as on a first visit.
 */
export function startFreshSession(): Promise<boolean> {
  pending = ensureSession();
  return pending;
}

export function AnonymousSignIn() {
  const router = useRouter();

  useEffect(() => {
    whenSignedIn().then((signedIn) => {
      if (signedIn) router.refresh();
    });
  }, [router]);

  return null;
}
