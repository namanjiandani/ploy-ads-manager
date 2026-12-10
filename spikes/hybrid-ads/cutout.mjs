// Cutout step (#264): three ways to lift the case off its white packshot.
//   flood  - code: flood-fill near-white from the borders (free, instant)
//   isnet  - a dedicated removal model (@imgly/background-removal-node, ISNet,
//            runs locally; the Gateway lists no background-removal model)
//   model  - an image model asked for the product on a transparent background
// Writes out/cutouts/<product>-<method>.png (trimmed RGBA), a comparison
// sheet on dark and colour grounds with edge zooms, and cutouts.json.
//
// node cutout.mjs [--models openai/gpt-image-2,microsoft/mai-image-2.7]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { removeBackground } from '@imgly/background-removal-node';
import { OUT, CACHE, fetchCached, image } from './lib.mjs';
import { PRODUCTS } from './products.mjs';

const DIR = path.join(OUT, 'cutouts');
fs.mkdirSync(DIR, { recursive: true });
fs.mkdirSync(path.join(CACHE, 'cutouts'), { recursive: true });

export async function packshot(key) {
  const p = PRODUCTS[key];
  const buf = await fetchCached(p.packshot.replace('?', '?width=2048&'), `${key}-packshot.jpg`);
  return sharp(buf).removeAlpha().png().toBuffer();
}

/**
 * Flood fill from the border across the packshot's ground. The Loopy grounds
 * are a soft grey gradient, not pure white, so the fill follows small steps
 * between neighbours (<= `step` summed over RGB) over light, unsaturated
 * pixels, and stops at the case's edge, which is a sharper step.
 */
export async function floodCutout(png, step = 7) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const bg = new Uint8Array(w * h);
  const ground = (i) => {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    return r + g + b > 3 * 170 && Math.max(r, g, b) - Math.min(r, g, b) < 18;
  };
  const near = (i, j) => Math.abs(data[i * 3] - data[j * 3]) + Math.abs(data[i * 3 + 1] - data[j * 3 + 1]) + Math.abs(data[i * 3 + 2] - data[j * 3 + 2]) <= step;
  const stack = [];
  for (let x = 0; x < w; x++) for (const i of [x, (h - 1) * w + x]) if (ground(i)) { bg[i] = 1; stack.push(i); }
  for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) if (ground(i)) { bg[i] = 1; stack.push(i); }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= w * h || bg[j] || !ground(j) || !near(i, j)) continue;
      bg[j] = 1;
      stack.push(j);
    }
  }
  // Erode the product mask by 1px (drops the light rim the JPEG leaves), then feather.
  const alpha = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const edge = bg[i] || (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (i >= w && bg[i - w]) || (i < w * (h - 1) && bg[i + w]);
    alpha[i] = edge ? 0 : 255;
  }
  const soft = await sharp(alpha, { raw: { width: w, height: h, channels: 1 } }).blur(0.7).extractChannel(0).raw().toBuffer();
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = data[i * 3];
    rgba[i * 4 + 1] = data[i * 3 + 1];
    rgba[i * 4 + 2] = data[i * 3 + 2];
    rgba[i * 4 + 3] = soft[i];
  }
  return sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

/**
 * Shape prior: the convex hull of the union of the flood and ISNet masks
 * (both on the untrimmed packshot), applied to the packshot. Works for convex
 * products (a phone case, a box, a bottle); not a general answer.
 */
export async function hullCutout(png, masks) {
  const { width: w, height: h } = await sharp(png).metadata();
  const alphas = await Promise.all(masks.map((m) => sharp(m).ensureAlpha().extractChannel(3).raw().toBuffer()));
  const pts = [];
  for (let y = 0; y < h; y++) {
    let minX = -1, maxX = -1;
    for (let x = 0; x < w; x++) {
      if (alphas.some((a) => a[y * w + x] > 160)) {
        if (minX < 0) minX = x;
        maxX = x;
      }
    }
    if (minX >= 0) pts.push([minX, y], [maxX + 1, y], [minX, y + 1], [maxX + 1, y + 1]);
  }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), p) <= 0) lower.pop(); lower.push(p); }
  for (const p of pts.slice().reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), p) <= 0) upper.pop(); upper.push(p); }
  const poly = lower.slice(0, -1).concat(upper.slice(0, -1));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="black"/><polygon points="${poly.map((p) => p.join(',')).join(' ')}" fill="white" stroke="black" stroke-width="2"/></svg>`;
  const mask = await sharp(Buffer.from(svg)).extractChannel(0).blur(0.6).raw().toBuffer();
  const rgb = await sharp(png).removeAlpha().raw().toBuffer();
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = rgb[i * 3]; rgba[i * 4 + 1] = rgb[i * 3 + 1]; rgba[i * 4 + 2] = rgb[i * 3 + 2]; rgba[i * 4 + 3] = mask[i];
  }
  return sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

export async function isnetCutout(png) {
  const blob = new Blob([png], { type: 'image/png' });
  const out = await removeBackground(blob, { model: 'medium', output: { format: 'image/png', quality: 1 } });
  return Buffer.from(await out.arrayBuffer());
}

async function modelCutout(png, model) {
  const prompt =
    'Cut out the phone case in this photo: return exactly the same phone case, same pattern, colours, camera module, loop and logo, same angle and size, on a fully transparent background. Remove the white background and nothing else. Do not redraw or restyle the case.';
  const opts =
    model.startsWith('openai/')
      ? { size: '1024x1536', providerOptions: { openai: { background: 'transparent', quality: 'high', output_format: 'png' } } }
      : { size: '1024x1536' };
  const r = await image({ step: 'cutout', tag: model, model, prompt, images: [png], opts });
  return { buf: r.buf, ms: r.ms, cost: r.cost };
}

/** Trim to the alpha bounding box. */
export async function trim(png) {
  return sharp(png).ensureAlpha().trim({ threshold: 1, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}

async function alphaStats(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let opaque = 0, partial = 0, transparent = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 250) opaque++;
    else if (data[i] < 5) transparent++;
    else partial++;
  }
  return { width: info.width, height: info.height, opaque, partial, transparent };
}

/** Mean abs RGB difference inside the shared mask, after resizing b onto a's trimmed box. */
async function fidelity(a, b) {
  const ma = await sharp(a).metadata();
  const A = await sharp(a).ensureAlpha().raw().toBuffer();
  const B = await sharp(b).resize(ma.width, ma.height, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
  let n = 0, sum = 0, big = 0;
  for (let i = 0; i < A.length; i += 4) {
    if (A[i + 3] < 250 || B[i + 3] < 250) continue;
    const d = (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3;
    sum += d;
    n++;
    if (d > 40) big++;
  }
  return { meanAbsDiff: +(sum / n).toFixed(1), pctOver40: +((100 * big) / n).toFixed(1) };
}

/** A tile: the cutout on a ground colour, plus a 3x zoom of its top-left edge. */
async function tile(png, ground) {
  const t = await sharp(png).resize({ width: 340, height: 520, fit: 'inside' }).png().toBuffer();
  const m = await sharp(t).metadata();
  const card = await sharp({ create: { width: 360, height: 560, channels: 4, background: ground } })
    .composite([{ input: t, left: Math.round((360 - m.width) / 2), top: 20 }])
    .png()
    .toBuffer();
  const full = await sharp(png).metadata();
  const zw = Math.round(full.width * 0.28), zh = Math.round(full.height * 0.16);
  const zoom = await sharp({ create: { width: zw, height: zh, channels: 4, background: ground } })
    .composite([{ input: await sharp(png).extract({ left: 0, top: 0, width: zw, height: zh }).png().toBuffer() }])
    .resize(360, Math.round((360 * zh) / zw), { kernel: 'nearest' })
    .png()
    .toBuffer();
  return sharp({ create: { width: 360, height: 560 + Math.round((360 * zh) / zw), channels: 4, background: '#666' } })
    .composite([{ input: card, left: 0, top: 0 }, { input: zoom, left: 0, top: 560 }])
    .png()
    .toBuffer();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const models = process.argv.includes('--models') ? process.argv[process.argv.indexOf('--models') + 1].split(',') : ['openai/gpt-image-2'];
  const report = {};
  const tiles = [];
  for (const key of Object.keys(PRODUCTS)) {
    const src = await packshot(key);
    const res = (report[key] = {});
    let t0 = performance.now();
    const floodRaw = await floodCutout(src);
    const flood = await trim(floodRaw);
    res.flood = { ms: Math.round(performance.now() - t0), cost: 0, ...(await alphaStats(flood)) };
    fs.writeFileSync(path.join(DIR, `${key}-flood.png`), flood);
    t0 = performance.now();
    const isnetRaw = await isnetCutout(src);
    const isnet = await trim(isnetRaw);
    res.isnet = { ms: Math.round(performance.now() - t0), cost: 0, ...(await alphaStats(isnet)) };
    fs.writeFileSync(path.join(DIR, `${key}-isnet.png`), isnet);
    res.isnet.vsFlood = await fidelity(flood, isnet);
    t0 = performance.now();
    const hull = await trim(await hullCutout(src, [floodRaw, isnetRaw]));
    res.hull = { ms: Math.round(performance.now() - t0) + res.flood.ms + res.isnet.ms, cost: 0, ...(await alphaStats(hull)) };
    fs.writeFileSync(path.join(DIR, `${key}-hull.png`), hull);
    const outs = [['flood', flood], ['isnet', isnet], ['hull', hull]];
    for (const model of models) {
      const name = model.split('/')[1];
      const cached = path.join(CACHE, 'cutouts', `${key}-${name}.raw.png`); // raw model output, gitignored
      try {
        const r = fs.existsSync(cached) ? { buf: fs.readFileSync(cached), cached: true } : await modelCutout(src, model);
        if (!r.cached) fs.writeFileSync(cached, r.buf);
        const cut = await trim(r.buf);
        fs.writeFileSync(path.join(DIR, `${key}-${name}.png`), cut);
        res[name] = { ms: r.ms, cost: r.cost, cached: r.cached, ...(await alphaStats(cut)), vsFlood: await fidelity(flood, cut) };
        outs.push([name, cut]);
      } catch (e) {
        res[name] = { error: e.message.slice(0, 300) };
        console.error(`  ${key} ${model}: ${e.message.slice(0, 200)}`);
      }
    }
    for (const [, png] of outs) for (const g of ['#1d1d1f', '#8FE8B3']) tiles.push(await tile(png, g));
    console.log(key, JSON.stringify(res));
  }
  fs.writeFileSync(path.join(DIR, 'cutouts.json'), JSON.stringify(report, null, 2));
  // Sheet: one row per product, columns method x ground.
  const metas = await Promise.all(tiles.map((t) => sharp(t).metadata()));
  const cols = tiles.length / Object.keys(PRODUCTS).length;
  const th = Math.max(...metas.map((m) => m.height));
  const rows = Object.keys(PRODUCTS).length;
  await sharp({ create: { width: cols * 364, height: rows * (th + 4), channels: 3, background: '#444' } })
    .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * 364, top: Math.floor(i / cols) * (th + 4) })))
    .jpeg({ quality: 82 })
    .toFile(path.join(DIR, 'cutout-compare.jpg'));
  console.log('wrote out/cutouts/cutout-compare.jpg');
}
