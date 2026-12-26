// The text layer (spec §4.4, R11 D4): one layout for the headline, offer,
// price and button on top of a text-free picture. Pure numbers, as shares of the ad's
// width, used by both renderers: HTML in the browser (ad-canvas.tsx) and the
// finished PNG (render.tsx). Line breaks are worked out here, from the font's
// own letter widths, so both break in the same place.

export type TextTone = "dark" | "light";

/** Letter widths of the ad's font at the drawn weight, in em, for the printable ASCII range. */
export type FontWidths = { ascii: number[]; other: number };

export type AdFont = { family: string; weight: number; url: string; widths: FontWidths };

export const AD_SIZE = { width: 1080, height: 1920 };

/** Where the headline sits, as shares of the height. `bottomTypical` is a three-line headline's end. */
export const HEADLINE_ZONE = { top: 0.09, bottomTypical: 0.3 };

const SIDE = 0.07;
const HEADLINE = { max: 0.112, min: 0.08, step: 0.004, lines: 4, lineHeight: 1.04 };
const BUTTON = { font: 0.046, padX: 0.066, padY: 0.032, bottom: 0.93 };
const PRICE = { font: 0.042, gap: 0.03 };
/** Under the headline, which keeps to `headlineLines` to leave it room above the product. */
const OFFER = { font: 0.05, min: 0.036, lines: 2, detail: 0.036, padX: 0.036, padY: 0.016, gap: 0.03, lineHeight: 1.2, headlineLines: 3 };

/** Dark and light text, and the shade behind it (the opposite tone). */
export const TONES: Record<TextTone, { text: string; shade: string }> = {
  dark: { text: "#17171a", shade: "255,255,255" },
  light: { text: "#ffffff", shade: "0,0,0" },
};
export const SHADE = { from: 0.7, end: 0.5 };

export function shadeCss(tone: TextTone): string {
  const c = TONES[tone].shade;
  return `linear-gradient(to bottom, rgba(${c},${SHADE.from}) 0%, rgba(${c},${SHADE.from * 0.72}) 22%, rgba(${c},0) ${SHADE.end * 100}%)`;
}

/** Used until the brand's font is known: an average heavy sans, on the wide side. */
export const FALLBACK_WIDTHS: FontWidths = { ascii: [], other: 0.62 };

export function textWidth(text: string, widths: FontWidths): number {
  let w = 0;
  for (const ch of text) w += widths.ascii[ch.codePointAt(0)! - 32] ?? widths.other;
  return w;
}

/** Fewest lines that fit `max` em, then the most even split of the words over them. */
export function breakLines(text: string, max: number, widths: FontWidths): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const width = (a: number, b: number) => textWidth(words.slice(a, b).join(" "), widths);
  // best[i]: fewest lines for words i.., then the smallest sum of squared slack.
  const best: { lines: number; slack: number; next: number }[] = Array(words.length + 1);
  best[words.length] = { lines: 0, slack: 0, next: -1 };
  for (let i = words.length - 1; i >= 0; i--) {
    best[i] = { lines: Infinity, slack: Infinity, next: i + 1 };
    for (let j = i + 1; j <= words.length; j++) {
      const w = width(i, j);
      if (w > max && j > i + 1) break; // a single word too wide still gets its own line
      const lines = 1 + best[j].lines;
      const slack = (max - w) ** 2 + best[j].slack;
      if (lines < best[i].lines || (lines === best[i].lines && slack < best[i].slack)) best[i] = { lines, slack, next: j };
    }
  }
  const out: string[] = [];
  for (let i = 0; i < words.length; i = best[i].next) out.push(words.slice(i, best[i].next).join(" "));
  return out;
}

export type TextLayout = {
  headline: { lines: string[]; size: number; lineHeight: number; top: number };
  offer: { lines: string[]; size: number; detail: string | null; detailSize: number; lineHeight: number; padX: number; padY: number; top: number } | null;
  price: { text: string; size: number; bottom: number } | null;
  button: { text: string; size: number; padX: number; height: number; bottom: number } | null;
};

/**
 * Everything in shares of the ad's WIDTH, except `top` and `bottom`, which
 * are distances from the top and bottom edge as shares of the height.
 */
export function layoutText(i: { headline: string; cta: string; price: string | null; offer?: { text: string; detail: string | null } | null; widths: FontWidths }): TextLayout {
  const maxLines = i.offer ? OFFER.headlineLines : HEADLINE.lines;
  const room = 1 - 2 * SIDE;
  let size = HEADLINE.max;
  let lines = breakLines(i.headline, room / size, i.widths);
  const fits = () => lines.length <= maxLines && lines.every((l) => textWidth(l, i.widths) * size <= room + 1e-6);
  while (!fits() && size > HEADLINE.min) {
    size = Math.max(HEADLINE.min, size - HEADLINE.step);
    lines = breakLines(i.headline, room / size, i.widths);
  }
  // One very long word: shrink past the minimum rather than run off the ad.
  const widest = Math.max(0, ...lines.map((l) => textWidth(l, i.widths)));
  if (widest * size > room) size = room / widest;

  const cta = i.cta.trim();
  const height = BUTTON.font * 1.2 + BUTTON.padY * 2;
  const bottom = 1 - BUTTON.bottom;
  const ratio = AD_SIZE.width / AD_SIZE.height;
  const inside = room - 2 * OFFER.padX;
  // Shrinks a word or a code that is too wide for the box.
  const fit = (texts: string[], at: number) => Math.min(at, inside / Math.max(...texts.map((l) => textWidth(l, i.widths)), 1e-6));
  let offerSize = OFFER.font;
  let offerLines = i.offer ? breakLines(i.offer.text, inside / offerSize, i.widths) : [];
  while (offerLines.length > OFFER.lines && offerSize > OFFER.min) {
    offerSize = Math.max(OFFER.min, offerSize - 0.002);
    offerLines = breakLines(i.offer!.text, inside / offerSize, i.widths);
  }
  return {
    headline: { lines, size, lineHeight: HEADLINE.lineHeight, top: HEADLINE_ZONE.top },
    offer: i.offer ? {
      lines: offerLines,
      size: fit(offerLines, offerSize),
      detail: i.offer.detail,
      detailSize: fit([i.offer.detail ?? ""], Math.min(OFFER.detail, offerSize)),
      lineHeight: OFFER.lineHeight,
      padX: OFFER.padX,
      padY: OFFER.padY,
      top: HEADLINE_ZONE.top + (lines.length * size * HEADLINE.lineHeight + OFFER.gap) * ratio,
    } : null,
    price: i.price ? { text: i.price, size: PRICE.font, bottom: bottom + (cta ? (height + PRICE.gap) * ratio : 0) } : null,
    button: cta ? { text: cta, size: BUTTON.font, padX: BUTTON.padX, height, bottom } : null,
  };
}

/** Where the headline, or the offer under it, ends: in pixels of the finished ad. */
export function textBottom(i: { headline: string; offer: { text: string; detail: string | null } | null; widths: FontWidths }): number {
  const { headline: h, offer: o } = layoutText({ ...i, cta: "", price: null });
  if (!o) return h.top * AD_SIZE.height + h.lines.length * h.size * h.lineHeight * AD_SIZE.width;
  const lines = o.lines.length * o.size + (o.detail ? o.detailSize : 0);
  return o.top * AD_SIZE.height + (lines * o.lineHeight + 2 * o.padY) * AD_SIZE.width;
}

// ---------------------------------------------------------------- colour

export function luminance(r: number, g: number, b: number): number {
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export const contrastRatio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export function hexToRgb(hex: string | null | undefined): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex?.trim() ?? "");
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** The button: the brand's primary colour, with black or white text, whichever reads better. */
export function buttonColors(primary: string | null | undefined): { background: string; text: string } {
  const rgb = hexToRgb(primary);
  if (!rgb) return { background: "#17171a", text: "#ffffff" };
  const l = luminance(...rgb);
  return { background: primary!.startsWith("#") ? primary! : `#${primary}`, text: contrastRatio(l, 1) >= contrastRatio(l, 0) ? "#ffffff" : "#17171a" };
}
