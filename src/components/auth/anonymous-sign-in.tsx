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

export function AnonymousSignIn() {
  const router = useRouter();

  useEffect(() => {
    pending ??= ensureSession();
    pending.then((signedIn) => {
      if (signedIn) router.refresh();
    });
  }, [router]);

  return null;
}
