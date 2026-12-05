import Link from "next/link";
import type { Database } from "@/lib/supabase/database.types";

export type BrandCardData = {
  id: string;
  name: string;
  domain: string;
  logoUrl: string | null;
  researchStatus: Database["public"]["Enums"]["brand_status"];
  readyCount: number;
  approvedCount: number;
  /** ISO timestamp, for sorting */
  lastActivity: string;
  /** "5 minutes ago", computed on the server at request time */
  lastActivityLabel: string;
};

const STATUS_LABEL: Record<BrandCardData["researchStatus"], string | null> = {
  researching: "Researching",
  needs_confirmation: "Needs your check",
  research_failed: "Research failed",
  ready: null,
};

export function BrandCard({ brand }: { brand: BrandCardData }) {
  const status = STATUS_LABEL[brand.researchStatus];
  return (
    <Link
      href={`/brands/${brand.id}`}
      className="group flex items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-foreground/20 hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <BrandLogo name={brand.name} url={brand.logoUrl} />
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-baseline gap-2">
          <p className="truncate font-medium">{brand.name}</p>
          {status && (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {status}
            </span>
          )}
        </div>
        <p className="truncate text-sm text-muted-foreground">{brand.domain}</p>
        <p className="text-xs text-muted-foreground">
          {brand.readyCount} ready · {brand.approvedCount} approved ·{" "}
          {brand.lastActivityLabel}
        </p>
      </div>
    </Link>
  );
}

/** The logo from research, or the brand's first letter until there is one. */
function BrandLogo({ name, url }: { name: string; url: string | null }) {
  if (url) {
    return (
      // Remote logos from any store domain; next/image would need every host
      // listed in remotePatterns.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        className="size-12 shrink-0 rounded-lg border bg-white object-contain p-1"
      />
    );
  }
  return (
    <div
      aria-hidden
      className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-lg font-semibold text-muted-foreground uppercase"
    >
      {name.replace(/[^\p{L}\p{N}]/gu, "").charAt(0) || "?"}
    </div>
  );
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function relativeTime(iso: string, now: number): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "just now";
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), "hour");
  return rtf.format(Math.round(seconds / 86400), "day");
}
