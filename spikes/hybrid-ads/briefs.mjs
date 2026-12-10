// Briefs, templates and scene prompts for the hybrid-ads spike (#264).
//
// Briefs: the three Loopy briefs reused from earlier runs.
//   gingerbread - evals/images/cases.ts `web.loopy.offer` (website)
//   java        - evals/images/cases.ts `ig.loopy.rules` (Instagram, rule "No dark backgrounds")
//   sanddollar  - evals/out/2026-12-08-briefs-a274487-claude-sonnet-5.5.jsonl,
//                 write.loopy.sale attempt 1, the social-proof draft (website)
// Each brief is set in all four templates so the sheet shows whether the
// formats read as one templated set.
//
// The extra copy a template needs (a review quote, three callouts) stands in
// for what the brief writer would pick. Quotes are real customer quotes from
// loopycases.com's homepage (read 2026-12-09), with the name shown there.
export const BRAND = {
  name: 'Loopy',
  logo: 'https://www.loopycases.com/cdn/shop/files/2026-xmas-Loopy-logo-site.png?height=320&v=1795231896',
  // Firecrawl branding (evals/research/fixtures/loopycases.com.json): mint
  // primary, the site's button is a mint pill with #2C2B23 text.
  mint: '#8FE8B3',
  ink: '#2C2B23',
  cream: '#FFF8EE',
  rules: ['No dark backgrounds'],
  proof: ['70,000+ five-star reviews', 'Lifetime Loopy® Guarantee', '30-day risk-free trial'],
};

export const BRIEFS = {
  gingerbread: {
    product: 'gingerbread',
    placement: 'website',
    headline: 'Holiday sale ends Dec\u00a024. Loop in.', // nbsp keeps the date together
    cta: 'Shop holiday cases',
    price: '$39.99',
    scene:
      "Close-up of a woman's hand holding the Gingerbread Lane Loopy Case, one finger through the Candy Red loop, a mug of cocoa and a small wrapped gift blurred on a light wooden table below. Bright, natural window light, casual unposed feel. Case design and red loop clearly visible and in focus in the lower half. Upper and middle of the frame is a calm, soft cream wall with nothing on it.",
    quote: { text: 'Omgeee! Love the design, the colors, the glossy finish! Home run!', name: 'Kimberly B.', verified: true },
    callouts: ['Comfy finger loop', 'Lifetime Loopy® Guarantee', '30-day risk-free trial'],
    accent: '#D8322B', // the case's candy-red loop
    // Text-free scenes per template (no phone drawn: the real one is composited).
    scenes: {
      panel: 'a warm cream tabletop with two gifts wrapped in brown kraft paper and candy-red ribbon at the left and bottom edges, a spool of red-and-white baker\'s twine and a pair of brass scissors near the right edge',
      scrim: 'loose sheets of red-and-white candy-striped wrapping paper and plain kraft paper overlapping on a pale wooden floor, a roll of clear tape and a few blank kraft gift tags tied with red string near the edges',
      review: 'a baking sheet lined with parchment on a pale wooden counter, a few gingerbread cookies with white icing near the top and left edges, a piping bag of white icing near the right edge, a light dusting of flour',
      callouts: 'a seamless studio paper backdrop in soft warm cream, fading to a pale candy pink near the floor, softbox light from the upper left, a faint natural floor shadow area in the middle',
    },
  },
  java: {
    product: 'java',
    placement: 'instagram',
    headline: 'Latte in one hand. Phone in the other.',
    cta: 'Find your loop',
    price: null,
    scene:
      'A woman at a sunny café table on a slow Saturday morning, a latte in one hand, her other index finger through the Cocoa Brown Super Loop of the brown Java Dots case with black dots and matte finish. The case is sharp, in focus and clearly visible. Warm brown and cream tones, soft window light, natural and unposed. Close three-quarter shot with the upper and middle of the frame a calm, plain cream wall, and the cup and phone in the lower half.',
    quote: {
      text: 'I tend to try and carry everything at once and always dropped my phone when grabbing it.',
      name: 'Liz W.',
      verified: false,
    },
    callouts: ['Finger loop for one-hand grip', 'Swap loops in seconds', 'Lifetime Loopy® Guarantee'],
    accent: '#6B4A3E', // cocoa
    scenes: {
      panel: 'an open light canvas tote bag on a pale oak bench seen from above, with car keys on a ring, a folded paper grocery list, a tangerine and a reusable steel water bottle spilling out near the edges',
      scrim: 'the tan leather passenger seat of a car seen straight from above, a canvas tote and a set of keys on the seat edge, soft daylight from the window',
      review: 'a light stone kitchen counter seen from above with a brown paper grocery bag at the top edge, three green apples, a loaf of bread in paper and a set of keys near the edges',
      callouts: 'a seamless studio paper backdrop in light sand beige with a soft warm gradient to a pale latte tone near the floor, softbox light from the upper left',
    },
  },
  sanddollar: {
    product: 'sanddollar',
    placement: 'website',
    headline: '70,000+ five-star reviews. Still loopy.',
    cta: 'See why',
    price: '$33.99',
    scene:
      'Close-up of a smiling woman at a sunny café table with sunglasses and an iced coffee beside her, holding up the Sand Dollar Checkered Loopy case with her finger through the loop, checkered pattern sharp and in focus. Soft warm afternoon light, shallow depth of field. Phone and hand in the lower half of the frame. Keep the upper and middle of the frame a calm, plain light wall.',
    quote: {
      text: "This would be my 6th loopy purchase and this has been my favorite by far!",
      name: 'Lissette V.',
      verified: true,
    },
    callouts: ['Comfy finger loop', '70,000+ five-star reviews', 'Lifetime Loopy® Guarantee'],
    accent: '#C9A88A', // sand
    scenes: {
      panel: 'fine pale beach sand seen from above with the corner of a blue-and-white striped beach towel at the bottom left and a straw hat brim at the top right edge',
      scrim: 'sun-bleached white wooden boardwalk planks seen from above with the corner of a sand-coloured beach towel and a pair of tan sandals near the edges, crisp midday sun',
      review: 'the edge of a swimming pool seen from above: pale blue tiles and clear rippling water at the top, a warm sandstone deck in the middle and bottom, a folded white towel near the right edge',
      callouts: 'a seamless studio paper backdrop in soft sand beige fading to a pale peach near the floor, softbox light from the upper left',
    },
  },
};

// --- Templates ------------------------------------------------------------
// Canvas 1080x1920. `photo` is where the model's scene goes; `product` is where
// the packshot is composited (centre, height, rotation), in canvas pixels.
// Instagram keeps text in y 14%..65% (269..1248) and the logo out of the top
// 14%; website keeps 6% margins. Each template has a layout per placement.
export const TEMPLATES = {
  panel: {
    label: 'Colour-block panel + photo',
    view: 'overhead',
    photo: (pl) => ({ x: 0, y: pl === 'instagram' ? 0 : 760, w: 1080, h: pl === 'instagram' ? 1920 : 1160 }),
    product: (pl) => (pl === 'instagram' ? { cx: 560, cy: 1460, h: 860, rot: 7 } : { cx: 560, cy: 1320, h: 880, rot: 7 }),
  },
  scrim: {
    label: 'Full-bleed photo + scrim',
    view: 'overhead',
    photo: () => ({ x: 0, y: 0, w: 1080, h: 1920 }),
    product: (pl) => (pl === 'instagram' ? { cx: 570, cy: 1500, h: 820, rot: -9 } : { cx: 600, cy: 640, h: 900, rot: -9 }),
  },
  review: {
    label: 'Review-quote card',
    view: 'overhead',
    photo: () => ({ x: 0, y: 0, w: 1080, h: 1920 }),
    product: (pl) => (pl === 'instagram' ? { cx: 700, cy: 1520, h: 760, rot: 12 } : { cx: 700, cy: 640, h: 820, rot: 12 }),
  },
  callouts: {
    label: 'Feature callouts',
    view: 'studio',
    photo: () => ({ x: 0, y: 0, w: 1080, h: 1920 }),
    product: (pl) => (pl === 'instagram' ? { cx: 540, cy: 850, h: 500, rot: 0 } : { cx: 540, cy: 980, h: 860, rot: 0 }),
  },
};

const BANNED =
  'Avoid these stock-photo clichés: leaf, palm or window-blind shadows (gobo shadows), coffee cups or lattes, houseplants or eucalyptus sprigs, dried flowers, linen cloth, marble, candles, fairy lights, golden-hour haze, bokeh circles.';

/** Where the empty space must be, as a sentence in percent of the scene. */
function spaceSentence(t, pl) {
  const photo = TEMPLATES[t].photo(pl);
  const p = TEMPLATES[t].product(pl);
  const halfW = (p.h * 0.5) / 2 + 60;
  const halfH = p.h / 2 + 60;
  const pct = (v, total) => Math.round((100 * v) / total);
  const left = pct(p.cx - halfW - photo.x, photo.w), right = pct(p.cx + halfW - photo.x, photo.w);
  const top = Math.max(0, pct(p.cy - halfH - photo.y, photo.h)), bottom = Math.min(100, pct(p.cy + halfH - photo.y, photo.h));
  return `Leave a clear, empty patch of plain surface from ${left}% to ${right}% of the width and ${top}% to ${bottom}% of the height: a phone case will be placed there later. Do not draw any phone, phone case, tablet or screen anywhere.`;
}

function calmSentence(t, pl) {
  if (t === 'panel') return pl === 'instagram' ? 'Keep the top 45% of the frame plain and calm, with nothing important in it: a solid colour panel will cover it.' : '';
  if (t === 'scrim') return pl === 'instagram' ? 'Keep the top 60% of the frame low in detail: text will sit there.' : 'Keep the bottom 40% of the frame low in detail: text will sit there.';
  if (t === 'review') return pl === 'instagram' ? 'Keep the middle band, 30% to 65% of the height, simple: a card will cover it.' : 'Keep the bottom half of the frame simple: a card will cover it.';
  return 'Keep the backdrop completely plain and evenly lit around the empty middle: labels will sit on the left and right.';
}

export function scenePrompt(briefKey, t) {
  const b = BRIEFS[briefKey];
  const pl = b.placement;
  const view =
    TEMPLATES[t].view === 'overhead'
      ? 'A real photograph shot straight down from directly overhead (a top-down flat view, camera parallel to the surface).'
      : 'A real studio product photograph, straight-on at eye level, of an empty seamless backdrop.';
  return [
    view,
    `The scene: ${b.scenes[t]}.`,
    spaceSentence(t, pl),
    calmSentence(t, pl),
    'Bright, clean, natural daylight with soft shadows falling down and to the right, true-to-life colours, real textures with small imperfections, like a casual lifestyle shoot for a cheerful phone accessory brand. Not CGI, not a 3D render, not an illustration.',
    pl === 'instagram' || BRAND.rules.length ? `Rules: ${BRAND.rules.join('; ')}.` : '',
    BANNED,
    'No text, letters, numbers, logos, labels, price tags, signage or watermarks anywhere in the image.',
  ]
    .filter(Boolean)
    .join(' ');
}
