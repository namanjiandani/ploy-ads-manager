// Isolated cost check: one call per model, nothing else running, credit balance before/after.
// Run only when no other spike phase is running. Usage: node cost-check.mjs gpt-2.6-sunburst,gemini-3-pro
import fs from 'node:fs';
import path from 'node:path';
import { MODELS, OUT, generate, refsFor, credits } from './lib.mjs';
import { promptB } from './briefs.mjs';

const wanted = (process.argv[2] || '').split(',');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
for (const [model, cfg] of Object.entries(MODELS)) {
  if (!wanted.includes(cfg.short)) continue;
  const before = Number((await credits()).totalUsed);
  const g = await generate({ model, prompt: promptB('matcha-green', 'upper'), images: await refsFor('matcha-green') });
  await sleep(45000); // let billing settle
  const after = Number((await credits()).totalUsed);
  const row = { model, billedDelta: +(after - before).toFixed(6), generationInfoCost: g.cost, latencyMs: g.latencyMs };
  log.push(row);
  console.log(JSON.stringify(row));
}
fs.writeFileSync(path.join(OUT, 'cost-check.json'), JSON.stringify(log, null, 2));
