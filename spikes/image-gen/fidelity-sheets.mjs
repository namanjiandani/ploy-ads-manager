// High-res product fidelity sheets, one per product: reference packshot, then A, B upper and
// 3-ref outputs per model, each labelled with the fidelity judge's verdict.
// Usage: node fidelity-sheets.mjs  -> out/fidelity-<product>.jpg
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { OUT, readResults } from './lib.mjs';

const rows = readResults().filter((r) => !r.error);
const fid = JSON.parse(fs.readFileSync(path.join(OUT, 'fidelity.json'), 'utf8'));
const models = ['gpt-2.6-sunburst', 'gpt-image-2', 'gemini-3-pro', 'nano-banana-2.1', 'flux-3.1', 'seedream-5.5'];
const refs = { leopard: '16-6.3-Pro-Leopard.jpg', 'matcha-green': '17-6.3-Pro-Matcha-Green.jpg', 'sienna-sketches': '17-6.3-Pro-Sienna-Sketches.jpg' };
const TW = 450, TH = 800, LH = 44, HEAD = 70;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const color = { faithful: '#16a34a', minor: '#ca8a04', wrong: '#dc2626' };

async function tile(file, label, verdict) {
  const img = await sharp(file).resize(TW, TH, { fit: 'contain', background: '#fff' }).toBuffer();
  const svg = `<svg width="${TW}" height="${LH}" xmlns="http://www.w3.org/2000/svg"><rect width="${TW}" height="${LH}" fill="${color[verdict] || '#333'}"/><text x="10" y="29" font-family="Helvetica" font-size="20" font-weight="bold" fill="#fff">${esc(label)}</text></svg>`;
  return sharp({ create: { width: TW, height: TH + LH, channels: 3, background: '#fff' } })
    .composite([{ input: img, top: 0, left: 0 }, { input: Buffer.from(svg), top: TH, left: 0 }]).jpeg().toBuffer();
}

const cols = [
  ...[1, 2, 3].map((n) => ({ name: `A r${n}`, match: (r) => r.arm === 'A' && r.run === n })),
  ...[1, 2, 3].map((n) => ({ name: `B upper r${n}`, match: (r) => r.arm === 'B' && r.zone === 'upper' && r.run === n })),
  ...[1, 2].map((n) => ({ name: `3 refs r${n}`, match: (r) => r.arm === 'M' && r.run === n })),
];

for (const product of Object.keys(refs)) {
  const W = (cols.length + 1) * TW, H = HEAD + models.length * (TH + LH);
  const header = `<svg width="${W}" height="${HEAD}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${HEAD}" fill="#111"/><text x="16" y="46" font-family="Helvetica" font-size="32" font-weight="bold" fill="#fff">Product fidelity: ${esc(product)}   (bar = judge verdict: green faithful, amber minor, red wrong)</text></svg>`;
  const tiles = [{ input: Buffer.from(header), top: 0, left: 0 }];
  for (const [y, m] of models.entries()) {
    const top = HEAD + y * (TH + LH);
    tiles.push({ input: await tile(path.join(OUT, 'refs', refs[product]), 'REFERENCE packshot', null), top, left: 0 });
    for (const [x, c] of cols.entries()) {
      const r = rows.find((r) => r.short === m && r.handle === product && c.match(r));
      if (!r) continue;
      const v = fid[r.file]?.verdict || '?';
      tiles.push({ input: await tile(path.join(OUT, r.file), `${m} · ${c.name} · ${v}`, v), top, left: (x + 1) * TW });
    }
  }
  const file = path.join(OUT, `fidelity-${product}.jpg`);
  await sharp({ create: { width: W, height: H, channels: 3, background: '#fff' } }).composite(tiles).jpeg({ quality: 85 }).toFile(file);
  console.log(file, (fs.statSync(file).size / 1e6).toFixed(1) + ' MB');
}
