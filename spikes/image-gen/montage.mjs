// Review montages: one row per model, tiles labelled with edge density and clean flag.
// Usage: node montage.mjs <arm> <zone> [outfile]   e.g. node montage.mjs B upper
import path from 'node:path';
import sharp from 'sharp';
import fs from 'node:fs';
import { OUT, readResults, MODELS, ZONES } from './lib.mjs';
const judge = fs.existsSync(path.join(OUT, 'zone-judge.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'zone-judge.json'), 'utf8')) : {};

const [arm = 'B', zone = 'upper', outfile] = process.argv.slice(2);
const TW = 180, TH = 320;
const rows = readResults().filter((r) => !r.error && r.arm === arm && (arm === 'A' || r.zoneStats));
const shorts = Object.values(MODELS).map((m) => m.short);
const grid = shorts.map((m) => rows.filter((r) => r.short === m && (arm === 'C' || arm === 'A' || r.zone === zone)));
const cols = Math.max(...grid.map((g) => g.length));
const tiles = [];
for (const [y, list] of grid.entries()) {
  for (const [x, r] of list.entries()) {
    const s = r.zoneStats?.[zone];
    const z = ZONES[zone];
    const box = arm === 'A' ? '' : `<rect x="${(z.x / 1080) * TW}" y="${(z.y / 1920) * TH}" width="${(z.w / 1080) * TW}" height="${(z.h / 1920) * TH}" fill="none" stroke="${s?.clean ? '#22c55e' : '#ef4444'}" stroke-width="2"/>`;
    const label = `<rect x="0" y="${TH - 22}" width="${TW}" height="22" fill="rgba(0,0,0,.7)"/><text x="4" y="${TH - 6}" font-family="Helvetica" font-size="11" fill="#fff">${r.short} ${r.handle.slice(0, 6)} r${r.run} e=${s?.edgeDensity ?? ''} ${judge[r.file + '#' + zone]?.zone ?? ''}</text>`;
    const svg = Buffer.from(`<svg width="${TW}" height="${TH}" xmlns="http://www.w3.org/2000/svg">${arm === 'A' ? '' : box}${label}</svg>`);
    const img = await sharp(path.join(OUT, r.file)).resize(TW, TH).composite([{ input: svg }]).png().toBuffer();
    tiles.push({ input: img, left: x * TW, top: y * TH });
  }
}
const file = outfile || path.join(OUT, `review-${arm}-${zone}.jpg`);
await sharp({ create: { width: cols * TW, height: shorts.length * TH, channels: 3, background: '#fff' } }).composite(tiles).jpeg({ quality: 80 }).toFile(file);
console.log(file);
