// Shared demo workspace (decision 2026-12-06, issue #133).
// When DEMO_USER_EMAIL and DEMO_USER_PASSWORD are set, the server signs every
// visitor in as that one Supabase user (src/proxy.ts), so every browser sees
// the same brands, campaigns and ads. Unset them to bring back per-browser
// anonymous workspaces and "Save your work" (R7 D10) unchanged.
// Server only: these names have no NEXT_PUBLIC_ prefix, so Next never ships
// them to the browser.

export type DemoUser = { email: string; password: string };

export function demoUser(): DemoUser | null {
  const email = process.env.DEMO_USER_EMAIL?.trim();
  const password = process.env.DEMO_USER_PASSWORD;
  return email && password ? { email, password } : null;
}

/** True while every visitor shares the demo user's workspace. */
export function isSharedWorkspace(): boolean {
  return demoUser() !== null;
}
