"use client";

import { ResearchChecklist, RESEARCH_HINT, waitingDetail } from "@/components/workspace/research-checklist";
import { RESEARCH_STEPS } from "@/lib/research/steps";

// The address just submitted in this tab. The brand page's loading state reads
// it, so the same screen stays up while that page loads.
let opening: string | null = null;
export const setOpening = (domain: string | null) => {
  opening = domain;
};

/** The brand page while it loads: the research page after a submit, else a quiet page. */
export function BrandLoading() {
  return (
    <div className="h-dvh overflow-y-auto bg-background" aria-busy>
      {opening ? <OpeningStore domain={opening} /> : null}
    </div>
  );
}

/** The research page (spec §1.3) as it looks at the start, shown on the click while the server checks the store. */
export function OpeningStore({ domain }: { domain: string }) {
  return (
    <ResearchChecklist
      domain={domain}
      title="Researching your store"
      hint={RESEARCH_HINT}
      elapsed={0}
      rows={RESEARCH_STEPS.map(({ step, label }, i) => ({ step, label, status: i ? "pending" : "running", detail: waitingDetail(step) }))}
    />
  );
}
