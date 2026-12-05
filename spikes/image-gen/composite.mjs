// Code compositing for arms B and C: headline + CTA drawn over the generated image.
// satori (layout + text, HTML/CSS subset) -> SVG -> resvg -> PNG, then sharp composites it.
// This is the same stack as next/og's ImageResponse, so it runs in a Vercel function.
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { HERE, W, H, BRAND } from './lib.mjs';
import { zoneStats, contrast, hexRgb } from './measure.mjs';

const font = (pkg, file) => fs.readFileSync(path.join(HERE, 'node_modules/@fontsource', pkg, 'files', file));
const FONTS = [
  { name: 'Exo 2', data: font('exo-2', 'exo-2-latin-800-normal.woff'), weight: 800, style: 'normal' },
  { name: 'Roboto', data: font('roboto', 'roboto-latin-700-normal.woff'), weight: 700, style: 'normal' },
];

const DARK = BRAND.colors.text; // #191919
const LIGHT = '#FFFFFF';
const MINT = BRAND.colors.accentMint; // #8FE8B3

// Balanced wrap: try every way to split the words into 1-3 lines, prefer breaks after
// punctuation, then the shortest longest line. Lines are rendered explicitly so satori
// never re-wraps them.
function splits(words, k) {
  if (k === 1) return [[words.join(' ')]];
  const out = [];
  for (let i = 1; i <= words.length - k + 1; i++)
    for (const rest of splits(words.slice(i), k - 1)) out.push([words.slice(0, i).join(' '), ...rest]);
  return out;
}
function bestWrap(text, k) {
  const words = text.split(' ');
  if (words.length < k) return null;
  let best = null;
  for (const lines of splits(words, k)) {
    const longest = Math.max(...lines.map((l) => l.length));
    const punct = lines.slice(0, -1).filter((l) => /[.,!?:;]$/.test(l)).length;
    const score = longest - punct * 4;
    if (!best || score < best.score) best = { lines, longest, score };
  }
  return best;
}
// Pick the biggest headline size whose balanced wrap fits the zone with the CTA below.
function fitHeadline(text, zone, ctaBlock) {
  const pad = 32;
  const maxW = zone.w - pad * 2;
  for (let size = 128; size >= 56; size -= 4) {
    const charW = size * 0.6; // Exo 2 ExtraBold average advance incl. spaces, measured on the test renders
    for (const k of [1, 2, 3]) {
      const w = bestWrap(text, k);
      if (!w || w.longest * charW > maxW) continue;
      const height = k * size * 1.05 + 36 + ctaBlock + pad * 2;
      if (height <= zone.h) return { size, lines: w.lines };
    }
  }
  return { size: 56, lines: bestWrap(text, Math.min(3, text.split(' ').length)).lines };
}

const el = (type, style, children) => ({ type, props: { style, children } });

/**
 * Composite headline + CTA into `zone` of a normalised 1080x1920 PNG.
 * Contrast handling: text colour is whichever of charcoal/white contrasts more with
 * the zone's mean colour. A soft scrim is added when that contrast is under 4.5:1
 * (WCAG AA) or the zone is busy (edge density > 0.03 or luminance std > 0.15).
 */
export async function compositeAd(png, zone, { headline, cta }, { forceScrim = null } = {}) {
  const t0 = performance.now();
  const stats = await zoneStats(png, zone);
  const cDark = contrast(stats.meanRgb, hexRgb(DARK));
  const cLight = contrast(stats.meanRgb, hexRgb(LIGHT));
  const textColor = cDark >= cLight ? DARK : LIGHT;
  const bestContrast = Math.max(cDark, cLight);
  const busy = stats.edgeDensity > 0.03 || stats.lumStd > 0.15;
  const scrim = forceScrim ?? (bestContrast < 4.5 || busy);
  const scrimRgb = textColor === DARK ? '255,255,255' : '0,0,0';
  const scrimA = textColor === DARK ? 0.72 : 0.5;

  const ctaSize = 44;
  const ctaBlock = ctaSize * 1.2 + 52;
  const fit = fitHeadline(headline, zone, ctaBlock);
  const feather = 90;

  const tree = el('div', { width: W, height: H, display: 'flex', position: 'relative' }, [
    scrim
      ? el('div', {
          position: 'absolute', left: 0, width: W,
          top: zone.y - feather, height: zone.h + feather * 2,
          backgroundImage: `linear-gradient(to bottom, rgba(${scrimRgb},0) 0%, rgba(${scrimRgb},${scrimA}) ${Math.round((feather / (zone.h + 2 * feather)) * 100)}%, rgba(${scrimRgb},${scrimA}) ${Math.round(((feather + zone.h) / (zone.h + 2 * feather)) * 100)}%, rgba(${scrimRgb},0) 100%)`,
        }, [])
      : null,
    el('div', {
      position: 'absolute', left: zone.x, top: zone.y, width: zone.w, height: zone.h,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 32,
    }, [
      el('div', {
        fontFamily: 'Exo 2', fontWeight: 800, fontSize: fit.size, lineHeight: 1.05, color: textColor,
        letterSpacing: -1, display: 'flex', flexDirection: 'column', alignItems: 'center',
        textShadow: textColor === LIGHT ? '0 2px 12px rgba(0,0,0,0.35)' : 'none',
      }, fit.lines.map((l) => el('div', { display: 'flex', whiteSpace: 'nowrap' }, l))),
      el('div', {
        marginTop: 36, display: 'flex', backgroundColor: MINT, color: DARK, borderRadius: 999,
        paddingTop: 26, paddingBottom: 26, paddingLeft: 56, paddingRight: 56,
        fontFamily: 'Roboto', fontWeight: 700, fontSize: ctaSize, lineHeight: 1.2,
        boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
      }, cta),
    ]),
  ].filter(Boolean));

  const svg = await satori(tree, { width: W, height: H, fonts: FONTS });
  const overlay = new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng();
  const out = await sharp(png).composite([{ input: overlay }]).png().toBuffer();
  const ms = Math.round(performance.now() - t0);
  return { png: out, ms, treatment: { textColor, bestContrast: +bestContrast.toFixed(2), scrim, busy, headlineSize: fit.size, headlineLines: fit.lines.length }, zoneStats: stats };
}
