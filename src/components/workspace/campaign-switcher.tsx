"use client";

import { ArchiveIcon, ArchiveRestoreIcon, CheckIcon, ChevronDownIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { loadCampaignList, setCampaignArchived } from "@/app/brands/[brandId]/ad-actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isCampaignDone, type CampaignSummary } from "@/lib/jobs/library-types";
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

  const [error, setError] = useState<string | null>(null);
  // R7 D8: active campaigns first; archived ones in their own group.
  const active = (list ?? []).filter((c) => !c.archived);
  const archived = (list ?? []).filter((c) => c.archived);
  const open = list?.find((c) => c.id === openId) ?? active[0] ?? list?.[0] ?? null;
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

  // The open campaign stays open: archiving only files it away.
  const archive = async (next: boolean) => {
    if (!open) return;
    setError(null);
    // With no campaign in the URL the open one is "the newest active", which
    // archiving would change: pin it first so the panel doesn't jump.
    if (!openId) onSwitch(open.id);
    setList((l) => l?.map((c) => (c.id === open.id ? { ...c, archived: next } : c)) ?? l);
    const res = await setCampaignArchived(open.id, next).catch(() => ({ ok: false as const, error: "We couldn't reach the server." }));
    if (!res.ok) setError(res.error);
    void reload();
  };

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
          {active.map((c) => (
            <CampaignItem key={c.id} c={c} open={c.id === open.id} onSelect={() => c.id !== open.id && onSwitch(c.id)} />
          ))}
          {archived.length > 0 && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <ArchiveIcon aria-hidden /> Archived ({archived.length})
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-72">
                {archived.map((c) => (
                  <CampaignItem key={c.id} c={c} open={c.id === open.id} onSelect={() => c.id !== open.id && onSwitch(c.id)} />
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{open.name}</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => void archive(!open.archived)}>
            {open.archived ? (
              <>
                <ArchiveRestoreIcon aria-hidden /> Unarchive
              </>
            ) : (
              <>
                <ArchiveIcon aria-hidden /> Archive
              </>
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {open.archived && <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Archived</span>}
      <span className="hidden truncate text-sm text-muted-foreground sm:inline">{counts(open)}</span>
      {error && (
        <span role="alert" className="truncate text-xs text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}

function CampaignItem({ c, open, onSelect }: { c: CampaignSummary; open: boolean; onSelect: () => void }) {
  return (
    <DropdownMenuItem onSelect={onSelect} className="items-start">
      <CheckIcon className={open ? "mt-0.5" : "invisible mt-0.5"} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{c.name}</span>
        <span className="block text-xs text-muted-foreground">{counts(c)}</span>
      </span>
    </DropdownMenuItem>
  );
}

/** "Done · 4 approved", "3 to review · 2 approved · 1 rendering", or "No ads yet" (R8 D6). */
function counts(c: CampaignSummary): string {
  if (isCampaignDone(c)) return `Done · ${c.approved} approved`;
  if (!c.ads) return c.waiting ? `${c.waiting} brief${c.waiting === 1 ? "" : "s"} waiting` : "No ads yet";
  return [`${c.toReview} to review`, c.approved && `${c.approved} approved`, c.running && `${c.running} rendering`]
    .filter(Boolean)
    .join(" · ");
}
