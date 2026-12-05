// Vision-model text check: transcribe what is actually rendered, then compare in code.
import { generateText } from 'ai';
import sharp from 'sharp';

export const VISION_MODEL = 'anthropic/claude-sonnet-5.5';

const PROMPT = `You are an OCR engine checking an ad image. Transcribe every piece of text visible in the image EXACTLY as rendered, character by character. Preserve misspellings, missing or extra letters, capitalisation, punctuation and apostrophe style. Never correct or complete anything. If a glyph is malformed or ambiguous, write your best literal reading and mention it in "notes".

Treat text printed on the phone case or its strap (for example a "loopy" logo) separately: put it in "onProduct", not in "texts".

For each separate text block (a headline, a button label, a caption...), give one entry. A headline that wraps over several lines is ONE entry with the lines joined by a single space. Give the block's bounding box as percentages of image width and height.

Reply with JSON only, no prose:
{"texts":[{"text":"...","role":"headline|button|other","xLeftPct":0,"xRightPct":0,"yTopPct":0,"yBottomPct":0}],"onProduct":["..."],"notes":"..."}`;

export async function readText(png) {
  const jpg = await sharp(png).resize(720, 1280).jpeg({ quality: 90 }).toBuffer();
  const t0 = performance.now();
  const r = await generateText({
    model: VISION_MODEL,
    messages: [{ role: 'user', content: [{ type: 'file', data: jpg, mediaType: 'image/jpeg' }, { type: 'text', text: PROMPT }] }],
    temperature: 0,
    maxRetries: 2,
  });
  const raw = r.text.trim().replace(/^```(?:json)?/, '').replace(/```$/, '').trim();
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = { texts: [], onProduct: [], notes: 'UNPARSEABLE: ' + raw.slice(0, 300) };
  }
  return { ...parsed, ms: Math.round(performance.now() - t0), usage: r.usage };
}

const strict = (s) => s.replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const loose = (s) => strict(s).toLowerCase().replace(/[^a-z0-9% ]/g, '').replace(/\s+/g, ' ').trim();

// Did the image render `target` exactly? Strict = case and punctuation exact (curly vs
// straight apostrophes treated as equal). Loose = same words, ignoring case and punctuation.
export function matchText(ocr, target) {
  const texts = (ocr.texts || []).map((t) => t.text);
  const strictHit = texts.some((t) => strict(t) === strict(target));
  const looseHit = texts.some((t) => loose(t) === loose(target));
  const best = texts.map((t) => ({ t, d: lev(loose(t), loose(target)) })).sort((a, b) => a.d - b.d)[0];
  return { strict: strictHit, loose: looseHit, closest: best?.t ?? null, editDistance: best?.d ?? null };
}

// Text found that is neither the headline nor the CTA (hallucinated extra copy).
export function extraText(ocr, targets) {
  return (ocr.texts || []).map((t) => t.text).filter((t) => !targets.some((g) => loose(g) === loose(t) || lev(loose(g), loose(t)) <= 3));
}

// Are all text boxes inside Meta's safe band (y 14..65%, x 6..94%)? 1-point tolerance.
export function inSafeZone(ocr) {
  const boxes = ocr.texts || [];
  if (!boxes.length) return null;
  return boxes.every((b) => b.yTopPct >= 13 && b.yBottomPct <= 66 && b.xLeftPct >= 5 && b.xRightPct <= 95);
}

function lev(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return m[a.length][b.length];
}
