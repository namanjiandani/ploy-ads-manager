// Contact-sheet helper: node grid.mjs <out.jpg> <cols> <tileWidth> <files...>
import sharp from 'sharp';

const [out, cols, w, ...files] = process.argv.slice(2);
const C = Number(cols);
const tw = Number(w);
const tiles = await Promise.all(files.map((f) => sharp(f).resize(tw).flatten({ background: '#888' }).toBuffer({ resolveWithObject: true })));
const th = Math.max(...tiles.map((t) => t.info.height));
const rows = Math.ceil(files.length / C);
await sharp({ create: { width: C * tw, height: rows * th, channels: 3, background: '#888' } })
  .composite(tiles.map((t, i) => ({ input: t.data, left: (i % C) * tw, top: Math.floor(i / C) * th })))
  .jpeg({ quality: 80 })
  .toFile(out);
console.log(out);
