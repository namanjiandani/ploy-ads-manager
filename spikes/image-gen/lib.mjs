// Shared helpers for the S2 image-gen spike (#2). Throwaway code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { generateImage, generateText, gateway } from 'ai';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, 'out');
export const RESULTS = path.join(OUT, 'results.jsonl');
fs.mkdirSync(OUT, { recursive: true });

// --- env: read keys from the repo's .env.local (never printed, never committed)
function loadEnv() {
  const candidates = [path.join(HERE, '../../.env.local')];
  for (const f of candidates) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  }
  if (!process.env.AI_GATEWAY_API_KEY) throw new Error('AI_GATEWAY_API_KEY missing from .env.local');
}
loadEnv();

// --- canvas geometry. Everything is normalised to 1080x1920 (Meta's recommended 9:16 size).
export const W = 1080;
export const H = 1920;
// Meta Ads Guide, Instagram Stories and Reels image specs (read 2026-12-04):
// keep ~14% top, ~35% bottom, ~6% each side free of text, logos and key elements.
export const SAFE = { top: Math.round(0.14 * H), bottom: Math.round(0.65 * H), left: Math.round(0.06 * W), right: Math.round(0.94 * W) };
// Reserved copy zones for arm B. Both sit inside the safe band (y 14%..65%).
export const ZONES = {
  upper: { x: SAFE.left, y: SAFE.top, w: SAFE.right - SAFE.left, h: Math.round(0.40 * H) - SAFE.top, label: 'upper (14-40% of height)' },
  mid: { x: SAFE.left, y: Math.round(0.40 * H), w: SAFE.right - SAFE.left, h: SAFE.bottom - Math.round(0.40 * H), label: 'middle (40-65% of height)' },
};

// --- models. Ids verified in the live catalog (GET /v1/models) on 2026-12-04.
export const MODELS = {
  'openai/gpt-image-2.6-sunburst': { kind: 'image', short: 'gpt-2.6-sunburst' },
  'openai/gpt-image-2': { kind: 'image', short: 'gpt-image-2' },
  'google/gemini-3-pro-image': { kind: 'language', short: 'gemini-3-pro' },
  'google/gemini-nano-banana-2.1': { kind: 'language', short: 'nano-banana-2.1' },
  'bfl/flux-3.1-image': { kind: 'image', short: 'flux-3.1' },
  'bytedance/seedream-5.5': { kind: 'image', short: 'seedream-5.5' },
};
// Per-model size settings, confirmed by the smoke test and out/probes/ (2026-12-05):
// - flux-3.1 with aspectRatio '9:16' returns 750x1333; size '1088x1920' is honoured.
// - seedream-5.5 stamps an "AI generated" mark unless bytedance.watermark is false.
// - gpt-image-2 / 2.6 accept the custom 1088x1920 size; Gemini returns 1536x2752 at 2K.
export const SIZE_OPTS = {
  'openai/gpt-image-2.6-sunburst': { size: '1088x1920', providerOptions: { openai: { quality: 'high' } } },
  'openai/gpt-image-2': { size: '1088x1920', providerOptions: { openai: { quality: 'high' } } },
  'google/gemini-3-pro-image': { providerOptions: { google: { imageConfig: { aspectRatio: '9:16', imageSize: '2K' } } } },
  'google/gemini-nano-banana-2.1': { providerOptions: { google: { imageConfig: { aspectRatio: '9:16', imageSize: '2K' } } } },
  'bfl/flux-3.1-image': { size: '1088x1920' },
  'bytedance/seedream-5.5': { size: '1080x1920', providerOptions: { bytedance: { watermark: false } } },
};

// --- products and brand basics from S1 (spikes/extraction/out/spike2-products.json)
export const S1 = JSON.parse(fs.readFileSync(path.join(HERE, '../extraction/out/spike2-products.json'), 'utf8'));
export const BRAND = S1.brand;
export const PRODUCTS = Object.fromEntries(S1.products.map((p) => [p.handle, p]));

// --- reference images: download once, drop GIFs, cache under out/refs/
const REFS = path.join(OUT, 'refs');
fs.mkdirSync(REFS, { recursive: true });
export async function loadRef(url) {
  const clean = url.split('?')[0];
  if (/\.gif$/i.test(clean)) return null; // S1: 22% of catalog images are GIFs; models get stills only
  const file = path.join(REFS, path.basename(clean).replace(/\.[a-z]+$/i, '') + '.jpg');
  if (!fs.existsSync(file)) {
    // Cap the long side at 2048 via the Shopify CDN (it only downsizes), then re-encode as JPEG.
    const u = new URL(url);
    u.searchParams.set('width', '2048');
    const res = await fetch(u);
    if (!res.ok) throw new Error(`ref fetch ${res.status} ${url}`);
    const type = res.headers.get('content-type') || '';
    if (type.includes('gif')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    await sharp(buf).flatten({ background: '#ffffff' }).jpeg({ quality: 92 }).toFile(file);
  }
  return fs.readFileSync(file);
}
export async function refsFor(handle, mode = 'packshot') {
  const p = PRODUCTS[handle];
  const urls = mode === 'multi' ? [p.packshot, ...p.lifestyle] : [p.packshot];
  const out = [];
  for (const u of urls) {
    const b = await loadRef(u);
    if (b) out.push(b);
  }
  return out;
}

// --- one generation call, any model. Returns raw bytes + timing + warnings + cost.
export async function generate({ model, prompt, images = [], abortMs = 300_000 }) {
  const cfg = MODELS[model];
  const opts = SIZE_OPTS[model] || {};
  const t0 = performance.now();
  let buf, mediaType, warnings, providerMetadata, response;
  if (cfg.kind === 'image') {
    const r = await generateImage({
      model,
      prompt: images.length ? { text: prompt, images } : prompt,
      ...opts,
      n: 1,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(abortMs),
    });
    buf = Buffer.from(r.image.uint8Array);
    mediaType = r.image.mediaType;
    warnings = r.warnings;
    providerMetadata = r.providerMetadata;
    response = r.responses?.at(-1);
  } else {
    const content = [
      ...images.map((img) => ({ type: 'file', data: img, mediaType: 'image/jpeg' })),
      { type: 'text', text: prompt },
    ];
    const r = await generateText({
      model,
      messages: [{ role: 'user', content }],
      providerOptions: opts.providerOptions,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(abortMs),
    });
    const f = r.files.find((x) => x.mediaType?.startsWith('image/'));
    if (!f) throw new Error(`no image in response. text: ${String(r.text).slice(0, 300)}`);
    buf = Buffer.from(f.uint8Array);
    mediaType = f.mediaType;
    warnings = r.warnings;
    providerMetadata = r.providerMetadata;
    response = r.response;
  }
  const latencyMs = Math.round(performance.now() - t0);
  const meta = await sharp(buf).metadata();
  const gw = providerMetadata?.gateway || {};
  let cost = num(gw.cost) ?? num(gw.marketCost);
  const generationId = gw.generationId || response?.headers?.['x-vercel-ai-gateway-generation-id'] || response?.id;
  if (cost == null && generationId) cost = await costFor(generationId);
  return { buf, mediaType, width: meta.width, height: meta.height, latencyMs, warnings: warnings || [], providerMetadata, cost, generationId };
}
const num = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
export async function costFor(id) {
  // Generation info can lag a few seconds behind the response.
  for (let i = 0; i < 4; i++) {
    try {
      const info = await gateway.getGenerationInfo({ id });
      if (info?.totalCost != null) return Number(info.totalCost);
    } catch {}
    await new Promise((r) => setTimeout(r, 2500));
  }
  return null;
}
export async function credits() {
  try {
    return await gateway.getCredits();
  } catch (e) {
    return { error: String(e.message || e) };
  }
}

// --- normalise any output to 1080x1920. Non-9:16 outputs are centre-cropped (recorded).
export async function normalise(buf) {
  const m = await sharp(buf).metadata();
  const ratio = m.width / m.height;
  const target = W / H;
  const cropped = Math.abs(ratio - target) > 0.01;
  const img = await sharp(buf).resize(W, H, { fit: 'cover', position: 'centre' }).removeAlpha().png().toBuffer();
  return { img, cropped, nativeRatio: `${m.width}x${m.height}` };
}

export async function saveWebp(buf, rel, quality = 88) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(buf).webp({ quality }).toFile(file);
  return rel;
}

export function appendResult(row) {
  fs.appendFileSync(RESULTS, JSON.stringify({ ts: new Date().toISOString(), ...row }) + '\n');
}
export function readResults(file = RESULTS) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

// Small promise pool.
export async function pool(items, limit, fn) {
  const results = [];
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}
