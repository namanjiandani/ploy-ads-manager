"use server";

// What the campaign screens need to know about a product before ads are made
// (spec §1.5a). Runs as the visitor, so RLS applies.
import { COST_BUFFER, IMAGE_MODELS, MODELS } from "@/lib/config";

/** Per-image price with the buffer, for "Redraw 12 ads, about $0.71" (spec §2.5). */
export async function imagePrice(): Promise<number> {
  return IMAGE_MODELS[MODELS.imageGenerate as keyof typeof IMAGE_MODELS].pricePerImage * COST_BUFFER;
}
