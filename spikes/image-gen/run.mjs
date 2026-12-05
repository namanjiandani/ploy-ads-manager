// S2 runner. Usage (Node 22+):
//   node run.mjs smoke                 1 product x 6 models, arm A
//   node run.mjs main  [--budget 40]   arms A, B (2 zones), C, multi-ref
//   node run.mjs edits [--budget 40]   text edit (A), warmer edit vs re-prompt (B), B re-render timing
//   node run.mjs vision                OCR / text checks with a vision model (cheap)
// Optional: --models gpt-image-2,flux-3.1  --products leopard  --runs 3
// Resumable: a job whose output row already exists (without error) is skipped.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {
  OUT, MODELS, ZONES, PRODUCTS, SIZE_OPTS, generate, normalise, refsFor, saveWebp, appendResult, readResults, pool, credits,
} from './lib.mjs';
import { BRIEFS, promptA, promptB, promptC, promptTextEdit, promptVisualEdit, WARMER } from './briefs.mjs';
import { compositeAd } from './composite.mjs';
import { zoneStats, meanAbsDiff } from './measure.mjs';
import { readText, matchText, extraText, inSafeZone, judgeZone, VISION_MODEL } from './vision.mjs';

const args = process.argv.slice(2);
const phase = args[0];
const opt = (k, d) => {
  const i = args.indexOf('--' + k);
  return i >= 0 ? args[i + 1] : d;
};
const BUDGET = Number(opt('budget', 40));
const RUNS = Number(opt('runs', 3));
const modelFilter = opt('models');
const productFilter = opt('products');
const models = Object.keys(MODELS).filter((m) => !modelFilter || modelFilter.split(',').some((f) => MODELS[m].short === f || m === f));
const products = Object.keys(PRODUCTS).filter((h) => !productFilter || productFilter.split(',').includes(h));
const PER_MODEL_CONCURRENCY = 3;

const done = () => new Map(readResults().filter((r) => !r.error).map((r) => [r.id, r]));
const spent = () => readResults().reduce((s, r) => s + (r.cost || 0), 0);
// Pessimistic per-call guess, used only for the budget guard when cost is not yet known.
const GUESS = { 'openai/gpt-image-2.6-sunburst': 0.25, 'openai/gpt-image-2': 0.25, 'google/gemini-3-pro-image': 0.15, 'google/gemini-nano-banana-2.1': 0.06, 'bfl/flux-3.1-image': 0.4, 'bytedance/seedream-5.5': 0.04 };
let inflight = 0;

function savePrompt(key, text) {
  const f = path.join(OUT, 'prompts.json');
  const all = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  if (all[key] !== text) {
    all[key] = text;
    fs.writeFileSync(f, JSON.stringify(all, null, 2));
  }
}

async function job(spec) {
  const { id, model, handle, arm, zone, run, refsMode = 'packshot', prompt, promptKey, inputFile, compositeZones = [] } = spec;
  const short = MODELS[model].short;
  const guess = GUESS[model];
  if (spent() + inflight + guess > BUDGET) {
    console.log(`SKIP (budget ${BUDGET} reached) ${id}`);
    return;
  }
  inflight += guess;
  savePrompt(promptKey, prompt);
  const images = inputFile
    ? [await sharp(path.join(OUT, inputFile)).jpeg({ quality: 92 }).toBuffer()]
    : await refsFor(handle, refsMode);
  const base = { id, model, short, handle, arm, zone: zone || null, run, refsMode: inputFile ? 'previous-output' : refsMode, refCount: images.length, promptKey, inputFile: inputFile || null };
  try {
    const g = await generate({ model, prompt, images });
    const { img, cropped, nativeRatio } = await normalise(g.buf);
    const rel = `${short}/${handle}/${id.split('/').pop()}.webp`;
    await saveWebp(img, rel);
    const stats = {};
    for (const z of Object.keys(ZONES)) stats[z] = await zoneStats(img, ZONES[z]);
    const composites = {};
    for (const z of compositeZones) {
      const c = await compositeAd(img, ZONES[z], BRIEFS[handle]);
      composites[z] = { file: await saveWebp(c.png, rel.replace('.webp', `.comp-${z}.webp`)), ms: c.ms, treatment: c.treatment };
    }
    const row = {
      ...base, file: rel, native: nativeRatio, nativeMediaType: g.mediaType, cropped, latencyMs: g.latencyMs, cost: g.cost, generationId: g.generationId,
      warnings: g.warnings, zoneStats: stats, composites, sizeOpts: SIZE_OPTS[model],
    };
    appendResult(row);
    const w = g.warnings.length ? ` WARNINGS=${JSON.stringify(g.warnings)}` : '';
    console.log(`ok ${id} ${nativeRatio}${cropped ? ' (cropped)' : ''} ${(g.latencyMs / 1000).toFixed(1)}s $${g.cost ?? '?'}${w}`);
  } catch (e) {
    const msg = String(e?.message || e).slice(0, 600);
    appendResult({ ...base, error: msg, cause: String(e?.cause?.message || e?.responseBody || '').slice(0, 600) });
    console.log(`ERR ${id}: ${msg}`);
  } finally {
    inflight -= guess;
  }
}

async function runJobs(specs) {
  const have = done();
  const todo = specs.filter((s) => !have.has(s.id));
  console.log(`${todo.length} jobs (${specs.length - todo.length} already done). Spent so far: $${spent().toFixed(3)}. Budget $${BUDGET}.`);
  const byModel = Object.groupBy(todo, (s) => s.model);
  const before = await credits();
  await Promise.all(Object.values(byModel).map((list) => pool(list, PER_MODEL_CONCURRENCY, job)));
  await new Promise((r) => setTimeout(r, 20000)); // let billing settle
  const after = await credits();
  console.log('credits before', JSON.stringify(before), 'after', JSON.stringify(after));
  console.log(`Spent total (sum of per-image cost): $${spent().toFixed(3)}`);
}

const idOf = (model, handle, name) => `${MODELS[model].short}/${handle}/${name}`;

if (phase === 'smoke') {
  const specs = models.map((model) => ({
    id: idOf(model, 'leopard', 'smoke-A'), model, handle: 'leopard', arm: 'A', run: 'smoke', prompt: promptA('leopard'), promptKey: 'A:leopard',
  }));
  await runJobs(specs);
} else if (phase === 'main') {
  const specs = [];
  for (const model of models)
    for (const handle of products) {
      for (let r = 1; r <= RUNS; r++) specs.push({ id: idOf(model, handle, `A-r${r}`), model, handle, arm: 'A', run: r, prompt: promptA(handle), promptKey: `A:${handle}` });
      for (const zone of Object.keys(ZONES))
        for (let r = 1; r <= RUNS; r++)
          specs.push({ id: idOf(model, handle, `B-${zone}-r${r}`), model, handle, arm: 'B', zone, run: r, prompt: promptB(handle, zone), promptKey: `B:${handle}:${zone}`, compositeZones: [zone] });
      for (let r = 1; r <= 2; r++)
        specs.push({ id: idOf(model, handle, `C-r${r}`), model, handle, arm: 'C', run: r, prompt: promptC(handle), promptKey: `C:${handle}`, compositeZones: Object.keys(ZONES) });
      for (let r = 1; r <= 2; r++)
        specs.push({ id: idOf(model, handle, `M-upper-r${r}`), model, handle, arm: 'M', zone: 'upper', run: r, refsMode: 'multi', prompt: promptB(handle, 'upper'), promptKey: `B:${handle}:upper`, compositeZones: ['upper'] });
    }
  await runJobs(specs);
} else if (phase === 'edits') {
  const have = done();
  const specs = [];
  for (const model of models)
    for (const handle of products) {
      const a = have.get(idOf(model, handle, 'A-r1'));
      const b = have.get(idOf(model, handle, 'B-upper-r1'));
      if (a) specs.push({ id: idOf(model, handle, 'A-r1-textedit'), model, handle, arm: 'A-edit', run: 1, inputFile: a.file, prompt: promptTextEdit(handle), promptKey: `A-edit:${handle}` });
      if (b) {
        specs.push({ id: idOf(model, handle, 'V-edit'), model, handle, arm: 'V-edit', zone: 'upper', run: 1, inputFile: b.file, prompt: promptVisualEdit(), promptKey: 'V-edit', compositeZones: ['upper'] });
        specs.push({ id: idOf(model, handle, 'V-reprompt'), model, handle, arm: 'V-reprompt', zone: 'upper', run: 1, prompt: promptB(handle, 'upper', WARMER), promptKey: `V-reprompt:${handle}`, compositeZones: ['upper'] });
      }
    }
  await runJobs(specs);
  // B text edit: re-composite with a new headline over the unchanged image. No model call.
  const rows = readResults();
  for (const model of models)
    for (const handle of products) {
      const b = have.get(idOf(model, handle, 'B-upper-r1'));
      const id = idOf(model, handle, 'B-upper-r1-textedit');
      if (!b || rows.some((r) => r.id === id)) continue;
      const png = await sharp(path.join(OUT, b.file)).png().toBuffer();
      const c = await compositeAd(png, ZONES.upper, { headline: BRIEFS[handle].editHeadline, cta: BRIEFS[handle].cta });
      const file = await saveWebp(c.png, b.file.replace('.webp', '.comp-upper-textedit.webp'));
      appendResult({ id, model, short: MODELS[model].short, handle, arm: 'B-edit', zone: 'upper', run: 1, inputFile: b.file, file, latencyMs: c.ms, cost: 0, composites: {}, treatment: c.treatment });
      console.log(`ok ${id} re-render ${c.ms} ms`);
    }
  // Change measures for the model edits.
  const rows2 = readResults();
  const measures = [];
  for (const r of rows2.filter((x) => !x.error && ['A-edit', 'V-edit'].includes(x.arm))) {
    const a = await sharp(path.join(OUT, r.inputFile)).png().toBuffer();
    const b = await sharp(path.join(OUT, r.file)).png().toBuffer();
    const whole = await meanAbsDiff(a, b);
    const outsideHeadline = await meanAbsDiff(a, b, [ZONES.upper.y, ZONES.upper.y + ZONES.upper.h]);
    measures.push({ id: r.id, whole, outsideHeadline, warmth: await warmthDelta(a, b) });
  }
  // Re-prompt vs the original B: how different is a fresh image?
  for (const r of rows2.filter((x) => !x.error && x.arm === 'V-reprompt')) {
    const orig = have.get(idOf(r.model, r.handle, 'B-upper-r1'));
    if (!orig) continue;
    const a = await sharp(path.join(OUT, orig.file)).png().toBuffer();
    const b = await sharp(path.join(OUT, r.file)).png().toBuffer();
    measures.push({ id: r.id, whole: await meanAbsDiff(a, b), outsideHeadline: await meanAbsDiff(a, b, [ZONES.upper.y, ZONES.upper.y + ZONES.upper.h]), warmth: await warmthDelta(a, b) });
  }
  fs.writeFileSync(path.join(OUT, 'edit-measures.json'), JSON.stringify(measures, null, 2));
  console.log(`wrote edit-measures.json (${measures.length})`);
} else if (phase === 'vision') {
  const vf = path.join(OUT, 'vision.json');
  const vision = fs.existsSync(vf) ? JSON.parse(fs.readFileSync(vf, 'utf8')) : {};
  const rows = readResults().filter((r) => !r.error && r.file && !vision[r.file] && r.arm !== 'B-edit');
  console.log(`${rows.length} images to check with ${VISION_MODEL}`);
  await pool(rows, 6, async (r) => {
    try {
      const png = await sharp(path.join(OUT, r.file)).png().toBuffer();
      const ocr = await readText(png);
      const b = BRIEFS[r.handle];
      const headline = r.arm === 'A-edit' ? b.editHeadline : b.headline;
      vision[r.file] = {
        ocr,
        headline: matchText(ocr, headline),
        cta: matchText(ocr, b.cta),
        extra: extraText(ocr, [headline, b.cta]),
        inSafeZone: inSafeZone(ocr),
        anyText: (ocr.texts || []).length > 0,
      };
      fs.writeFileSync(vf, JSON.stringify(vision, null, 2));
      console.log(`vision ${r.file}: H=${vision[r.file].headline.strict} C=${vision[r.file].cta.strict} texts=${(ocr.texts || []).length}`);
    } catch (e) {
      console.log(`vision ERR ${r.file}: ${e.message}`);
    }
  });
} else if (phase === 'zones') {
  // Vision-model judgement of every reserved/overlay zone (B, C both zones, M, V).
  const zf = path.join(OUT, 'zone-judge.json');
  const judged = fs.existsSync(zf) ? JSON.parse(fs.readFileSync(zf, 'utf8')) : {};
  const tasks = [];
  for (const r of readResults().filter((x) => !x.error && ['B', 'C', 'M', 'V-edit', 'V-reprompt'].includes(x.arm))) {
    const zs = r.arm === 'C' ? Object.keys(ZONES) : [r.zone];
    for (const z of zs) if (!judged[`${r.file}#${z}`]) tasks.push({ r, z });
  }
  console.log(`${tasks.length} zones to judge`);
  await pool(tasks, 6, async ({ r, z }) => {
    try {
      const png = await sharp(path.join(OUT, r.file)).png().toBuffer();
      judged[`${r.file}#${z}`] = await judgeZone(png, ZONES[z], 1080, 1920);
      fs.writeFileSync(zf, JSON.stringify(judged, null, 1));
      console.log(`zone ${r.id} ${z}: ${judged[`${r.file}#${z}`].zone}`);
    } catch (e) {
      console.log(`zone ERR ${r.id}: ${e.message}`);
    }
  });
} else {
  console.log('phase must be smoke | main | edits | vision | zones');
}

async function warmthDelta(a, b) {
  const m = async (p) => {
    const { channels } = await sharp(p).stats();
    return channels[0].mean - channels[2].mean; // R minus B
  };
  return +((await m(b)) - (await m(a))).toFixed(1);
}
