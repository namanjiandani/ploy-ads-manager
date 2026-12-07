import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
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
  /** R7 D1: approved → New campaign; draft → Finish setup. Null before research saves a kit. */
  kitStatus: Database["public"]["Enums"]["kit_status"] | null;
  /** The 3 latest active campaigns, newest first. */
  campaigns: { id: string; name: string }[];
};

const STATUS_LABEL: Record<BrandCardData["researchStatus"], string | null> = {
  researching: "Researching",
  needs_confirmation: "Needs your check",
  research_failed: "Research failed",
  ready: null,
};

export function BrandCard({ brand }: { brand: BrandCardData }) {
  const status = STATUS_LABEL[brand.researchStatus];
  const href = `/brands/${brand.id}`;
  const draft = brand.kitStatus === "draft" && brand.researchStatus === "needs_confirmation";
  const approved = brand.kitStatus === "approved";
  return (
    // The whole card opens the workspace (a stretched link); the buttons and
    // campaign links sit above it, so no link is nested in another.
    <div className="group relative space-y-3 rounded-xl border bg-card p-4 shadow-card transition-colors has-[>a:hover]:border-foreground/20">
      <Link
        href={href}
        className="absolute inset-0 rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        aria-label={`Open ${brand.name}`}
      />
      <div className="flex items-center gap-4">
        <BrandLogo name={brand.name} url={brand.logoUrl} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-baseline gap-2">
            <p className="truncate font-medium">{brand.name}</p>
            {status && !draft && (
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{status}</span>
            )}
          </div>
          <p className="truncate text-sm text-muted-foreground">{brand.domain}</p>
          <p className="text-xs text-muted-foreground">
            {draft ? "Brand kit not approved yet" : `${brand.readyCount} ready · ${brand.approvedCount} approved · ${brand.lastActivityLabel}`}
          </p>
        </div>
        {approved && (
          <Button size="sm" variant="outline" className="relative shrink-0" asChild>
            <Link href={`${href}?new=1`}>
              <PlusIcon aria-hidden /> New campaign
            </Link>
          </Button>
        )}
        {draft && (
          <Button size="sm" className="relative shrink-0" asChild>
            <Link href={href}>Finish setup</Link>
          </Button>
        )}
      </div>
      {approved && brand.campaigns.length > 0 && (
        <ul className="relative flex flex-wrap gap-x-3 gap-y-1 pl-16 text-sm">
          {brand.campaigns.map((c) => (
            <li key={c.id} className="min-w-0">
              <Link href={`${href}?campaign=${c.id}`} className="block max-w-56 truncate text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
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
