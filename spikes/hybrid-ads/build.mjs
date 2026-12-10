// The hybrid pipeline (#264), one ad = brief x template:
//   1. scene   - text-free scene from the image model, space reserved (.cache/scenes/)
//   2. place   - real packshot cutout (convex-hull mask) + code shadow (.cache/photos/*.comp.png)
//   3. relight - image-model edit pass on the composite; pixel change inside the
//                product mask measured; then the original product pixels are put
//                back with the edit's colour shift (.cache/photos/)
//   4. layout  - (on the composite; also on the relit photo, out/ads/relit/) headline, price, CTA, logo, quote/callouts set by Satori in
//                Loopy's own fonts, composited (out/ads/)
// Steps cache their output on disk, so a re-run only redoes what's missing.
//
// node build.mjs [--only gingerbread:panel,...] [--force-layout]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { OUT, CACHE, W, H, SUNBURST, image, pool, fetchCached } from './lib.mjs';
import { BRAND, BRIEFS, TEMPLATES, scenePrompt } from './briefs.mjs';
import { brandFonts } from './fonts.mjs';

// Full-size PNG intermediates live in the gitignored .cache/; export.mjs writes JPEG copies to out/.
const DIRS = { scenes: path.join(CACHE, 'scenes'), photos: path.join(CACHE, 'photos'), ads: path.join(OUT, 'ads') };
for (const d of Object.values(DIRS)) fs.mkdirSync(d, { recursive: true });
const REDO = process.argv.includes('--relight-again') ? process.argv[process.argv.indexOf('--relight-again') + 1].split(',') : [];
const MEASURES = path.join(OUT, 'measures.json');
const measures = fs.existsSync(MEASURES) ? JSON.parse(fs.readFileSync(MEASURES, 'utf8')) : {};
const saveMeasures = () => fs.writeFileSync(MEASURES, JSON.stringify(measures, null, 2));

/** gpt-image sizes are multiples of 16; we ask for a 1088-wide scene and crop. */
const genSize = (photo) => ({ w: 1088, h: Math.ceil(photo.h / 16) * 16 });

// --- 1. scene ---------------------------------------------------------------
async function scene(bk, t) {
  const file = path.join(DIRS.scenes, `${bk}-${t}.png`);
  const photo = TEMPLATES[t].photo(BRIEFS[bk].placement);
  if (!fs.existsSync(file)) {
    const prompt = scenePrompt(bk, t);
    const g = genSize(photo);
    const r = await image({ step: 'scene', tag: `${bk}:${t}`, prompt, opts: { size: `${g.w}x${g.h}`, providerOptions: { openai: { quality: 'high' } } } });
    fs.writeFileSync(file, await sharp(r.buf).resize(photo.w, photo.h, { fit: 'cover' }).removeAlpha().png().toBuffer());
    (measures[`${bk}:${t}`] ??= {}).scene = { ms: r.ms, cost: r.cost, prompt };
    saveMeasures();
  }
  return file;
}

// --- 2. place ---------------------------------------------------------------
/** The product layer at canvas size: rotated cutout + contact/soft shadow. Returns layers and the mask. */
async function productLayers(bk, t) {
  const b = BRIEFS[bk];
  const p = TEMPLATES[t].product(b.placement);
  const cut = fs.readFileSync(path.join(OUT, 'cutouts', `${b.product}-hull.png`));
  const sized = await sharp(cut).resize({ height: p.h }).png().toBuffer();
  const rot = await sharp(sized).rotate(p.rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const m = await sharp(rot).metadata();
  const left = Math.round(p.cx - m.width / 2), top = Math.round(p.cy - m.height / 2);
  const studio = TEMPLATES[t].view === 'studio';
  // Shadow from the alpha: tight contact shadow plus a soft one, offset down-right
  // (the scene prompt asks for light from the upper left).
  const alpha = await sharp(rot).extractChannel(3).toBuffer();
  const shadow = async (blur, opacity) =>
    sharp({ create: { width: m.width, height: m.height, channels: 3, background: '#2a2018' } })
      .joinChannel(await sharp(alpha).linear(opacity, 0).toBuffer())
      .png()
      .toBuffer()
      .then((s) => sharp(s).extend({ top: 80, bottom: 80, left: 80, right: 80, background: { r: 0, g: 0, b: 0, alpha: 0 } }).blur(blur).png().toBuffer());
  const contact = await shadow(studio ? 10 : 4, studio ? 0.35 : 0.45);
  const soft = await shadow(studio ? 38 : 18, studio ? 0.3 : 0.28);
  const off = studio ? [14, 34, 34, 80] : [5, 8, 16, 26];
  const canvas = (input, l, tp) =>
    sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input, left: l, top: tp }])
      .png()
      .toBuffer();
  return {
    shadows: [await canvas(soft, left - 80 + off[2], top - 80 + off[3]), await canvas(contact, left - 80 + off[0], top - 80 + off[1])],
    product: await canvas(rot, left, top),
  };
}

async function place(bk, t, sceneFile) {
  const photo = TEMPLATES[t].photo(BRIEFS[bk].placement);
  const L = await productLayers(bk, t);
  const crop = (buf) => sharp(buf).extract({ left: photo.x, top: photo.y, width: photo.w, height: photo.h }).png().toBuffer();
  const layers = [...(await Promise.all(L.shadows.map(crop))), await crop(L.product)];
  const comp = await sharp(sceneFile).composite(layers.map((input) => ({ input }))).removeAlpha().png().toBuffer();
  const mask = await sharp(await crop(L.product)).extractChannel(3).raw().toBuffer();
  const productOnly = await crop(L.product);
  return { comp, mask, productOnly, photo };
}

// --- 3. relight -------------------------------------------------------------
const RELIGHT =
  'Edit this photo. A real phone case has been placed into the scene. Make it look like it was photographed there: match the light on the case to the scene (direction, warmth, brightness and soft reflections) and make its shadow where it meets the surface soft and realistic. Keep the phone case exactly as it is: the same pattern, colours, print, camera module, loop, logo, outline, size, position and angle. Do not move, redraw or restyle it. Do not change anything else in the photo, do not add objects, and add no text.';

async function relight(bk, t, placed) {
  const key = `${bk}:${t}`;
  const { comp, mask, productOnly, photo } = placed;
  const relitFile = path.join(DIRS.photos, `${bk}-${t}.relit.png`);
  fs.writeFileSync(path.join(DIRS.photos, `${bk}-${t}.comp.png`), comp);
  if (!fs.existsSync(relitFile) || REDO.includes(key)) {
    const g = genSize(photo);
    // Pad to the model's size so the output lines up pixel for pixel after cropping back.
    const padded = await sharp(comp).resize(g.w, g.h, { fit: 'contain', position: 'centre' }).png().toBuffer();
    const r = await image({ step: 'relight', tag: key, prompt: RELIGHT, images: [padded], opts: { size: `${g.w}x${g.h}`, providerOptions: { openai: { quality: 'high' } } } });
    const back = await sharp(r.buf).resize(g.w, g.h, { fit: 'fill' }).resize(photo.w, photo.h, { fit: 'cover' }).removeAlpha().png().toBuffer();
    fs.writeFileSync(relitFile, back);
    (measures[key] ??= {}).relight = { ms: r.ms, cost: r.cost };
  }
  const relit = fs.readFileSync(relitFile);
  const A = await sharp(comp).raw().toBuffer();
  const B = await sharp(relit).raw().toBuffer();
  // Change inside the product mask (alpha > 250): mean abs RGB difference, share of
  // pixels moved by more than 40 levels, and the mean per-channel shift.
  let n = 0, sum = 0, big = 0;
  const shift = [0, 0, 0], meanA = [0, 0, 0];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] < 250) continue;
    let d = 0;
    for (let c = 0; c < 3; c++) {
      d += Math.abs(A[i * 3 + c] - B[i * 3 + c]);
      shift[c] += B[i * 3 + c] - A[i * 3 + c];
      meanA[c] += A[i * 3 + c];
    }
    d /= 3;
    sum += d;
    n++;
    if (d > 40) big++;
  }
  // Outside the product (the scene): how much the edit changed the rest.
  let no = 0, so = 0;
  for (let i = 0; i < mask.length; i += 7) {
    if (mask[i] > 5) continue;
    so += (Math.abs(A[i * 3] - B[i * 3]) + Math.abs(A[i * 3 + 1] - B[i * 3 + 1]) + Math.abs(A[i * 3 + 2] - B[i * 3 + 2])) / 3;
    no++;
  }
  const gain = shift.map((s, c) => (meanA[c] + s) / meanA[c]);
  (measures[key] ??= {}).relightDiff = {
    productMeanAbs: +(sum / n).toFixed(1),
    productPctOver40: +((100 * big) / n).toFixed(1),
    sceneMeanAbs: +(so / no).toFixed(1),
    colourGain: gain.map((g) => +g.toFixed(3)),
  };
  saveMeasures();
  // Final photo: the relit image (its shadows and scene), with the real product
  // pixels put back, scaled by the edit's mean colour shift (so it keeps the
  // relight's warmth without the redraw).
  const prod = await sharp(productOnly).raw().toBuffer();
  const gained = Buffer.from(prod);
  for (let i = 0; i < gained.length; i += 4) for (let c = 0; c < 3; c++) gained[i + c] = Math.max(0, Math.min(255, Math.round(prod[i + c] * gain[c])));
  const gainedPng = await sharp(gained, { raw: { width: photo.w, height: photo.h, channels: 4 } }).png().toBuffer();
  const final = await sharp(relit).composite([{ input: gainedPng }]).removeAlpha().png().toBuffer();
  fs.writeFileSync(path.join(DIRS.photos, `${bk}-${t}.final.png`), final);
  return final;
}

// --- 4. layout --------------------------------------------------------------
const h = (type, style, children) => ({ type, props: { style, children } });
const img = (src, style) => ({ type: 'img', props: { src, style } });
const dataUri = (buf, mime = 'image/png') => `data:${mime};base64,${buf.toString('base64')}`;

let LOGOS;
/** Dark (as published) and light (dark grey recoloured to white) logo variants. */
async function logos() {
  if (LOGOS) return LOGOS;
  const src = await fetchCached(BRAND.logo, 'logo.png');
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const light = Buffer.from(data);
  for (let i = 0; i < light.length; i += 4) {
    const [r, g, b] = [light[i], light[i + 1], light[i + 2]];
    if (Math.max(r, g, b) - Math.min(r, g, b) < 40 && r + g + b < 3 * 140) light[i] = light[i + 1] = light[i + 2] = 255;
  }
  LOGOS = {
    dark: await sharp(src).png().toBuffer(),
    light: await sharp(light, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer(),
    ratio: info.width / info.height,
  };
  fs.writeFileSync(path.join(OUT, 'logo-variants.png'), await sharp({ create: { width: info.width, height: info.height * 2, channels: 3, background: '#7a6a5a' } }).composite([{ input: LOGOS.dark, top: 0, left: 0 }, { input: LOGOS.light, top: info.height, left: 0 }]).png().toBuffer());
  return LOGOS;
}

/** Pick the logo treatment from what sits under it: dark, light, or a chip if busy. */
async function logoFor(photoCanvas, box) {
  const { data } = await sharp(photoCanvas).extract(box).greyscale().raw().toBuffer({ resolveWithObject: true });
  let s = 0, s2 = 0;
  for (const v of data) { s += v; s2 += v * v; }
  const mean = s / data.length, sd = Math.sqrt(s2 / data.length - mean * mean);
  // Bare logo only on a calm patch; anything busier gets the chip (S2's zone
  // clutter numbers: sd above ~15 already reads as texture at logo size).
  return { variant: sd > 15 ? 'chip' : mean > 120 ? 'dark' : 'light', mean: Math.round(mean), sd: Math.round(sd) };
}

function logoEl(L, which, height) {
  const w = Math.round(height * L.ratio);
  const el = img(dataUri(which === 'light' ? L.light : L.dark), { width: w, height });
  if (which !== 'chip') return el;
  return h('div', { display: 'flex', background: 'rgba(255,255,255,0.92)', borderRadius: 999, padding: '12px 26px' }, [el]);
}

const pill = (text, { bg = BRAND.mint, fg = BRAND.ink, size = 34 } = {}) =>
  h('div', { display: 'flex', background: bg, color: fg, fontFamily: 'Body', fontWeight: 700, fontSize: size, borderRadius: 999, padding: `${Math.round(size * 0.62)}px ${Math.round(size * 1.3)}px`, letterSpacing: 0.3, flexShrink: 0, whiteSpace: 'nowrap' }, text);
const headlineSize = (text, max, min, perChar) => Math.max(min, Math.min(max, Math.round(perChar / Math.sqrt(text.length))));
const star = (size, fill) => ({
  type: 'svg',
  props: { width: size, height: size, viewBox: '0 0 24 24', children: [{ type: 'path', props: { d: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z', fill } }] },
});

/** The overlay for each template: a full-canvas element tree, transparent where the photo shows. */
function overlay(t, b, L, logo) {
  const ig = b.placement === 'instagram';
  const M = 66; // 6% side margin
  const top = ig ? 280 : 96;
  const abs = (style, children) => h('div', { position: 'absolute', display: 'flex', boxSizing: 'border-box', ...style }, children);
  const priceEl = (color = BRAND.ink) => (b.price ? h('div', { fontFamily: 'Heading', fontWeight: 600, fontSize: 46, color, marginRight: 28 }, b.price) : null);
  const kids = [];

  if (t === 'panel') {
    const panelH = ig ? 930 : 760;
    kids.push(
      abs({ left: 0, top: 0, width: W, height: panelH, background: BRAND.mint, flexDirection: 'column', padding: `${top}px ${M}px ${ig ? 70 : 64}px`, justifyContent: 'space-between' }, [
        h('div', { display: 'flex', flexDirection: 'column' }, [
          logoEl(L, 'dark', 76),
          h('div', { display: 'flex', marginTop: ig ? 40 : 52, fontFamily: 'Heading', fontWeight: 800, fontSize: headlineSize(b.headline, 112, 80, 640), lineHeight: 1.02, color: BRAND.ink, letterSpacing: -1.5, maxWidth: 920 }, b.headline),
        ]),
        h('div', { display: 'flex', alignItems: 'center' }, [priceEl(), pill(b.cta, { bg: BRAND.ink, fg: '#fff' })].filter(Boolean)),
      ]),
    );
  }

  if (t === 'scrim') {
    const scrim = ig
      ? 'linear-gradient(180deg, rgba(255,248,238,0.96) 0%, rgba(255,248,238,0.9) 48%, rgba(255,248,238,0) 56%)'
      : 'linear-gradient(180deg, rgba(255,248,238,0) 46%, rgba(255,248,238,0.9) 64%, rgba(255,248,238,0.96) 100%)';
    kids.push(abs({ left: 0, top: 0, width: W, height: H, backgroundImage: scrim }, []));
    kids.push(abs({ left: M, top: ig ? top : 96 }, [logoEl(L, ig ? 'dark' : logo.variant, 72)]));
    kids.push(
      abs({ left: M, width: W - 2 * M, flexDirection: 'column', ...(ig ? { top: top + 120 } : { bottom: 130 }) }, [
        h('div', { display: 'flex', fontFamily: 'Heading', fontWeight: 800, fontSize: headlineSize(b.headline, 108, 78, 620), lineHeight: 1.02, color: BRAND.ink, letterSpacing: -1.5, textWrap: 'balance' }, b.headline),
        h('div', { display: 'flex', alignItems: 'center', marginTop: 44 }, [priceEl(), pill(b.cta)].filter(Boolean)),
      ]),
    );
  }

  if (t === 'review') {
    kids.push(abs({ left: M, top }, [logoEl(L, logo.variant, 66)]));
    const card = h('div', { display: 'flex', boxSizing: 'border-box', flexDirection: 'column', background: '#fff', borderRadius: 40, padding: '52px 56px 48px', boxShadow: '0 24px 60px rgba(40,30,20,0.22)', width: W - 2 * M }, [
      h('div', { display: 'flex', gap: 8 }, Array.from({ length: 5 }, () => star(44, '#F2B33D'))),
      h('div', { display: 'flex', marginTop: 26, fontFamily: 'Heading', fontWeight: 600, fontSize: b.quote.text.length > 80 ? 50 : 58, lineHeight: 1.18, color: BRAND.ink }, `“${b.quote.text}”`),
      h('div', { display: 'flex', marginTop: 22, fontFamily: 'Body', fontWeight: 500, fontSize: 32, color: '#6b675e' }, `${b.quote.name}${b.quote.verified ? '  ·  Verified buyer' : ''}`),
      h('div', { display: 'flex', height: 2, background: '#eee9df', marginTop: 36, marginBottom: 32 }, []),
      h('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, [
        h('div', { display: 'flex', flexDirection: 'column', maxWidth: 500, marginRight: 24 }, [
          h('div', { display: 'flex', fontFamily: 'Heading', fontWeight: 800, fontSize: 38, lineHeight: 1.08, color: BRAND.ink }, b.headline),
          b.price ? h('div', { display: 'flex', marginTop: 8, fontFamily: 'Heading', fontWeight: 600, fontSize: 34, color: BRAND.ink }, b.price) : null,
        ].filter(Boolean)),
        pill(b.cta, { size: 32 }),
      ]),
    ]);
    kids.push(abs(ig ? { left: M, top: 560 } : { left: M, bottom: 150 }, [card]));
  }

  if (t === 'callouts') {
    const p = TEMPLATES.callouts.product(b.placement);
    const pw = p.h * 0.49;
    kids.push(abs({ left: 0, width: W, top, flexDirection: 'column', alignItems: 'center' }, [
      logoEl(L, 'dark', 66),
      h('div', { display: 'flex', marginTop: ig ? 26 : 40, fontFamily: 'Heading', fontWeight: 800, fontSize: headlineSize(b.headline, 84, 62, 520), lineHeight: 1.04, color: BRAND.ink, textWrap: 'balance', textAlign: 'center', maxWidth: 900, letterSpacing: -1, justifyContent: 'center' }, b.headline),
    ]));
    // Three callouts: left-top, right-middle (the loop), left-bottom, with a leader line to the case.
    const spots = [
      { side: 'right', y: p.cy, text: b.callouts[0], to: p.cx + 40 },
      { side: 'left', y: p.cy - p.h * 0.28, text: b.callouts[1], to: p.cx - pw / 2 + 10 },
      { side: 'left', y: p.cy + p.h * 0.26, text: b.callouts[2], to: p.cx - pw / 2 + 10 },
    ];
    const chipW = Math.round((W - pw) / 2 - M - 34);
    for (const s of spots) {
      const chipLeft = s.side === 'left' ? M : W - M - chipW;
      const lineFrom = s.side === 'left' ? chipLeft + chipW : s.to;
      const lineTo = s.side === 'left' ? s.to : chipLeft;
      kids.push(abs({ left: Math.min(lineFrom, lineTo), top: s.y - 1, width: Math.abs(lineTo - lineFrom), height: 3, background: BRAND.ink }, []));
      kids.push(abs({ left: s.to - 9, top: s.y - 9, width: 18, height: 18, borderRadius: 99, background: BRAND.ink, border: '4px solid #fff' }, []));
      kids.push(abs({ left: chipLeft, top: s.y - 50, width: chipW, height: 112, alignItems: 'center', justifyContent: 'center', background: '#fff', borderRadius: 22, padding: '0 16px', boxShadow: '0 8px 24px rgba(40,30,20,0.12)' }, [
        h('div', { display: 'flex', fontFamily: 'Body', fontWeight: 700, fontSize: ig ? 27 : 30, lineHeight: 1.12, color: BRAND.ink, textAlign: 'center' }, s.text),
      ]));
    }
    const bottomY = ig ? 1140 : 1600;
    kids.push(abs({ left: 0, width: W, top: bottomY, justifyContent: 'center', alignItems: 'center' }, [priceEl(), pill(b.cta)].filter(Boolean)));
  }
  return h('div', { display: 'flex', position: 'relative', width: W, height: H }, kids);
}

async function layout(bk, t, photoBuf, variant = '') {
  const b = BRIEFS[bk];
  const photo = TEMPLATES[t].photo(b.placement);
  const L = await logos();
  const canvas = await sharp({ create: { width: W, height: H, channels: 3, background: '#ffffff' } }).composite([{ input: photoBuf, left: photo.x, top: photo.y }]).png().toBuffer();
  const ig = b.placement === 'instagram';
  const logo = await logoFor(canvas, { left: 66, top: ig ? 280 : 96, width: Math.round(60 * L.ratio), height: 60 });
  const t0 = performance.now();
  const svg = await satori(overlay(t, b, L, logo), { width: W, height: H, fonts: brandFonts('brand') });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: W }, font: { loadSystemFonts: false } }).render().asPng();
  const ad = await sharp(canvas).composite([{ input: png }]).removeAlpha().png().toBuffer();
  const ms = Math.round(performance.now() - t0);
  const key = `${bk}:${t}`;
  if (!variant) (measures[key] ??= {}).layout = { ms, logo };
  saveMeasures();
  fs.mkdirSync(path.join(DIRS.ads, variant), { recursive: true });
  await sharp(ad).jpeg({ quality: 88, mozjpeg: true }).toFile(path.join(DIRS.ads, variant, `${bk}-${t}.jpg`));
  return ad;
}

// --- run --------------------------------------------------------------------
if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
  const jobs = Object.keys(BRIEFS).flatMap((bk) => Object.keys(TEMPLATES).map((t) => [bk, t])).filter(([bk, t]) => !only || only.some((o) => o === bk || o === `${bk}:${t}`));
  await pool(jobs, 4, async ([bk, t]) => {
    const s = await scene(bk, t);
    const placed = await place(bk, t, s);
    const photo = await relight(bk, t, placed);
    // The sheet uses the composite with code shadows (no relight call): see
    // docs/research/hybrid-ads.md. The relit variant is kept for comparison.
    await layout(bk, t, placed.comp);
    await layout(bk, t, photo, 'relit');
    console.log(`done ${bk}:${t}`);
  });
  console.log(`model ${SUNBURST}; measures in out/measures.json`);
}
