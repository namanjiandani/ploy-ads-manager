"use client";

import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { loadCampaignList } from "@/app/brands/[brandId]/ad-actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CampaignSummary } from "@/lib/jobs/library-types";
import { createClient } from "@/lib/supabase/client";

/**
 * The campaign switcher at the top of the work panel (spec §1.1): the open
 * campaign's name and counts, and a menu of the brand's other campaigns.
 * The list is read again whenever `refreshKey` changes, each time the menu
 * opens, when the open campaign's channel (re)subscribes, and (debounced) on
 * any `ads` change in the open campaign, so the counts follow the cards as
 * they render or get approved.
 */
export function CampaignSwitcher({
  brandId,
  openId,
  refreshKey,
  disabled,
  onSwitch,
}: {
  brandId: string;
  /** The campaign in the URL; null means the newest. */
  openId: string | null;
  refreshKey: string;
  /** A pause is open for a campaign: switching waits until it closes. */
  disabled: boolean;
  onSwitch: (campaignId: string) => void;
}) {
  const [list, setList] = useState<CampaignSummary[] | null>(null);
  const reload = useCallback(() => loadCampaignList(brandId).then(setList), [brandId]);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);

  const open = list?.find((c) => c.id === openId) ?? list?.[0] ?? null;
  const openCampaignId = open?.id ?? null;

  useEffect(() => {
    if (!openCampaignId) return;
    const supabase = createClient();
    let t: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel(`campaign-counts:${openCampaignId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "ads", filter: `campaign_id=eq.${openCampaignId}` }, () => {
        clearTimeout(t);
        t = setTimeout(() => void reload(), 500);
      })
      // Also on (re)subscribe: events from while another campaign was open,
      // or while disconnected, were missed.
      .subscribe((status) => status === "SUBSCRIBED" && void reload());
    return () => {
      clearTimeout(t);
      void supabase.removeChannel(channel);
    };
  }, [openCampaignId, reload]);

  if (!open) return null;

  return (
    <div className="flex items-center gap-2 border-b px-4 py-2 sm:px-8">
      <span className="text-sm text-muted-foreground">Campaign</span>
      <DropdownMenu onOpenChange={(o) => o && void reload()}>
        <DropdownMenuTrigger
          disabled={disabled}
          className="flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium hover:bg-muted disabled:opacity-60 disabled:hover:bg-transparent"
          aria-label={`Campaign: ${open.name}. Switch campaign`}
        >
          <span className="truncate">{open.name}</span>
          <ChevronDownIcon className="size-4 shrink-0 opacity-60" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-72">
          {(list ?? []).map((c) => (
            <DropdownMenuItem key={c.id} onSelect={() => c.id !== open.id && onSwitch(c.id)} className="items-start">
              <CheckIcon className={c.id === open.id ? "mt-0.5" : "invisible mt-0.5"} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{c.name}</span>
                <span className="block text-xs text-muted-foreground">{counts(c)}</span>
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <span className="hidden truncate text-sm text-muted-foreground sm:inline">{counts(open)}</span>
    </div>
  );
}

/** "9 ads · 2 approved · 3 rendering", or "No ads yet". */
function counts(c: CampaignSummary): string {
  if (!c.ads) return "No ads yet";
  return [`${c.ads} ad${c.ads === 1 ? "" : "s"}`, c.approved && `${c.approved} approved`, c.running && `${c.running} rendering`]
    .filter(Boolean)
    .join(" · ");
}
