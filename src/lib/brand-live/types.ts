// The brand's ads and runs as the workspace keeps them live (spec §3.4,
// R10 D10). Types only, safe in the browser.
import type { LibraryAd } from "@/lib/jobs/library-types";
import type { Database } from "@/lib/supabase/database.types";

export type RunStatus = Database["public"]["Enums"]["run_status"];

/** An ad of the brand: the library's card fields plus its run and current version number. */
export type BrandAd = LibraryAd & { run_id: string | null; created_at: string; version_no: number | null };

/** A run, for the product cards' status line (spec §1.4a). */
export type BrandRun = {
  id: string;
  product_id: string;
  status: RunStatus;
  artifact_id: string | null;
  created_at: string;
  /** Briefs per product the run was set up with: "Check briefs · 3 ads" (spec §1.9). */
  ideas_count: number;
};

/** The brand's ads and runs, oldest first. */
export type BrandLiveData = { ads: BrandAd[]; runs: BrandRun[] };

/** R8 D2: no decision yet (running and failed included). */
export function isToReview(a: Pick<BrandAd, "approved_version_id" | "rejected_at">): boolean {
  return !a.approved_version_id && !a.rejected_at;
}
