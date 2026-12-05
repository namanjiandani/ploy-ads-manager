// One written brief per product (headline, CTA, scene), from S1's brand basics.
// The same brief feeds every arm and every model.
import { BRAND, PRODUCTS } from './lib.mjs';

export const BRIEFS = {
  leopard: {
    headline: 'Wild print. Zero drops.',
    cta: 'Shop 30% off', // $27.99, was $39.99 (S1)
    editHeadline: 'Grip it. Flaunt it.',
    caseDesc: 'the Leopard Loopy phone case: a matte leopard-print case with a black finger-loop strap printed with gold "loopy" text',
    scene: 'held in one hand at a sunlit outdoor cafe table, warm late-afternoon light, a blurred city street behind',
  },
  'matcha-green': {
    headline: 'Fresh green. Firm grip.',
    cta: 'Shop now',
    editHeadline: 'Your new daily green.',
    caseDesc: 'the Matcha Green Loopy phone case: a glossy solid matcha-green case with a matching finger-loop strap',
    scene: 'standing on a bright kitchen counter next to an iced matcha latte in a clear glass, soft morning window light, white tiles and light oak',
  },
  'sienna-sketches': {
    headline: "Art you won't drop.",
    cta: 'Shop the print',
    editHeadline: 'Sketched to stay put.',
    caseDesc: 'the Sienna Sketches Loopy phone case: a cream case covered in fine terracotta line-art sketches, with a matching finger-loop strap',
    scene: "lying on an artist's wooden desk beside a sketchbook and pencils, warm natural daylight",
  },
};

const FIDELITY = (b) =>
  `The phone case in the reference image is ${b.caseDesc}. Reproduce the case exactly as in the reference: same print or colour, same finger-loop strap, same camera cutout. Do not redesign, recolour or add text to the case.`;
const NO_TEXT = 'Do not include any text, letters, numbers, logos, watermarks, buttons or user-interface elements anywhere in the image.';
const STYLE = 'Photorealistic premium product photography for a vertical 9:16 full-screen social media story ad.';

// Arm A: the model renders the copy itself.
export function promptA(handle) {
  const b = BRIEFS[handle];
  return [
    `${STYLE} Show ${b.caseDesc}, ${b.scene}.`,
    FIDELITY(b),
    `Typography is part of the ad. Render exactly this headline, character for character, with no other words: "${b.headline}". Set it large in a bold, geometric, slightly squared sans-serif like Exo 2 ExtraBold, in charcoal ${BRAND.colors.text} (or white if the background behind it is dark), on one to three lines, centred horizontally, between 15% and 38% of the image height.`,
    `Below it, between 45% and 63% of the image height, render a rounded pill-shaped button filled with mint green ${BRAND.colors.accentMint} containing exactly the text "${b.cta}" in charcoal ${BRAND.colors.text}, in a clean sans-serif like Roboto Bold.`,
    'Integrate the type naturally into the scene lighting. Keep the top 14%, the bottom 35% and 6% on each side of the frame free of any text.',
    'No other text, logos, watermarks or UI anywhere in the image.',
  ].join('\n\n');
}

// Arm B: text-free image with an instructed clean zone.
export function promptB(handle, zone, extra = '') {
  const b = BRIEFS[handle];
  const comp =
    zone === 'upper'
      ? 'Composition: keep the band from 14% to 40% of the image height, across the full width, as clean, calm negative space: a plain, softly lit, out-of-focus backdrop (for example a wall or sky) with no objects, no product, no hands, no pattern and no text. A headline will be added there later. Place the phone case and the scene below that band, with the case centred between about 42% and 80% of the image height.'
      : 'Composition: keep the band from 40% to 65% of the image height, across the full width, as clean, calm negative space: a plain, softly lit, out-of-focus surface or backdrop with no objects, no product, no hands, no pattern and no text. A headline will be added there later. Place the phone case in the upper part of the frame, centred between about 14% and 40% of the image height.';
  return [`${STYLE} Show ${b.caseDesc}, ${b.scene}.${extra ? ' ' + extra : ''}`, FIDELITY(b), comp, NO_TEXT].join('\n\n');
}

// Arm C: same scene, no reserved space.
export function promptC(handle) {
  const b = BRIEFS[handle];
  return [`${STYLE} Show ${b.caseDesc}, ${b.scene}.`, FIDELITY(b), NO_TEXT].join('\n\n');
}

// Edit prompts (the previous output is passed as the only input image).
export function promptTextEdit(handle) {
  const b = BRIEFS[handle];
  return `Edit this image. Change only the headline text so it reads exactly "${b.editHeadline}", in the same font, colour, size and position as the current headline. Keep everything else identical: the phone case, scene, lighting, colours, layout, the button and its text "${b.cta}".`;
}
export const WARMER = 'Make the background warmer: a golden, warm colour temperature.';
export function promptVisualEdit() {
  return `Edit this image. ${WARMER} Keep the phone case, the composition and the empty negative-space band exactly as they are. ${NO_TEXT}`;
}

export { PRODUCTS };
