"use client";

import { Heart, MessageCircle, MoreHorizontal, Music2, Send, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const pct = (n: number) => `${n * 100}%`;

type Example = {
  key: string;
  title: string;
  verdict: "ok" | "bad";
  caption: string;
  /** Vertical centre of the headline and the in-image CTA, as a fraction of the height. */
  headlineY: number;
  ctaY: number;
  /** The headline runs into the side margins. */
  wide?: boolean;
};

const EXAMPLES: Example[] = [
  {
    key: "inside",
    title: "Inside the safe area",
    verdict: "ok",
    caption: "Headline sits below the profile bar, the CTA sits above the caption. Nothing important is covered.",
    headlineY: 0.24,
    ctaY: 0.58,
  },
  {
    key: "covered",
    title: "Covered by the app",
    verdict: "bad",
    caption: "The headline hides behind the brand name and progress bar, and the CTA sits under the caption and Shop now button.",
    headlineY: 0.07,
    ctaY: 0.8,
    wide: true,
  },
];

/**
 * Two example ads in a 9:16 frame with Instagram Reels-style controls drawn
 * over them, and the safe area from `SAFE_BAND` (passed in by the page; spec §6.3) on top.
 */
export type Band = { top: number; bottom: number; side: number; rail: { x: number; y: number } };

export function SafeAreaDemo({ band }: { band: Band }) {
  const [showUi, setShowUi] = useState(true);
  const [showBand, setShowBand] = useState(true);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="What to show on the examples">
        <Toggle on={showUi} onClick={() => setShowUi((s) => !s)}>
          Instagram&apos;s buttons
        </Toggle>
        <Toggle on={showBand} onClick={() => setShowBand((s) => !s)}>
          Safe area outline
        </Toggle>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        {EXAMPLES.map((ex) => (
          <figure key={ex.key} className="space-y-2">
            <Phone example={ex} band={band} showUi={showUi} showBand={showBand} />
            <figcaption className="space-y-1 text-sm">
              <p className={cn("font-medium", ex.verdict === "ok" ? "text-emerald-700 dark:text-emerald-400" : "text-destructive")}>
                {ex.verdict === "ok" ? "✓ " : "✕ "}
                {ex.title}
              </p>
              <p className="text-muted-foreground">{ex.caption}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-sm transition-colors",
        on ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

function Phone({ example, band, showUi, showBand }: { example: Example; band: Band; showUi: boolean; showBand: boolean }) {
  return (
    <div
      className="relative mx-auto aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-[1.75rem] border-4 border-neutral-900 bg-gradient-to-b from-amber-100 via-rose-100 to-rose-200 text-neutral-900 shadow-lg select-none"
      // The mock is a picture: its words describe a made-up ad.
      role="img"
      aria-label={`${example.title}: ${example.caption}`}
    >
      {/* The ad itself */}
      <p
        className={cn(
          "absolute -translate-y-1/2 text-center text-[1.35rem] leading-tight font-extrabold tracking-tight",
          example.wide ? "inset-x-0" : "inset-x-[10%]",
        )}
        style={{ top: pct(example.headlineY) }}
      >
        Hands full?
        <br />
        Loop it, don&apos;t drop it.
      </p>
      <div className="absolute top-[45%] left-1/2 h-[26%] w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-[1.2rem] border-4 border-neutral-800 bg-gradient-to-br from-amber-700 via-amber-900 to-neutral-900 shadow-xl" />
      <span
        className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400 px-4 py-1.5 text-sm font-bold whitespace-nowrap"
        style={{ top: pct(example.ctaY) }}
      >
        Get in the Loop
      </span>

      {showBand && <BandOverlay band={band} />}
      {showUi && <ReelsChrome />}
    </div>
  );
}

/** Shades what the app covers and outlines what stays visible. */
function BandOverlay({ band }: { band: Band }) {
  const { top, bottom, side, rail } = band;
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div className="absolute inset-x-0 top-0 bg-red-500/20" style={{ height: pct(top) }} />
      <div className="absolute inset-x-0 bottom-0 bg-red-500/20" style={{ height: pct(bottom) }} />
      <div className="absolute left-0 bg-red-500/20" style={{ top: pct(top), bottom: pct(bottom), width: pct(side) }} />
      <div className="absolute right-0 bg-red-500/20" style={{ top: pct(top), bottom: pct(bottom), width: pct(side) }} />
      {/* The Reels side buttons: the band steps in around them (spec §6.3). */}
      <div className="absolute bg-red-500/20" style={{ top: pct(rail.y), bottom: pct(bottom), left: pct(rail.x), right: pct(side) }} />
      <div
        className="absolute border-2 border-b-0 border-dashed border-emerald-600"
        style={{ top: pct(top), height: pct(rail.y - top), left: pct(side), right: pct(side) }}
      />
      <div
        className="absolute border-2 border-t-0 border-dashed border-emerald-600"
        style={{ top: pct(rail.y), bottom: pct(bottom), left: pct(side), right: pct(1 - rail.x) }}
      />
      <span className="absolute right-[7%] rounded bg-emerald-600 px-1 text-[10px] font-medium text-white" style={{ top: `calc(${pct(top)} + 4px)` }}>
        safe area
      </span>
    </div>
  );
}

/** An approximation of Instagram's Reels ad controls, for illustration. */
function ReelsChrome() {
  return (
    <div className="pointer-events-none absolute inset-0 text-white" aria-hidden>
      {/* Top: progress bar, brand, Sponsored */}
      <div className="absolute inset-x-0 top-0 h-[14%] bg-gradient-to-b from-black/60 to-transparent" />
      <div className="absolute inset-x-3 top-2 h-0.5 rounded bg-white/40">
        <div className="h-full w-1/3 rounded bg-white" />
      </div>
      <div className="absolute inset-x-3 top-5 flex items-center gap-2 text-xs">
        <span className="size-6 rounded-full border-2 border-white bg-amber-700" />
        <span className="leading-tight">
          <span className="block font-semibold">loopycases</span>
          <span className="block text-[10px] opacity-80">Sponsored</span>
        </span>
        <MoreHorizontal className="ml-auto size-4" />
        <X className="size-4" />
      </div>

      {/* Bottom: caption, Shop now, reply bar */}
      <div className="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-black/75 via-black/50 to-transparent" />
      <div className="absolute right-[18%] bottom-[19%] left-3 space-y-1 text-[11px] leading-snug">
        <p className="flex items-center gap-1.5 font-semibold">
          <span className="size-5 rounded-full border border-white bg-amber-700" /> loopycases
        </p>
        <p className="opacity-90">The case with a strap, so your phone stays in your hand… more</p>
        <p className="flex items-center gap-1 opacity-80">
          <Music2 className="size-3" /> Original audio
        </p>
      </div>
      <div className="absolute inset-x-3 bottom-[9%] rounded-md bg-white/95 py-1.5 text-center text-xs font-semibold text-neutral-900">Shop now</div>
      <div className="absolute inset-x-3 bottom-[2.5%] rounded-full border border-white/60 px-3 py-1 text-[10px] opacity-80">Send message</div>

      {/* Right rail */}
      <div className="absolute right-2 bottom-[22%] flex flex-col items-center gap-3 text-[10px]">
        <span className="flex flex-col items-center">
          <Heart className="size-5" />
          2.1k
        </span>
        <span className="flex flex-col items-center">
          <MessageCircle className="size-5" />
          48
        </span>
        <Send className="size-5" />
      </div>
    </div>
  );
}
