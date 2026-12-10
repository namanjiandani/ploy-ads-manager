// Shared helpers for the hybrid-ads spike (#264). Throwaway code: nothing here
// is imported from or into the app.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { generateImage, gateway } from 'ai';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, 'out');
export const CACHE = path.join(HERE, '.cache'); // gitignored downloads
export const LOG = path.join(OUT, 'calls.jsonl');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

// Keys from the repo's .env.local (never printed, never committed).
for (const line of fs.readFileSync(path.join(HERE, '../../.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
if (!process.env.AI_GATEWAY_API_KEY) throw new Error('AI_GATEWAY_API_KEY missing from .env.local');

export const W = 1080;
export const H = 1920;
// Today's image model (src/lib/config.ts IMAGE_MODELS), same settings.
export const SUNBURST = 'openai/gpt-image-2.6-sunburst';
export const SUNBURST_OPTS = { size: '1088x1920', providerOptions: { openai: { quality: 'high' } } };

/** Download once into .cache/ and return the bytes. */
export async function fetchCached(url, name) {
  const file = path.join(CACHE, name);
  if (!fs.existsSync(file)) {
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return fs.readFileSync(file);
}

/**
 * One image call through the Gateway. `images` are input pictures (edit or
 * reference). Logs model, step, latency and cost to out/calls.jsonl.
 */
export async function image({ step, model = SUNBURST, prompt, images = [], opts = SUNBURST_OPTS, tag }) {
  const t0 = performance.now();
  const r = await generateImage({
    model,
    prompt: images.length ? { text: prompt, images } : prompt,
    ...opts,
    n: 1,
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(300_000),
  });
  const ms = Math.round(performance.now() - t0);
  const gw = r.providerMetadata?.gateway || {};
  let cost = num(gw.cost) ?? num(gw.marketCost);
  const id = gw.generationId || r.responses?.at(-1)?.headers?.['x-vercel-ai-gateway-generation-id'];
  if (cost == null && id) cost = await costFor(id);
  const buf = Buffer.from(r.image.uint8Array);
  const row = { ts: new Date().toISOString(), step, tag, model, ms, cost, warnings: r.warnings?.length ? r.warnings : undefined };
  fs.appendFileSync(LOG, JSON.stringify(row) + '\n');
  console.log(`  ${step} ${tag ?? ''} ${model} ${(ms / 1000).toFixed(1)}s $${cost ?? '?'}`);
  return { buf, ms, cost };
}
const num = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
async function costFor(id) {
  for (let i = 0; i < 4; i++) {
    try {
      const info = await gateway.getGenerationInfo({ id });
      if (info?.totalCost != null) return Number(info.totalCost);
    } catch {}
    await new Promise((r) => setTimeout(r, 2500));
  }
  return null;
}

export function readLog() {
  if (!fs.existsSync(LOG)) return [];
  return fs.readFileSync(LOG, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

/** Any image to exactly 1080x1920 (cover crop), PNG. */
export async function to916(buf) {
  return sharp(buf).resize(W, H, { fit: 'cover', position: 'centre' }).removeAlpha().png().toBuffer();
}

export async function saveJpg(buf, rel, quality = 86) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(buf).flatten({ background: '#ffffff' }).jpeg({ quality, mozjpeg: true }).toFile(file);
  return file;
}
export function savePng(buf, rel) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return file;
}

export async function pool(items, limit, fn) {
  const results = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        try {
          results[idx] = await fn(items[idx], idx);
        } catch (e) {
          console.error(`  FAILED ${JSON.stringify(items[idx]).slice(0, 80)}: ${e.message}`);
          results[idx] = { error: e.message };
        }
      }
    }),
  );
  return results;
}
