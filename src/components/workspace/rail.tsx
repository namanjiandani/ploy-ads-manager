"use client";

import { ImagesIcon, MegaphoneIcon, PackageIcon, PaletteIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { ThemeMenu } from "@/components/theme/theme-menu";
import { cn } from "@/lib/utils";
import type { WorkspaceView } from "./use-workspace-url";

const ITEMS: { view: WorkspaceView; label: string; icon: LucideIcon }[] = [
  { view: "kit", label: "Brand kit", icon: PaletteIcon },
  { view: "campaigns", label: "Campaigns", icon: MegaphoneIcon },
  { view: "products", label: "Product ads", icon: PackageIcon },
  { view: "ads", label: "Ads", icon: ImagesIcon },
];

/**
 * The one piece of furniture (spec §1.1): a slim bar on the left, along the
 * bottom on a phone. It is there from the brand screen on; until the brand
 * kit is confirmed the others wait.
 */
export function Rail({ name, logoUrl, view, toReview, locked, onChange }: { name: string; logoUrl: string | null; view: WorkspaceView; toReview: number; locked: boolean; onChange: (v: WorkspaceView) => void }) {
  return (
    <div className="flex shrink-0 items-center border-t bg-background sm:w-20 sm:flex-col sm:border-t-0 sm:border-r sm:py-4">
      <Link href="/#brands" aria-label={`${name}. All your brands`} title="All your brands" className={cn("ml-3 flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl p-1 font-semibold hover:bg-muted sm:mb-6 sm:ml-0 sm:w-16", logoUrl && "dark:bg-white dark:hover:bg-white/90")}>
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote store image
          <img src={logoUrl} alt="" className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="flex size-9 items-center justify-center rounded-xl bg-card shadow-card">{name.slice(0, 1).toUpperCase()}</span>
        )}
      </Link>
      <nav aria-label="Brand" className="flex flex-1 justify-around py-1.5 sm:flex-none sm:flex-col sm:gap-2 sm:py-0">
        {ITEMS.map(({ view: v, label, icon: Icon }) => (
          <button
            key={v}
            type="button"
            aria-current={view === v ? "page" : undefined}
            disabled={locked && v !== "kit"}
            onClick={() => !locked && onChange(v)}
            className="group relative flex w-18 flex-col items-center gap-1 rounded-xl py-1 text-[11px] font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-40 aria-[current]:text-foreground"
          >
            <span className="flex h-8 w-14 items-center justify-center rounded-full transition-colors group-hover:bg-muted group-aria-[current]:bg-foreground group-aria-[current]:text-background dark:group-aria-[current]:bg-muted dark:group-aria-[current]:text-primary">
              <Icon className="size-5" aria-hidden />
            </span>
            {label}
            {v === "ads" && toReview > 0 && !locked && (
              <span className="absolute -top-0.5 right-1.5 min-w-5 rounded-full bg-status-info px-1 text-center text-[11px] leading-5 text-status-info-foreground tabular-nums">
                {toReview}
                <span className="sr-only"> to review</span>
              </span>
            )}
          </button>
        ))}
      </nav>
      <ThemeMenu className="mt-auto hidden sm:flex" />
    </div>
  );
}
