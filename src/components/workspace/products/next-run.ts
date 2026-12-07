"use client";

// More angles and Make another (spec §2.4): a new run on the product from an
// earlier run's settings, with every angle the product's ads used excluded.
// The run's panel sends the first message when it shows.
import { startRun } from "@/app/brands/[brandId]/run-actions";
import type { BrandAd } from "@/lib/brand-live/types";
import type { AdAngle } from "@/lib/jobs/library-types";
import { queueFirstMessage } from "./run-review";

/** Every angle these ads used. */
export function anglesUsed(ads: BrandAd[]): AdAngle[] {
  return [...new Set(ads.flatMap((a) => (a.angle ? [a.angle] : [])))];
}

export async function startNextRun(input: {
  brandId: string;
  productId: string;
  parentRunId: string | null;
  /** The product's ads, for the angles to exclude. */
  ads: BrandAd[];
  /** Make another: 1. */
  ideasCount?: number;
}): Promise<{ ok: true; runId: string } | { ok: false; error: string }> {
  const res = await startRun({
    brandId: input.brandId,
    productId: input.productId,
    parentRunId: input.parentRunId,
    excludeAngles: anglesUsed(input.ads.filter((a) => a.product_id === input.productId)),
    ideasCount: input.ideasCount,
  }).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
  if (!res.ok) return res;
  queueFirstMessage(res.runId, "");
  return { ok: true, runId: res.runId };
}
