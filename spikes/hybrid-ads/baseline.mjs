// Baseline (#264): today's pipeline for the same three briefs. The prompt is a
// copy of `imagePrompt` in src/lib/jobs/prompt.ts (image_generate@3) as of
// main 0267288, not an import (spike rule). Same model and settings as the
// app: Sunburst, 1088x1920, quality high, the product's first Shopify image
// as the reference. The app's OCR check and its one retry are not run here;
// their cost is added from the #245/#249 numbers in the findings doc.
//
// node baseline.mjs [--runs 2]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { OUT, W, H, image, pool, fetchCached } from './lib.mjs';
import { BRIEFS } from './briefs.mjs';
import { PRODUCTS } from './products.mjs';

// src/lib/placement.ts SAFE_BANDS
const SAFE_BANDS = {
  website: { top: 0.06, bottom: 0.06, side: 0.06, rail: null },
  instagram: { top: 0.14, bottom: 0.35, side: 0.06, rail: { x: 0.79, y: 0.6 } },
};
// The Loopy kit as the job loads it (evals/images/cases.ts kitFor('loopy')).
const KIT = {
  name: 'Loopy®Cases',
  colors: { primary: '#8FE8B3', accent: '#8FE8B3', background: '#FFFFFF', text: '#000000' },
  fonts: { heading: 'Exo2', body: 'Roboto' },
  imageryStyle:
    'Casual, bright lifestyle photos of women holding a patterned phone case with a finger through the loop: mirror selfies, in the car, at a table with a coffee cup and sunglasses, carrying a water bottle or backpack. Mixed with close-ups of the case on a journal, tucked in a jean pocket, or laid out with colorful interchangeable loops. Everyday settings, natural and unposed, with the case design and loop clearly visible.',
  voiceAdjectives: ['friendly', 'playful', 'reassuring'],
};

function safeBandPx({ width, height }, placement) {
  const b = SAFE_BANDS[placement];
  const top = Math.ceil((height * b.top) / 5) * 5;
  const bottom = Math.floor((height * (1 - b.bottom)) / 5) * 5;
  const side = Math.ceil((width * b.side) / 5) * 5;
  const rail = b.rail ? { x: Math.floor((width * b.rail.x) / 5) * 5, y: Math.ceil((height * b.rail.y) / 5) * 5 } : null;
  return { top, bottom, side, rail };
}
function bandSentence(size, placement) {
  const band = safeBandPx(size, placement);
  if (placement === 'instagram') {
    return `The app's profile bar covers the top 14% and its buttons cover the bottom 35% of the screen, so text there is hidden. Every piece of text must sit between y=${band.top} and y=${band.bottom} (14% to 65% of the height) and at least ${band.side} px from the left and right edges; below y=${band.rail.y}, keep text left of x=${band.rail.x}, where the app's side buttons sit.`;
  }
  return `Keep a clean margin of at least 6% on every side: every piece of text, including the whole button, sits between x=${band.side} and x=${size.width - band.side} and between y=${band.top} and y=${band.bottom}.`;
}
const sentence = (s) => s.trim().replace(/[.\s]+$/, '') + '.';

export function imagePrompt(input) {
  const placement = input.placement;
  const { width, height } = input.size;
  const at = (pct) => Math.round((height * pct) / 100 / 5) * 5;
  const c = input.kit.colors ?? {};
  const textColour = c.text ?? '#1f1f1f';
  const buttonColour = c.accent ?? c.primary ?? '#111111';
  const headlineFont = input.kit.fonts?.heading ? `a refined, bold display typeface like ${input.kit.fonts.heading}` : 'a refined, bold sans-serif';
  const productName = [input.product.title, input.product.productType].filter(Boolean).join(', ');
  const format = placement === 'instagram' ? 'full-screen Instagram Stories / Reels ad' : 'website display ad for a product or landing page';
  const style = [
    `A studio-grade, art-directed vertical 9:16 ${format} for ${input.kit.name}: premium commercial product photography with the polish of a high-end brand campaign.`,
    input.kit.imageryStyle && `Imagery style: ${sentence(input.kit.imageryStyle)}`,
    input.kit.voiceAdjectives.length > 0 && `The ad should feel ${input.kit.voiceAdjectives.join(', ')}.`,
    `Scene: ${sentence(input.brief.scene)}`,
    'Art direction: one clear focal point, a restrained palette, soft directional key light with gentle fill, and natural contact shadows so the product sits in the scene, not pasted on. Crisp focus on the product, a calm uncluttered background behind the text.',
  ].filter(Boolean).join(' ');
  const fidelity = `The product in the reference image is ${productName}. It is the hero: reproduce it faithfully from the reference, with the exact shape, proportions, colours, materials, print, label and details, lit by the same light as the scene. Do not redesign, recolour, crop or simplify the product, do not add text or logos to it, and keep it unobstructed.`;
  const colours = [c.primary && `primary ${c.primary}`, c.accent && `accent ${c.accent}`, c.background && `background ${c.background}`, c.text && `text ${c.text}`].filter(Boolean).join(', ');
  const button = `a high-contrast rounded pill-shaped button filled with ${buttonColour} containing exactly the text "${input.brief.cta}" in a clean, legible sans-serif`;
  const headline = `Render exactly this headline, character for character: "${input.brief.headline}". Set it large in ${headlineFont}, in ${textColour} (or white if the background behind it is dark), on one to three lines, centred horizontally, with generous letter spacing and line height`;
  let layout;
  if (placement === 'website') {
    const head = { top: at(8), bottom: at(28) };
    const hero = { top: at(26), bottom: at(70) };
    const low = { top: at(70), bottom: at(84) };
    const lowLimit = at(86);
    layout = [
      `Typography is part of the design. The image is ${width}x${height} pixels. Use a balanced three-band editorial layout:`,
      `1. Headline zone, ${head.top}-${head.bottom} px from the top (8% to 28% of the height). ${headline}.`,
      `2. Hero zone, y=${hero.top} to y=${hero.bottom} (26% to 70%): the product, large, centred and unobstructed, with no text over it. This layout takes precedence over any framing in the scene description.`,
      `3. Lower zone, y=${low.top} to y=${low.bottom} (70% to 84%): ${input.priceText ? `first exactly this price line in smaller type, "${input.priceText}", then below it ` : ''}${button}, centred horizontally. The button's bottom edge ends above y=${lowLimit} (86% of the height); below that is empty scene.`,
      bandSentence(input.size, placement),
    ];
  } else {
    const band = safeBandPx(input.size, placement);
    const head = { top: Math.max(band.top, at(15)), bottom: at(35) };
    const btn = { top: at(45), bottom: Math.min(band.bottom - 10, at(63)) };
    layout = [
      `Typography is part of the design. The image is ${width}x${height} pixels. ${headline}, between 15% and 35% of the image height (y=${head.top} to y=${head.bottom}).`,
      `Below it, between 45% and 63% of the image height (y=${btn.top} to y=${btn.bottom}), render ${button}.`,
      input.priceText && `Directly above the button, inside the same area, render exactly this price line in smaller type: "${input.priceText}".`,
      bandSentence(input.size, placement),
      `The bottom 35% (below y=${band.bottom}) shows only the scene, never text: if the product sits in the middle of the frame, place the button over the scene above y=${band.bottom} rather than below the product.`,
    ].filter(Boolean);
  }
  const text = [
    ...layout,
    'Integrate the type cleanly with the scene lighting, with strong contrast against what sits behind it.',
    `No other text, logos, watermarks or UI anywhere in the image${input.priceText ? ' besides the headline, the price line and the button' : ' besides the headline and the button'}.`,
  ].join(' ');
  return [style, fidelity, colours && `Brand colours: ${colours}.`, text, input.rules.length > 0 && `Rules (always follow):\n${input.rules.map((r) => `- ${r}`).join('\n')}`]
    .filter(Boolean)
    .join('\n\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = process.argv.includes('--runs') ? Number(process.argv[process.argv.indexOf('--runs') + 1]) : 2;
  const dir = path.join(OUT, 'baseline');
  fs.mkdirSync(dir, { recursive: true });
  const jobs = Object.keys(BRIEFS).flatMap((bk) => Array.from({ length: runs }, (_, i) => [bk, i + 1]));
  const prompts = {};
  await pool(jobs, 3, async ([bk, run]) => {
    const file = path.join(dir, `${bk}-r${run}.jpg`);
    if (fs.existsSync(file)) return;
    const b = BRIEFS[bk];
    const p = PRODUCTS[b.product];
    const ref = await sharp(await fetchCached(p.firstImage.replace('?', '?width=2048&'), `${b.product}-first.jpg`)).flatten({ background: '#fff' }).jpeg({ quality: 92 }).toBuffer();
    const prompt = imagePrompt({
      product: { title: p.title, productType: 'cases' },
      brief: { headline: b.headline.replace(/ /g, ' '), cta: b.cta, scene: b.scene },
      priceText: b.price,
      kit: KIT,
      rules: ['No dark backgrounds'], // Loopy's standing note, applied to every ad as the hybrid scenes do
      placement: b.placement,
      size: { width: 1088, height: 1920 },
    });
    prompts[bk] = prompt;
    const r = await image({ step: 'baseline', tag: `${bk}:r${run}`, prompt, images: [ref] });
    await sharp(r.buf).resize(W, H, { fit: 'cover' }).jpeg({ quality: 88, mozjpeg: true }).toFile(file);
  });
  if (Object.keys(prompts).length) fs.writeFileSync(path.join(dir, 'prompts.json'), JSON.stringify(prompts, null, 2));
}
