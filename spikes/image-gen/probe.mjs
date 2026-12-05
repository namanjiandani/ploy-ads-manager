// One-off probes for size/watermark/cost settings found in the smoke test.
import fs from 'node:fs';
import { generateImage } from 'ai';
import { refsFor, costFor, OUT } from './lib.mjs';
import { promptA, promptC } from './briefs.mjs';
const refs = await refsFor('leopard');
const probes = [
  { name: 'flux-size-1088x1920', model: 'bfl/flux-3.1-image', size: '1088x1920', prompt: { text: promptA('leopard'), images: refs } },
  { name: 'flux-noref-9x16', model: 'bfl/flux-3.1-image', aspectRatio: '9:16', prompt: promptC('leopard') },
  { name: 'seedream-nowatermark', model: 'bytedance/seedream-5.5', size: '1080x1920', providerOptions: { bytedance: { watermark: false } }, prompt: { text: promptA('leopard'), images: refs } },
];
const log = [];
await Promise.all(probes.map(async ({ name, ...p }) => {
  const t0 = performance.now();
  try {
    const r = await generateImage({ ...p, n: 1, maxRetries: 0 });
    const id = r.responses?.at(-1)?.headers?.['x-vercel-ai-gateway-generation-id'];
    fs.writeFileSync(`${OUT}/probes/${name}.${r.image.mediaType.split('/')[1]}`, r.image.uint8Array);
    const sharp = (await import('sharp')).default;
    const m = await sharp(Buffer.from(r.image.uint8Array)).metadata();
    const row = { name, w: m.width, h: m.height, ms: Math.round(performance.now() - t0), warnings: r.warnings, cost: id ? await costFor(id) : null, id };
    log.push(row); console.log(JSON.stringify(row));
  } catch (e) { log.push({ name, error: e.message }); console.log(name, 'ERR', e.message); }
}));
fs.writeFileSync(`${OUT}/probes/probes.json`, JSON.stringify(log, null, 2));
