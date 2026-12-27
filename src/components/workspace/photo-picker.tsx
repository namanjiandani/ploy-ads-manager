"use client";

// The product-photo picker (#267, #269) of the ad editor's Use another photo:
// a dialog with a large preview of the hovered, focused or selected photo
// beside a grid of uncropped tiles. On a phone it is a full-height sheet.
import { ImageIcon } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function PhotoPicker({
  images,
  current,
  onPick,
  description,
  disabled = false,
  hint,
}: {
  images: string[];
  /** The photo in use now. */
  current: string | null;
  /** A different photo was confirmed. */
  onPick: (url: string) => void;
  /** Under the dialog's title: what picking a photo does here. */
  description: string;
  disabled?: boolean;
  /** Beside the thumbnail. */
  hint?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const canPick = images.length > 1 && !disabled;
  const img = current ? (
    // eslint-disable-next-line @next/next/no-img-element -- store CDN images
    <img src={current} alt="" className="size-full object-contain" />
  ) : (
    <ImageIcon className="size-6 text-muted-foreground" aria-hidden />
  );

  return (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">{img}</div>
        {hint && <span className="w-0 min-w-0 flex-1 truncate text-sm text-muted-foreground">{hint}</span>}
        <Button size="pill" variant="outline" className="ml-auto shrink-0" disabled={!canPick} onClick={() => setOpen(true)}>
          <ImageIcon aria-hidden /> Use another photo
        </Button>
      </div>
      {canPick && (
        <Dialog open={open} onOpenChange={setOpen}>
          {/* Phone: a full-height sheet. sm+: a wide dialog, preview left, tiles right. */}
          <DialogContent className="flex flex-col max-sm:inset-0 max-sm:h-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:h-[min(85vh,720px)] sm:max-w-[calc(100%-2rem)] lg:max-w-5xl">
            {open && <PickerBody images={images} current={current} description={description} onCancel={() => setOpen(false)} onUse={(url) => {
              setOpen(false);
              if (url !== current) onPick(url);
            }} />}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function PickerBody({
  images,
  current,
  description,
  onCancel,
  onUse,
}: {
  images: string[];
  current: string | null;
  description: string;
  onCancel: () => void;
  onUse: (url: string) => void;
}) {
  const [selected, setSelected] = useState(current && images.includes(current) ? current : images[0]);
  // The photo the pointer or focus is on; the preview shows it, else the selected one.
  const [looking, setLooking] = useState<string | null>(null);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const list = useRef<HTMLUListElement>(null);
  const preview = looking ?? selected;

  // Arrows move focus across the grid (columns read from the layout), Home/End to the ends.
  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const i = tiles.current.findIndex((t) => t === document.activeElement);
    if (i < 0) return;
    const cols = list.current ? getComputedStyle(list.current).gridTemplateColumns.split(" ").length : 1;
    const next =
      e.key === "ArrowRight" ? i + 1
      : e.key === "ArrowLeft" ? i - 1
      : e.key === "ArrowDown" ? i + cols
      : e.key === "ArrowUp" ? i - cols
      : e.key === "Home" ? 0
      : e.key === "End" ? images.length - 1
      : null;
    if (next === null) return;
    e.preventDefault();
    tiles.current[Math.max(0, Math.min(images.length - 1, next))]?.focus();
  };

  return (
    <>
      <DialogHeader className="shrink-0 pr-8">
        <DialogTitle>Choose the photo</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-3 sm:flex-row sm:gap-4">
        <div className="flex min-h-0 items-center justify-center overflow-hidden rounded-lg border bg-muted max-sm:shrink-0 max-sm:basis-2/5 sm:flex-[3]">
          {/* eslint-disable-next-line @next/next/no-img-element -- store CDN images */}
          <img src={preview} alt={preview === selected ? "Selected photo" : "Photo under the pointer"} className="size-full object-contain" />
        </div>
        <ul
          ref={list}
          aria-label="Product photos"
          onKeyDown={onKeyDown}
          onPointerLeave={() => setLooking(null)}
          className="grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-2 overflow-y-auto p-1 sm:flex-[2] lg:grid-cols-3"
        >
          {images.map((url, i) => {
            const isSelected = url === selected;
            return (
              <li key={url}>
                <button
                  ref={(el) => {
                    tiles.current[i] = el;
                  }}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`Photo ${i + 1} of ${images.length}${url === current ? " (in use now)" : ""}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setSelected(url)}
                  onDoubleClick={() => onUse(url)}
                  onPointerEnter={() => setLooking(url)}
                  onFocus={() => setLooking(url)}
                  onBlur={() => setLooking(null)}
                  className={cn(
                    "relative block aspect-square w-full overflow-hidden rounded-md border bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    isSelected ? "ring-2 ring-foreground" : "hover:border-foreground/40",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- store CDN images */}
                  <img src={url} alt="" className="size-full object-contain" loading="lazy" />
                  {url === current && (
                    <span className="absolute top-1 left-1 rounded-full bg-background/90 px-1.5 py-0.5 text-[10px] font-medium">In use</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <DialogFooter className="shrink-0 rounded-none sm:rounded-b-xl">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={() => onUse(selected)} disabled={selected === current}>
          Use this photo
        </Button>
      </DialogFooter>
    </>
  );
}
