// POST /api/jobs/run (spec §5.1): the internal job route. Checks the secret,
// claims the job with a conditional update, schedules `runAdJob` with
// `after()` and answers 202 straight away. Each call is its own invocation,
// so each ad has its own 300 s budget (D1.6, D2.5).
import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { inAiSpan, startAiSpan } from "@/lib/ai/tracing";
import { runAdJob } from "@/lib/jobs/run";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 300;

export async function POST(req: Request) {
  if (!secretMatches(req.headers.get("x-job-secret"))) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => null)) as { jobId?: unknown } | null;
  const jobId = typeof body?.jobId === "string" ? body.jobId : null;
  if (!jobId) return Response.json({ error: "jobId is required" }, { status: 400 });

  const admin = createAdminClient();
  const now = new Date().toISOString();
  // The claim: queued → running, only if still queued. A duplicate request
  // claims nothing and gets a 200.
  const { data: claimed, error } = await admin
    .from("jobs")
    .update({ status: "running", started_at: now, heartbeat_at: now })
    .eq("id", jobId)
    .eq("status", "queued")
    .select("id, ad_id, owner_id")
    .maybeSingle();
  if (error) {
    console.error("[jobs/run] claim failed", error);
    return Response.json({ error: "Claim failed" }, { status: 500 });
  }
  if (!claimed) return Response.json({ claimed: false }, { status: 200 });

  // The card leaves "Waiting…" as soon as the job is claimed.
  await admin
    .from("ads")
    .update({ status: "generating", error: null })
    .eq("id", claimed.ad_id)
    .eq("owner_id", claimed.owner_id);

  const claimedAt = Date.now();
  // One Braintrust trace per job: its image calls, text check and retry together.
  after(() => inAiSpan(startAiSpan("ad_job", { jobId, adId: claimed.ad_id }), () => runAdJob(jobId, claimedAt)));
  return Response.json({ claimed: true }, { status: 202 });
}

function secretMatches(given: string | null): boolean {
  const expected = process.env.JOB_SECRET;
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
