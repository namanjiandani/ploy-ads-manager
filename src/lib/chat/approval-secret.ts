// The secret that signs tool approvals (spec §4.1, §6.5, #88). Without it a
// client could forge a Generate approval, so production fails closed: the
// chat route answers 500 instead of running unsigned. Local dev only warns.
// Pure (no `server-only`), so `node --test` can load it.

let warned = false;

export function approvalSecret(env: Record<string, string | undefined> = process.env): string | undefined {
  const secret = env.AI_APPROVAL_SECRET || undefined;
  if (secret) return secret;
  if (env.NODE_ENV === "production" || env.VERCEL_ENV === "production") {
    console.error("[chat] AI_APPROVAL_SECRET is not set: refusing to run chat turns with unsigned tool approvals");
    throw new Error("AI_APPROVAL_SECRET is not set");
  }
  if (!warned) {
    warned = true;
    console.warn("[chat] AI_APPROVAL_SECRET is not set: tool approvals are not signed (dev only)");
  }
  return undefined;
}
