"use client";

import type { KitSummary } from "@/lib/kit-summary";
import { cn } from "@/lib/utils";

type BrandTab = "campaigns" | "approved" | "kit";

const TABS: { value: BrandTab; label: string }[] = [
  { value: "campaigns", label: "Campaigns" },
  { value: "approved", label: "Approved" },
  { value: "kit", label: "Brand kit" },
];

/**
 * The work panel's brand-level tabs (spec §1.1, R7 D1): Campaigns, Approved
 * and Brand kit. Links in the URL, so Back and a reload keep the tab.
 */
export function BrandTabs({ value, onChange }: { value: BrandTab; onChange: (next: BrandTab) => void }) {
  return (
    <nav aria-label="Brand" className="flex shrink-0 gap-1 border-b bg-card px-2 sm:px-6">
      {TABS.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-current={value === t.value ? "page" : undefined}
          onClick={() => onChange(t.value)}
          className={cn(
            "-mb-px border-b-2 px-3 py-2.5 text-sm transition-colors",
            value === t.value
              ? "border-foreground font-medium text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}

/**
 * The kit chip in the workspace header (spec §1.1, R7 D3): logo, name and
 * up to 3 swatches, always visible, opening the Brand kit tab. On a phone
 * only the logo and name show.
 */
export function KitChip({
  kit,
  fallbackName,
  active,
  disabled,
  onClick,
}: {
  kit: KitSummary;
  fallbackName: string;
  active: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const name = kit.name ?? fallbackName;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={`${name} brand kit`}
      title="Brand kit"
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-full border px-1.5 py-1 pr-3 text-sm transition-colors hover:bg-muted disabled:opacity-60 disabled:hover:bg-transparent",
        active ? "bg-muted" : "bg-card",
      )}
    >
      {kit.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote store image
        <img src={kit.logoUrl} alt="" className="size-6 shrink-0 rounded-full border bg-card object-contain" />
      ) : (
        <span className="size-6 shrink-0 rounded-full border bg-muted" aria-hidden />
      )}
      <span className="min-w-0 truncate font-medium">{name}</span>
      <span className="hidden shrink-0 -space-x-1 sm:flex" aria-hidden>
        {kit.colors.slice(0, 3).map((c, i) => (
          <span key={i} className="size-3 rounded-full border border-card" style={{ backgroundColor: c }} />
        ))}
      </span>
    </button>
  );
}
