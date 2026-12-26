"use client";

import { CheckIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { OwnPhotoOffer } from "@/lib/product-ads/own-photo-offer";
import { cn } from "@/lib/utils";

/** "none": no photo fits. "failed": we couldn't look. */
export type OwnPhotoState = { thumb: string; shows: string } | "looking" | "none" | "failed";

// Kept for the page's life, so going back to a product doesn't look again.
const looks = new Map<string, Promise<OwnPhotoState>>();

function look(brandId: string, productId: string): Promise<OwnPhotoState> {
  const known = looks.get(productId);
  if (known) return known;
  const p: Promise<OwnPhotoState> = fetch(`/api/brands/${brandId}/products/${productId}/photo`)
    .then(async (res) => (res.ok ? (((await res.json()) as OwnPhotoOffer).photo ?? ("none" as const)) : ("failed" as const)))
    .catch(() => "failed" as const);
  looks.set(productId, p);
  void p.then((s) => s === "failed" && looks.delete(productId));
  return p;
}

/** Whether this product has a photo that can be an ad as it is. The first look takes a few seconds. */
export function useOwnPhoto(brandId: string, productId: string): OwnPhotoState {
  const [found, setFound] = useState<{ productId: string; state: OwnPhotoState } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void look(brandId, productId).then((state) => !cancelled && setFound({ productId, state }));
    return () => {
      cancelled = true;
    };
  }, [brandId, productId]);
  return found?.productId === productId ? found.state : "looking";
}

/** "Your photo" above the templates. The same height in every state, so the tiles under it don't move when the answer lands. */
export function OwnPhotoCard({ state, on, used, onToggle }: { state: OwnPhotoState; on: boolean; used: boolean; onToggle: () => void }) {
  const photo = typeof state === "object" ? state : null;
  return (
    <button
      type="button"
      aria-pressed={photo ? on : undefined}
      disabled={!photo}
      onClick={onToggle}
      className={cn(
        "flex h-40 w-full items-center gap-4 rounded-2xl bg-card p-3 text-left shadow-card ring-offset-2 ring-offset-background transition-shadow outline-none focus-visible:ring-3 focus-visible:ring-ring/60 enabled:hover:shadow-[0_12px_32px_rgb(33_33_33/0.14)] sm:gap-5",
        on && photo && "ring-2 ring-foreground",
      )}
    >
      <span className={cn("block aspect-[9/16] h-full shrink-0 overflow-hidden rounded-lg bg-muted", state === "looking" && "animate-pulse motion-reduce:animate-none")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small data URL */}
        {photo && <img src={photo.thumb} alt={photo.shows} className="size-full object-cover" />}
      </span>
      <span className="min-w-0 flex-1 space-y-1" role="status">
        <span className="block font-medium">
          {photo ? "Use it as it is" : state === "looking" ? "Looking through your photos…" : state === "none" ? "No photo fits this time" : "We couldn't look at your photos"}
        </span>
        <span className="block text-sm text-muted-foreground">
          {photo
            ? "Your own photo with only our headline and button on it. Nothing in the photo is redrawn."
            : state === "looking"
              ? "We're checking if one leaves room for a headline and a button."
              : state === "none"
                ? "None of this product's photos leaves room for a headline and a button. The templates below draw a new picture instead."
                : "The templates below still work. Open this product again to have another go."}
        </span>
        {photo && used && <span className="block text-sm text-muted-foreground">Made before</span>}
      </span>
      {photo && (
        <span className={cn("mr-1 flex size-7 shrink-0 items-center justify-center rounded-full", on ? "bg-foreground text-background" : "border-2")}>{on && <CheckIcon className="size-3.5" aria-hidden />}</span>
      )}
    </button>
  );
}
