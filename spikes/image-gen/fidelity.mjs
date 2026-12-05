// Product fidelity judge: compare each generated image with the product's packshot.
// Usage: node fidelity.mjs   (writes out/fidelity.json, skips ids already judged)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { generateText } from 'ai';
import { OUT, readResults, refsFor, pool } from './lib.mjs';
import { VISION_MODEL } from './vision.mjs';

const PROMPT = `Image 1 is the official product photo of a phone case. Image 2 is a generated ad photo that is supposed to show exactly this product.

Compare the phone case in image 2 with image 1 on:
- colorway: base colour and print colours (an inverted palette, e.g. light base with dark print when the original is dark base with light print, is WRONG)
- pattern: same kind of print and scale
- strap: the vertical grip strap on the back, its colour and the "loopy" wordmark
- camera: the camera plate shape and colour

Verdict:
- "faithful": a shopper would see the same product.
- "minor": same product with small deviations (pattern detail, logo garbled, slightly different shade).
- "wrong": a different-looking product (wrong colourway, inverted palette, wrong pattern, missing strap, or the case is not visible).

Reply with JSON only: {"verdict":"faithful|minor|wrong","colorway":true|false,"pattern":true|false,"strap":true|false,"camera":true|false,"issue":"<= 12 words"}`;

const file = path.join(OUT, 'fidelity.json');
const done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const rows = readResults().filter((r) => !r.error && ['A', 'B', 'C', 'M', 'A-edit', 'V-edit', 'V-reprompt'].includes(r.arm) && !done[r.file]);
const small = (buf) => sharp(buf).resize(720, 1280, { fit: 'inside' }).jpeg({ quality: 88 }).toBuffer();
const refCache = {};

await pool(rows, 6, async (r) => {
  refCache[r.handle] ??= small((await refsFor(r.handle, 'packshot'))[0]);
  const [ref, img] = await Promise.all([refCache[r.handle], small(fs.readFileSync(path.join(OUT, r.file)))]);
  try {
    const res = await generateText({
      model: VISION_MODEL,
      messages: [{ role: 'user', content: [
        { type: 'file', data: ref, mediaType: 'image/jpeg' },
        { type: 'file', data: img, mediaType: 'image/jpeg' },
        { type: 'text', text: PROMPT },
      ] }],
      maxRetries: 2,
    });
    const raw = res.text;
    done[r.file] = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    console.log('fid', r.file, done[r.file].verdict, done[r.file].issue);
  } catch (e) {
    console.log('ERR', r.file, e.message.slice(0, 160));
  }
  fs.writeFileSync(file, JSON.stringify(done, null, 2));
});
console.log('judged', Object.keys(done).length);
