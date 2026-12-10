// Font step (#264): load Loopy's real fonts from its site's @font-face, make
// them usable by Satori, and render a test sheet.
//
// Loopy's theme preloads Exo2-Latin.woff2 and RobotoFlex-Latin.woff2. Both are
// variable fonts. Satori ignores variation axes, so the steps are: woff2 -> TTF
// (wawoff2), then pin weights (fontTools instancer, Python). The fallback is
// the Google Font from @fontsource (static WOFF per weight).
// Finding: satori 0.64.3 reads the woff2 directly (pixel-identical render to
// the converted TTF), so the conversion is only needed for the instancer.
//
// node fonts.mjs [--python <path to a python with fonttools>]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import wawoff2 from 'wawoff2';
import { CACHE, HERE, fetchCached, savePng } from './lib.mjs';

const SITE = 'https://www.loopycases.com/cdn/shop/t/364/assets';
export const FONT_DIR = path.join(CACHE, 'fonts');
fs.mkdirSync(FONT_DIR, { recursive: true });
const py = process.argv.includes('--python') ? process.argv[process.argv.indexOf('--python') + 1] : 'python3';

async function build() {
  const timings = {};
  for (const [name, file] of [
    ['Exo2', 'Exo2-Latin.woff2'],
    ['RobotoFlex', 'RobotoFlex-Latin.woff2'],
  ]) {
    const woff2 = await fetchCached(`${SITE}/${file}`, file);
    let t0 = performance.now();
    const ttf = Buffer.from(await wawoff2.decompress(woff2));
    timings[`${name} woff2->ttf`] = Math.round(performance.now() - t0);
    const vf = path.join(FONT_DIR, `${name}-VF.ttf`);
    fs.writeFileSync(vf, ttf);
    t0 = performance.now();
    const weights = name === 'Exo2' ? '400,600,800' : '400,500,700';
    execFileSync(py, [path.join(HERE, 'fonts_instance.py'), vf, path.join(FONT_DIR, name), weights], { stdio: 'inherit' });
    timings[`${name} instance x3`] = Math.round(performance.now() - t0);
  }
  return timings;
}

/** Fonts for satori: the brand's own (instanced) or the Google fallback. */
export function brandFonts(which = 'brand') {
  const f = (n) => fs.readFileSync(path.join(FONT_DIR, n));
  if (which === 'brand') {
    return [
      { name: 'Heading', data: f('Exo2-800.ttf'), weight: 800 },
      { name: 'Heading', data: f('Exo2-600.ttf'), weight: 600 },
      { name: 'Heading', data: f('Exo2-400.ttf'), weight: 400 },
      { name: 'Body', data: f('RobotoFlex-400.ttf'), weight: 400 },
      { name: 'Body', data: f('RobotoFlex-500.ttf'), weight: 500 },
      { name: 'Body', data: f('RobotoFlex-700.ttf'), weight: 700 },
    ];
  }
  const fs_ = (pkg, file) => fs.readFileSync(path.join(HERE, 'node_modules/@fontsource', pkg, 'files', file));
  return [
    { name: 'Heading', data: fs_('exo-2', 'exo-2-latin-800-normal.woff'), weight: 800 },
    { name: 'Heading', data: fs_('exo-2', 'exo-2-latin-600-normal.woff'), weight: 600 },
    { name: 'Body', data: fs_('roboto', 'roboto-latin-400-normal.woff'), weight: 400 },
    { name: 'Body', data: fs_('roboto', 'roboto-latin-500-normal.woff'), weight: 500 },
    { name: 'Body', data: fs_('roboto', 'roboto-latin-700-normal.woff'), weight: 700 },
  ];
}

async function sheet() {
  const line = (label, fontFamily, fontWeight, text = 'Holiday sale ends Dec 24. Loop in. $39.99') => ({
    type: 'div',
    props: {
      style: { display: 'flex', flexDirection: 'column', marginBottom: 28 },
      children: [
        { type: 'div', props: { style: { fontFamily: 'Label', fontSize: 22, color: '#777' }, children: label } },
        { type: 'div', props: { style: { fontFamily, fontWeight, fontSize: 58, color: '#222', lineHeight: 1.1 }, children: text } },
      ],
    },
  });
  const vf = fs.readFileSync(path.join(FONT_DIR, 'Exo2-VF.ttf'));
  const label = fs.readFileSync(path.join(HERE, 'node_modules/@fontsource/roboto/files/roboto-latin-400-normal.woff'));
  const fonts = [
    { name: 'Label', data: label, weight: 400 },
    { name: 'ExoVF', data: vf, weight: 800 },
    ...brandFonts('brand').map((f) => ({ ...f, name: `B-${f.name}` })),
    ...brandFonts('google').map((f) => ({ ...f, name: `G-${f.name}` })),
  ];
  const svg = await satori(
    {
      type: 'div',
      props: {
        style: { display: 'flex', flexDirection: 'column', width: 1600, height: 900, background: '#fff', padding: 48 },
        children: [
          line('1. Site woff2 -> TTF, variable font as is, fontWeight 800 (Satori ignores the axis: renders the default 400)', 'ExoVF', 800),
          line('2. Site woff2 -> TTF -> pinned to wght 800 (fontTools instancer)', 'B-Heading', 800),
          line('3. Same, pinned to wght 600', 'B-Heading', 600),
          line('4. Fallback: Google "Exo 2" 800 from @fontsource (static WOFF)', 'G-Heading', 800),
          line('5. Body: Roboto Flex from the site, pinned to 400 / Google Roboto 400', 'B-Body', 400, 'Comfy finger loop. Lifetime guarantee. 30-day trial.'),
          line('', 'G-Body', 400, 'Comfy finger loop. Lifetime guarantee. 30-day trial.'),
        ],
      },
    },
    { width: 1600, height: 900, fonts },
  );
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1600 } }).render().asPng();
  savePng(png, 'fonts/font-test.png');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const timings = await build();
  await sheet();
  fs.writeFileSync(path.join(HERE, 'out/fonts/timings.json'), JSON.stringify(timings, null, 2));
  console.log(timings);
}
