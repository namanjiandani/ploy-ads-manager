"use client";

// "Change the picture" (spec §1.7, §2.2): the ad's agent and its saved chat.
import type { UIMessage } from "ai";
import { useEffect, useEffectEvent, useState } from "react";
import { loadAdSession } from "@/app/brands/[brandId]/session-actions";
import { Skeleton } from "@/components/ui/skeleton";
import type { BrandAd } from "@/lib/brand-live/types";
import type { Angle } from "@/lib/briefs/rules";
import type { AdVersionItem } from "@/lib/jobs/detail-types";
import { cn } from "@/lib/utils";
import { SessionPanel, useSession } from "../session/session-panel";
import { LoadingLine } from "../loading-line";
import { useBrandLive } from "../use-brand-live";
import { isRunning } from "./ad-card";
import { LINES } from "./drift-label";

type Props = {
  ad: BrandAd;
  /** Undefined while loading. */
  versions: AdVersionItem[] | undefined;
  onViewVersion: (versionId: string) => void;
  /** Bumped by Edit again: the input takes the cursor once it unlocks. */
  focusKey: number;
};

const SIZE = "h-[420px] shrink-0 lg:h-auto lg:min-h-[320px] lg:flex-1";
const PROMPTS = ["Warmer light", "Cooler light", "Softer background"];
const ANGLE_PROMPTS: Partial<Record<Angle, string>> = {
  lifestyle: "Show it in use",
  gift: "Make it feel like a gift",
  offer: "Make the product larger",
  feature: "Zoom in on the key detail",
  "problem-solution": "Make the problem clearer",
};

export function AdAgent(props: Props) {
  const adId = props.ad.id;
  const [initial, setInitial] = useState<UIMessage[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadAdSession(adId)
      .then((s) => !cancelled && setInitial(s.messages))
      .catch(() => !cancelled && setInitial([]));
    return () => {
      cancelled = true;
    };
  }, [adId]);
  // As big as the panel it becomes. A closed ad's is one line, last on the page: nothing to hold.
  if (!initial) return props.ad.rejected_at || props.ad.approved_version_id ? null : <Skeleton className={cn(SIZE, "rounded-xl border bg-card")} />;
  return <Panel {...props} initial={initial} />;
}

function Panel({ ad, versions = [], onViewVersion, focusKey, initial }: Props & { initial: UIMessage[] }) {
  // The route finds or creates the ad's chat from `adId` (spec §4.1).
  const session = useSession(`ad-${ad.id}`, { adId: ad.id }, initial);
  const { startAd } = useBrandLive();
  const running = isRunning(ad);
  // The agent has called for a new picture and the call hasn't answered: the ad is busy already.
  const redrawing =
    session.busy && !!session.messages.at(-1)?.parts.some((p) => (p.type === "tool-regenerateAd" || p.type === "tool-editAd") && "state" in p && p.state === "input-available");
  const begin = useEffectEvent((until: Promise<void>) => void startAd(ad.id, "Planning a new picture", () => until));
  useEffect(() => {
    if (!redrawing) return;
    let answered = () => {};
    begin(new Promise<void>((resolve) => (answered = resolve)));
    return () => answered();
  }, [redrawing]);
  const closed = !!(ad.rejected_at || ad.approved_version_id);
  const angle = ad.angle ? ANGLE_PROMPTS[ad.angle] : undefined;
  return (
    <SessionPanel
      session={session}
      title="Change the picture"
      placeholder="Tell us what to change"
      empty="Say it in your own words, or pick one below."
      locked={closed ? "" : undefined}
      collapsed={closed}
      paused={running ? "Wait for the picture to finish" : undefined}
      suggestions={[...PROMPTS, ...(angle ? [angle] : [])]}
      versionFor={(jobId) => {
        const v = versions.find((x) => x.job_id === jobId);
        return v ? { no: v.version_no, onView: () => onViewVersion(v.id) } : null;
      }}
      status={
        // The agent's own line says it while its call is out.
        running && !redrawing && (
          <LoadingLine
            lines={
              ad.starting
                ? [ad.starting]
                : ad.status === "checking_text"
                  ? LINES.checking
                  : [`Drawing v${Math.max(0, ...versions.map((v) => v.version_no)) + 1}`, ...LINES.updating.slice(1)]
            }
          />
        )
      }
      focusKey={focusKey}
      className={SIZE}
    />
  );
}
