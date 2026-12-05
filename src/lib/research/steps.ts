// The research checklist (spec §1.3). Shared by the research tool (server),
// which writes `brands.research_step`, and the work panel (browser), which
// renders it. No server-only imports here.
import type { Database } from "@/lib/supabase/database.types";

export type ResearchStep = Database["public"]["Enums"]["research_step"];
export type BrandStatus = Database["public"]["Enums"]["brand_status"];

/** The checklist rows, in order. `done` is the end state, not a row. */
export const RESEARCH_STEPS = [
  { step: "detect", label: "Store found" },
  { step: "catalog", label: "Catalog" },
  { step: "branding", label: "Brand look" },
  { step: "inferring", label: "Brand voice" },
  { step: "suggesting", label: "Picking products" },
] as const satisfies ReadonlyArray<{ step: Exclude<ResearchStep, "done">; label: string }>;

const ORDER: ResearchStep[] = ["detect", "catalog", "branding", "inferring", "suggesting", "done"];

export function stepIndex(step: ResearchStep): number {
  return ORDER.indexOf(step);
}

/** How a finished checklist row ended, and how long it took. */
export type StepState = { step: Exclude<ResearchStep, "done">; status: "done" | "skipped" | "failed"; ms: number };

/** Warning code written to `brands.research_warnings` when Firecrawl is skipped. */
export const FIRECRAWL_SKIPPED = "firecrawl_skipped";

/**
 * A brand still `researching` whose row hasn't moved for this long is treated
 * as failed: the instance running it died (spec §5.4).
 */
export const RESEARCH_STALE_MS = 5 * 60_000;

/**
 * Research hasn't started yet: a new brand, or one reset by Retry. The chat
 * route forces the `researchStore` tool on the first step in this state.
 */
export function isResearchPending(b: { research_status: BrandStatus; research_step: ResearchStep }) {
  return b.research_status === "researching" && b.research_step === "detect";
}

export function isResearchStale(b: { research_status: BrandStatus; updated_at: string }, now = Date.now()) {
  return b.research_status === "researching" && now - new Date(b.updated_at).getTime() > RESEARCH_STALE_MS;
}
