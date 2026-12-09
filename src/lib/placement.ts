// Ad placement (spec §6.3, #231): where the 9:16 ad will run, which sets the
// band its text must stay inside. Kept apart from config.ts (server-only)
// because the drawer's overlay and the composer's toggle need it too, and
// apart from ocr.ts so the band check has unit tests without the AI SDK.
//
// - website: a vertical website / display ad (product, collection and landing
//   pages, #227). Nothing covers the image, so text only keeps a clean 6%
//   margin on every side.
// - instagram: Meta Stories and Reels. The profile bar covers the top 14%,
//   the reply bar and buttons the bottom 35%, and below 60% of the height
//   the like/comment/share rail covers the right of the frame [D1.1, S2].
export type AdPlacement = "website" | "instagram";

export const PLACEMENTS: readonly AdPlacement[] = ["website", "instagram"];
export const DEFAULT_PLACEMENT: AdPlacement = "website";

export type SafeBand = {
  top: number;
  bottom: number;
  side: number;
  tolerance: number;
  /** Instagram's button rail: below `y`, text stays left of `x`. Null when nothing covers the frame. */
  rail: { x: number; y: number } | null;
};

export const SAFE_BANDS = {
  website: { top: 0.06, bottom: 0.06, side: 0.06, tolerance: 0.01, rail: null },
  instagram: { top: 0.14, bottom: 0.35, side: 0.06, tolerance: 0.01, rail: { x: 0.79, y: 0.6 } },
} satisfies Record<AdPlacement, SafeBand>;

/** A stored value read back as a placement; anything else (old rows, null) is website. */
export function toPlacement(value: unknown): AdPlacement {
  return value === "instagram" ? "instagram" : "website";
}

/** One text block as the OCR model boxes it, in percent of the image. */
export type BandBox = { text: string; role: string; xLeftPct: number; xRightPct: number; yTopPct: number; yBottomPct: number };
export type BandEdge = "top" | "bottom" | "side" | "rail";

/**
 * A box the OCR model can't have meant: an edge outside 0-100% (with a little
 * slack for rounding) or edges in the wrong order. Seen in the #245 re-test:
 * Sonnet gave a button `xRightPct: 770`. The band check skips such boxes
 * instead of calling them a miss, which would redraw a good image.
 */
export function impossibleBox(t: BandBox): boolean {
  const ok = (v: number) => Number.isFinite(v) && v >= -1 && v <= 101;
  return ![t.xLeftPct, t.xRightPct, t.yTopPct, t.yBottomPct].every(ok) || t.xLeftPct > t.xRightPct || t.yTopPct > t.yBottomPct;
}

/**
 * Which edges of the placement's band each text block crosses, with a
 * concrete sentence per miss for the retry prompt (spec §4.4).
 */
export function checkBand(texts: BandBox[], placement: AdPlacement): { out: BandEdge[]; problems: string[] } {
  const band: SafeBand = SAFE_BANDS[placement];
  const tol = band.tolerance * 100;
  const top = band.top * 100 - tol;
  const bottom = (1 - band.bottom) * 100 + tol;
  const left = band.side * 100 - tol;
  const right = (1 - band.side) * 100 + tol;
  const ig = placement === "instagram";
  const out = new Set<BandEdge>();
  const problems: string[] = [];
  const name = (t: BandBox) =>
    t.role === "button" ? "the button" : t.role === "headline" ? "the headline" : t.role === "price" ? "the price line" : `the text "${t.text}"`;
  const p = (x: number) => Math.round(x * 100);
  for (const t of texts) {
    if (impossibleBox(t)) continue;
    if (t.yTopPct < top) {
      out.add("top");
      problems.push(`${name(t)} started at ${Math.round(t.yTopPct)}% of the height; it must start below ${p(band.top)}%`);
    }
    if (t.yBottomPct > bottom) {
      out.add("bottom");
      problems.push(
        ig
          ? `${name(t)} ended at ${Math.round(t.yBottomPct)}% of the height, inside the bottom area the app's buttons cover; it must end above ${p(1 - band.bottom)}%, so move it up`
          : `${name(t)} ended at ${Math.round(t.yBottomPct)}% of the height; keep the bottom ${p(band.bottom)}% clear, so move it up`,
      );
    }
    if (t.xLeftPct < left || t.xRightPct > right) {
      out.add("side");
      problems.push(`${name(t)} came within ${Math.round(Math.min(t.xLeftPct, 100 - t.xRightPct))}% of a side edge; keep ${p(band.side)}% clear`);
    }
    // The Reels side buttons (instagram only): low and far right is covered too.
    if (band.rail && t.yBottomPct > band.rail.y * 100 + tol && t.xRightPct > band.rail.x * 100 + tol) {
      out.add("rail");
      problems.push(
        `${name(t)} reached ${Math.round(t.xRightPct)}% of the width below ${p(band.rail.y)}% of the height, under the app's side buttons; keep it left of ${p(band.rail.x)}%`,
      );
    }
  }
  return { out: [...out], problems };
}

/** The ad's warning for a band miss, in the marketer's words: Instagram's chrome only for Instagram ads. */
export function bandWarning(out: BandEdge[], placement: AdPlacement): string {
  if (placement === "instagram") {
    if (out.includes("top")) return "The headline may sit under Instagram's top bar.";
    if (out.includes("bottom")) return "Some text may sit under Instagram's bottom buttons.";
    if (out.includes("rail")) return "Some text may sit under Instagram's side buttons.";
  }
  return "Some text may sit too close to the edge.";
}
