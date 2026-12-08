// The database half of status-gated tools (#193): the few columns `runGate`
// needs, re-read before each step of a turn because a tool in the step
// before may have changed them (writeBriefs → `review`).
import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { RunGateState } from "./gating";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export async function loadRunGate(supabase: Supabase, runId: string): Promise<RunGateState | null> {
  const [{ data: run }, { count }] = await Promise.all([
    supabase.from("ad_runs").select("status").eq("id", runId).maybeSingle(),
    supabase.from("briefs").select("id", { count: "exact", head: true }).eq("run_id", runId).eq("status", "proposed"),
  ]);
  return run ? { status: run.status, proposedBriefs: count ?? 0 } : null;
}
