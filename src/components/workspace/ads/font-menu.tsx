"use client";

// The ad editor's font menu (spec §1.7): the brand's own font, then the
// curated set, each name in its own face. It stays open after a pick, so
// fonts can be tried one after the other while the ad changes beside it.
import { ChevronDown } from "lucide-react";
import { Fragment } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CURATED_FONTS, curatedFont } from "@/lib/ads/curated-fonts";
import type { AdFont } from "@/lib/ads/text-layer";
import { useAdFont } from "./ad-canvas";

/** Stands for null, which a radio item can't hold. */
const BRAND = "brand";
const GROUPS = [...new Set(CURATED_FONTS.map((f) => f.group))];

export function FontMenu({ value, brandFont, disabled, onPick }: { value: string | null; brandFont: AdFont | null; disabled: boolean; onPick: (id: string | null) => void }) {
  const picked = curatedFont(value);
  return (
    <div className="space-y-1.5">
      <span id="ad-font-label" className="block text-sm font-medium">
        Font
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger
          id="ad-font"
          aria-labelledby="ad-font-label ad-font"
          disabled={disabled}
          className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-input bg-transparent px-2.5 text-left text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30"
        >
          <FontName font={picked ?? brandFont} note={picked ? undefined : "Brand font"} />
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] rounded-xl">
          <DropdownMenuRadioGroup value={picked?.id ?? BRAND} onValueChange={(id) => onPick(id === BRAND ? null : id)}>
            <Item id={BRAND} font={brandFont} note="Brand font" />
            {GROUPS.map((group) => (
              <Fragment key={group}>
                <DropdownMenuLabel>{group}</DropdownMenuLabel>
                {CURATED_FONTS.filter((f) => f.group === group).map((f) => (
                  <Item key={f.id} id={f.id} font={f} />
                ))}
              </Fragment>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function Item({ id, font, note }: { id: string; font: AdFont | null; note?: string }) {
  return (
    <DropdownMenuRadioItem value={id} textValue={font?.family ?? note} className="h-9" onSelect={(e) => e.preventDefault()}>
      <FontName font={font} note={note} />
    </DropdownMenuRadioItem>
  );
}

function FontName({ font, note }: { font: AdFont | null; note?: string }) {
  const face = useAdFont(font);
  return (
    <span className="flex min-w-0 items-baseline gap-2">
      {font && (
        <span className="truncate text-base leading-tight" style={face ? { fontFamily: `"${face}"` } : undefined}>
          {font.family}
        </span>
      )}
      {note && <span className="shrink-0 text-xs text-muted-foreground">{note}</span>}
    </span>
  );
}
