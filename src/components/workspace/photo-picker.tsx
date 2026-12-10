"use client";

// The product-photo picker (R9 D2, #267): a grid of the product's photos,
// the current one ringed. Used by the brief card and the ad drawer's
// Change photo; picking the current one just closes it.
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function PhotoPicker({
  open,
  onOpenChange,
  images,
  current,
  description,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  images: string[];
  current: string | null;
  description: string;
  onPick: (url: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Choose the photo</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <ul className="grid max-h-[60vh] grid-cols-4 gap-2 overflow-y-auto p-0.5 sm:grid-cols-5">
          {images.map((url) => {
            const isCurrent = url === current;
            return (
              <li key={url}>
                <button
                  type="button"
                  onClick={() => {
                    if (!isCurrent) onPick(url);
                    onOpenChange(false);
                  }}
                  aria-label={isCurrent ? "Current photo" : "Use this photo"}
                  aria-pressed={isCurrent}
                  className={cn(
                    "block aspect-square w-full overflow-hidden rounded-md border bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    isCurrent ? "ring-2 ring-foreground" : "hover:border-foreground/40",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- Shopify CDN */}
                  <img src={url} alt="" className="size-full object-cover" loading="lazy" />
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
