// Numeric checks on normalised 1080x1920 images. sharp only, so it also runs on Vercel.
import sharp from 'sharp';
import { W, H } from './lib.mjs';

// Predeclared before the full run: a zone counts as "clean" when its edge density
// is below this. Edge = Sobel magnitude on blurred luminance (0..1 scale) above EDGE_T.
export const EDGE_T = 0.25;
export const CLEAN_MAX_EDGE_DENSITY = 0.03;

const SCALE = 4; // analyse at 270x480 to ignore grain and JPEG noise

export async function zoneStats(png, zone) {
  const z = { left: Math.round(zone.x / SCALE), top: Math.round(zone.y / SCALE), width: Math.round(zone.w / SCALE), height: Math.round(zone.h / SCALE) };
  const small = sharp(png).resize(W / SCALE, H / SCALE).extract(z);
  const { data: rgb } = await small.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { data: g } = await small.clone().blur(0.8).greyscale().raw().toBuffer({ resolveWithObject: true });
  const n = z.width * z.height;
  let r = 0, gg = 0, b = 0, sum = 0, sum2 = 0;
  for (let i = 0; i < n; i++) {
    r += rgb[i * 3]; gg += rgb[i * 3 + 1]; b += rgb[i * 3 + 2];
    const l = g[i] / 255;
    sum += l; sum2 += l * l;
  }
  const mean = sum / n;
  const lumStd = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
  let edges = 0, count = 0;
  const L = (x, y) => g[y * z.width + x] / 255;
  for (let y = 1; y < z.height - 1; y++) {
    for (let x = 1; x < z.width - 1; x++) {
      const gx = -L(x - 1, y - 1) - 2 * L(x - 1, y) - L(x - 1, y + 1) + L(x + 1, y - 1) + 2 * L(x + 1, y) + L(x + 1, y + 1);
      const gy = -L(x - 1, y - 1) - 2 * L(x, y - 1) - L(x + 1, y - 1) + L(x - 1, y + 1) + 2 * L(x, y + 1) + L(x + 1, y + 1);
      if (Math.hypot(gx, gy) > EDGE_T) edges++;
      count++;
    }
  }
  const edgeDensity = edges / count;
  return {
    meanRgb: [r / n, gg / n, b / n].map(Math.round),
    meanLum: +mean.toFixed(3),
    lumStd: +lumStd.toFixed(3),
    edgeDensity: +edgeDensity.toFixed(4),
    clean: edgeDensity < CLEAN_MAX_EDGE_DENSITY,
  };
}

// Mean absolute difference (0..1) between two images, optionally excluding a horizontal band.
export async function meanAbsDiff(aPng, bPng, excludeBand = null) {
  const prep = (p) => sharp(p).resize(W / SCALE, H / SCALE, { fit: 'fill' }).greyscale().raw().toBuffer();
  const [a, b] = await Promise.all([prep(aPng), prep(bPng)]);
  const w = W / SCALE;
  let s = 0, n = 0;
  for (let i = 0; i < a.length; i++) {
    const y = Math.floor(i / w) * SCALE;
    if (excludeBand && y >= excludeBand[0] && y < excludeBand[1]) continue;
    s += Math.abs(a[i] - b[i]) / 255;
    n++;
  }
  return +(s / n).toFixed(4);
}

// WCAG relative luminance and contrast ratio.
export function relLum([r, g, b]) {
  const f = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a, b) {
  const [x, y] = [relLum(a), relLum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
