// Track 5: art direction (art_direction@1 + image_generate@4), dispatched
// from evals/run.ts. No database; the app's real art-direction, prompt,
// image and OCR code.
//
//   pnpm eval art-bakeoff [--models a,b] [--runs 3]
//     art_direction@1 on the 8 products' frozen briefs, each model with no
//     fallback: code-check pass, first pass, archetype diversity, latency, cost.
//   pnpm eval art-images --plans <art-bakeoff.jsonl> [--plan-model <id>] [--concurrency 8]
//     each of the 24 briefs drawn twice with Sunburst: image_generate@3
//     (control) and the plan + image_generate@4. Writes both runs (.jsonl,
//     .md, a summary row each), one contact sheet, and the blind label set
//     for `pnpm eval:label images` (evals/images/label-set/).
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { draftArtDirection, type ArtDirectionRun } from "@/lib/briefs/art-direction";
import { archetypeDiversity, type ArtDirectionPlan } from "@/lib/briefs/art-direction-rules";
import { MODELS } from "@/lib/config";
import type { ImageModelId } from "@/lib/jobs/image";
import { gitSha } from "../lib/git";
import { appendSummaryRow, percentile } from "../lib/summary";
import { artCases, artProducts, type ArtProduct } from "./art-cases";
import { shuffle, type LabelSet } from "./labels";
import { bestOf, contactSheet, fmt, imageReport, metrics, SUMMARY_COLUMNS, SUMMARY_INTRO, SUMMARY_SECTION, summaryRow } from "./report";
import { pool, promptId, runOne, spent, type CaseResult } from "./suite";

const OUT = join(process.cwd(), "evals", "out");
const LABEL_DIR = join(process.cwd(), "evals", "images", "label-set");
/** Owner's cap for this experiment's images (Track 5). */
const CAP_USD = 4;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

// --- Bake-off --------------------------------------------------------------------

type BakeoffLine = {
  product: string;
  model: string;
  run: number;
  ok: boolean;
  firstOk: boolean;
  firstProblems: string[];
  finalProblems: string[];
  /** Distinct archetypes in the kept plans (the first answer's when none are kept). */
  diversity: number;
  archetypes: string[];
  repaired: boolean;
  ms: number;
  cost: number | null;
  plans: ArtDirectionPlan[] | null;
  error?: string;
};

function input(p: ArtProduct) {
  return {
    brand: { name: p.kit.name, imageryStyle: p.kit.imageryStyle, voiceAdjectives: p.kit.voiceAdjectives, colors: p.kit.colors as Record<string, string> },
    product: p.product,
    briefs: p.briefs.map((b) => ({ angle: b.angle, headline: b.headline, scene: b.scene })),
    placement: "website" as const,
    rules: p.rules,
  };
}

export async function artBakeoffMain() {
  const models = (arg("models") ?? "anthropic/claude-haiku-5.5,anthropic/claude-sonnet-5.5").split(",");
  const runs = Number(arg("runs") ?? 3);
  const products = artProducts();
  const date = new Date().toISOString().slice(0, 10);
  const sha = gitSha(["src/lib/briefs"]);
  const jobs = models.flatMap((model) => products.flatMap((p) => Array.from({ length: runs }, (_, r) => ({ model, p, run: r + 1 }))));
  console.log(`art_direction@1 bake-off: ${models.join(" vs ")}, ${products.length} products x ${runs} runs.`);
  const lines = await pool(jobs, 6, async ({ model, p, run }): Promise<BakeoffLine> => {
    const t = Date.now();
    try {
      const r: ArtDirectionRun = await draftArtDirection(input(p), { model, noFallback: true, quiet: true });
      const kept = r.plans ?? r.firstPlans;
      const cost = r.calls.every((c) => c.costUsd === null) ? null : r.calls.reduce((s, c) => s + (c.costUsd ?? 0), 0);
      const line: BakeoffLine = {
        product: p.id,
        model,
        run,
        ok: !!r.plans,
        firstOk: r.firstProblems.length === 0,
        firstProblems: r.firstProblems,
        finalProblems: r.finalProblems,
        diversity: archetypeDiversity(kept),
        archetypes: kept.map((x) => x.archetype),
        repaired: r.calls.length > 1,
        ms: Date.now() - t,
        cost,
        plans: r.plans,
      };
      console.log(`${line.ok ? "PASS" : "FAIL"} ${model.split("/").pop()} ${p.id} #${run} ${line.firstOk ? "" : `(repaired: ${r.firstProblems.length} problems) `}${line.archetypes.join(", ")} ${(line.ms / 1000).toFixed(1)} s`);
      return line;
    } catch (error) {
      const msg = error instanceof Error ? error.message.slice(0, 300) : String(error);
      console.log(`ERROR ${model.split("/").pop()} ${p.id} #${run}: ${msg}`);
      if (/\b402\b/.test(msg)) throw new Error(`Gateway 402 (out of credit): stopping. ${msg}`);
      return { product: p.id, model, run, ok: false, firstOk: false, firstProblems: [], finalProblems: [msg], diversity: 0, archetypes: [], repaired: false, ms: Date.now() - t, cost: null, plans: null, error: msg };
    }
  });
  const md = bakeoffReport(lines, models, `# art_direction@1 bake-off: ${date}, commit \`${sha}\`\n\n${products.length} products (Track 5's frozen briefs@3 set, website placement) x ${runs} runs per model, no fallback. A run passes when the plans it ships (after at most one repair) pass every code check: 3 plans in the briefs' order, at least 2 archetypes, a kit colour or "natural", props with no text or brands, a frame share and position that keep the website text zones clear.`);
  console.log("\n" + md);
  const base = join(OUT, `${date}-art-direction-bakeoff-${sha}`);
  writeFileSync(`${base}.jsonl`, lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
  writeFileSync(`${base}.md`, md);
  console.log(`Wrote ${base}.jsonl and .md`);
}

function bakeoffReport(lines: BakeoffLine[], models: string[], head: string): string {
  const rows = models.map((model) => {
    const ls = lines.filter((l) => l.model === model);
    const ms = ls.map((l) => l.ms).sort((a, b) => a - b);
    const costs = ls.filter((l) => l.cost !== null);
    const r = (xs: boolean[]) => ({ n: xs.filter(Boolean).length, d: xs.length });
    const failRate = ls.length ? ls.filter((l) => !l.ok).length / ls.length : 0;
    return `| \`${model}\` | ${fmt(r(ls.map((l) => l.ok)))} | ${fmt(r(ls.map((l) => l.firstOk)))} | ${(100 * failRate).toFixed(1)}% | ${(ls.reduce((s, l) => s + l.diversity, 0) / Math.max(1, ls.length)).toFixed(2)} | ${fmt(r(ls.map((l) => l.diversity >= 3)))} | ${(percentile(ms, 0.5) / 1000).toFixed(1)} / ${(percentile(ms, 0.9) / 1000).toFixed(1)} s | ${costs.length ? `$${(costs.reduce((s, l) => s + (l.cost ?? 0), 0) / costs.length).toFixed(4)}` : "n/a"} | ${ls.filter((l) => l.error).length} |`;
  });
  const problems = lines
    .filter((l) => l.firstProblems.length || l.error)
    .map((l) => `- \`${l.model.split("/").pop()}\` ${l.product} #${l.run}${l.ok ? " (fixed by the repair)" : " **(still failing)**"}: ${(l.error ? [l.error] : l.firstProblems).join(" · ")}`);
  const archetypes = new Map<string, number>();
  for (const l of lines) for (const a of l.archetypes) archetypes.set(`${l.model.split("/").pop()} ${a}`, (archetypes.get(`${l.model.split("/").pop()} ${a}`) ?? 0) + 1);
  return [
    head,
    "",
    "| Model | Pass (shipped plans) | First pass | Fails code checks | Archetypes per product (of 3) | All 3 different | Latency p50 / p90 (incl. repair) | Cost per product | Errors |",
    "|---|---|---|---|---|---|---|---|---|",
    ...rows,
    "",
    "## Archetype use",
    "",
    [...archetypes.entries()].sort().map(([k, n]) => `- ${k}: ${n}`).join("\n"),
    "",
    "## First-answer problems",
    "",
    problems.length ? problems.join("\n") : "(none)",
    "",
  ].join("\n");
}

// --- Images: control vs art direction --------------------------------------------

/** Each product's plans from a bake-off file: the plan model's first run that passed. */
function plansFrom(path: string, model: string): Map<string, ArtDirectionPlan[]> {
  const lines = readFileSync(path, "utf8").trim().split("\n").map((l) => JSON.parse(l) as BakeoffLine);
  const out = new Map<string, ArtDirectionPlan[]>();
  for (const l of lines.filter((x) => x.model === model && x.ok && x.plans).sort((a, b) => a.run - b.run)) {
    if (!out.has(l.product)) out.set(l.product, l.plans!);
  }
  return out;
}

export async function artImagesMain() {
  const plansPath = arg("plans");
  if (!plansPath) {
    console.error("Usage: pnpm eval art-images --plans <art-direction-bakeoff.jsonl> [--plan-model <id>] [--concurrency 8]");
    process.exit(1);
  }
  const planModel = arg("plan-model") ?? MODELS.artDirection;
  const plans = plansFrom(plansPath, planModel);
  const model = MODELS.imageGenerate as ImageModelId;
  const sha = gitSha(["src/lib/jobs", "src/lib/briefs", "src/lib/placement.ts"]);
  const date = new Date().toISOString().slice(0, 10);
  const control = artCases();
  const art = artCases(plans);
  const missing = artProducts().filter((p) => !plans.has(p.id)).map((p) => p.id);
  if (missing.length) console.log(`No passing plan for ${missing.join(", ")}: their art arm draws with image_generate@3.`);
  const arms = [
    { key: "control", runId: `${date}-images-${sha}-sunburst-art-control`, cases: control },
    { key: "art", runId: `${date}-images-${sha}-sunburst-art-direction`, cases: art },
  ] as const;
  console.log(`Control prompt id ${promptId()} (image_generate@3 is \`fa49c3590e\`). Image spend so far $${spent().toFixed(2)}, cap $${CAP_USD}.`);
  const started = Date.now();
  const tasks = arms.flatMap((arm) => arm.cases.map((c) => ({ arm, c })));
  const results = await pool(tasks, Number(arg("concurrency") ?? 8), async ({ arm, c }) => {
    const r = await runOne(c, { model, runId: arm.runId, concurrency: 1, log: () => {}, capUsd: CAP_USD }, new Map());
    const a = bestOf(r);
    console.log(`${r.finalPass ? "PASS" : "FAIL"} ${arm.key.padEnd(7)} ${c.id} ${r.attempts.length} image(s)${a?.ocr ? ` ${a.ocr.problems.join("; ")}` : ""}${r.error ? ` error: ${r.error}` : ""} (spent $${spent().toFixed(2)})`);
    if (r.attempts.some((x) => x.error && /\b402\b/.test(x.error))) console.log("Gateway 402: out of credit. Stop and report.");
    return { arm: arm.key, r };
  });
  const seconds = Math.round((Date.now() - started) / 1000);
  const byArm = (k: string) => results.filter((x) => x.arm === k).map((x) => x.r);

  mkdirSync(OUT, { recursive: true });
  const rows: Record<string, string[]> = {};
  for (const arm of arms) {
    const rs = byArm(arm.key);
    const prompt = arm.key === "art" ? `art_direction@1 (${planModel.split("/").pop()}) + image_generate@4` : "image_generate@3";
    const row = summaryRow(rs, { date, sha, model, prompt, scope: `Track 5 ${arm.key === "art" ? "art direction" : "control"}: 24 website briefs, 8 products` });
    rows[arm.key] = row;
    const base = join(OUT, arm.runId);
    writeFileSync(`${base}.jsonl`, rs.map((r) => JSON.stringify(r)).join("\n") + "\n");
    writeFileSync(`${base}.md`, imageReport(rs, row, seconds, `Contact sheet (both arms): \`evals/out/${date}-images-${sha}-art-direction-compare.html\`.`));
    appendSummaryRow({ section: SUMMARY_SECTION, intro: SUMMARY_INTRO, columns: SUMMARY_COLUMNS, row });
  }
  const sheet = join(OUT, `${date}-images-${sha}-art-direction-compare.html`);
  const sheetCases = art.map((c) => ({ ...c, note: c.artDirection ? planNote(c.artDirection) : `${c.note} (no plan: drawn with @3)` }));
  writeFileSync(
    sheet,
    await contactSheet(
      "Track 5: image_generate@3 vs art_direction@1 + image_generate@4",
      `24 website briefs (8 products, frozen briefs@3), Sunburst, 1 run per case, commit ${sha}, ${date}. Left: control. Right: with the art-direction plan (its archetype is under the case id). Labels, not this sheet, decide (pnpm eval:label images).`,
      [
        { label: "control: image_generate@3", results: byArm("control") },
        { label: "art_direction@1 + image_generate@4", results: byArm("art") },
      ],
      sheetCases,
    ),
  );
  const labelSet = await buildLabelSet(byArm("control"), byArm("art"), `${date}-${sha}`);
  const md = experimentReport(byArm("control"), byArm("art"), plans, seconds, sheet, labelSet);
  writeFileSync(join(OUT, `${date}-images-${sha}-art-direction-results.md`), md);
  console.log("\n" + md);
}

function planNote(p: ArtDirectionPlan): string {
  return `${p.angle}: ${p.archetype}, ${p.camera.distance} ${p.camera.angle}, ${p.product.frame_share}% ${p.product.position}, type ${p.type_plan}, lead ${p.palette_lead}. ${p.scene ?? ""}`;
}

function experimentReport(control: CaseResult[], art: CaseResult[], plans: Map<string, ArtDirectionPlan[]>, seconds: number, sheet: string, set: LabelSet): string {
  const c = metrics(control);
  const a = metrics(art);
  const products = artProducts();
  const diversity = products.map((p) => {
    const ps = plans.get(p.id);
    return `| ${p.id} | ${ps ? ps.map((x) => `${x.angle} → ${x.archetype}`).join("; ") : "(no plan)"} | ${ps ? archetypeDiversity(ps) : "–"} |`;
  });
  return [
    `# Track 5 experiment: control vs art direction`,
    "",
    `24 briefs x 2 arms, Sunburst, ${seconds}s wall. Contact sheet: \`${sheet.replace(process.cwd() + "/", "")}\`. Blind label set: ${set.pairs.length} pairs and ${set.sets.length} sets in \`evals/images/label-set/\` (\`pnpm eval:label images\`).`,
    "",
    "| Arm | Pass | First pass | Headline | CTA | Price | Band | No extra text | Retried | Image p50 | Spend (images + OCR) |",
    "|---|---|---|---|---|---|---|---|---|---|---|",
    `| control (image_generate@3) | ${fmt(c.pass)} | ${fmt(c.firstPass)} | ${fmt(c.headline)} | ${fmt(c.cta)} | ${fmt(c.price)} | ${fmt(c.band)} | ${fmt(c.noExtra)} | ${fmt(c.retried)} | ${(c.p50 / 1000).toFixed(1)} s | $${c.imageCost.toFixed(2)} + $${c.ocrCost.toFixed(2)} |`,
    `| art_direction@1 + image_generate@4 | ${fmt(a.pass)} | ${fmt(a.firstPass)} | ${fmt(a.headline)} | ${fmt(a.cta)} | ${fmt(a.price)} | ${fmt(a.band)} | ${fmt(a.noExtra)} | ${fmt(a.retried)} | ${(a.p50 / 1000).toFixed(1)} s | $${a.imageCost.toFixed(2)} + $${a.ocrCost.toFixed(2)} |`,
    "",
    `Bar: the art arm's pass and first-pass may trail the control by at most 1 case. Pass ${a.pass.n} vs ${c.pass.n} (${a.pass.n - c.pass.n >= -1 ? "within" : "**outside**"}), first pass ${a.firstPass.n} vs ${c.firstPass.n} (${a.firstPass.n - c.firstPass.n >= -1 ? "within" : "**outside**"}).`,
    "",
    "## Archetypes per product (art arm)",
    "",
    "| Product | Plans | Distinct archetypes |",
    "|---|---|---|",
    ...diversity,
    "",
    "The control arm has no archetypes; its sameness is what the set view in the label page measures.",
    "",
    "## Per case",
    "",
    "| Case | Control | Art |",
    "|---|---|---|",
    ...control.map((r) => {
      const x = art.find((y) => y.case === r.case);
      const s = (q?: CaseResult) => (q ? `${q.finalPass ? "pass" : "FAIL"}${q.firstPass ? "" : " (retried)"}${q.finalPass ? "" : `: ${bestOf(q)?.ocr?.problems.join("; ") ?? q.error ?? "no image"}`}` : "–");
      return `| \`${r.case}\` | ${s(r)} | ${s(x)} |`;
    }),
    "",
  ].join("\n");
}

// --- The blind label set -----------------------------------------------------------

/** A stable shuffle from a string seed, so rebuilding the set gives the same order. */
function seeded(seed: string) {
  let h = createHash("sha256").update(seed).digest().readUInt32LE(0);
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The final image of every case in both arms, as 720-px JPEGs with opaque
 * names (so neither the file nor the page says which arm), plus
 * evals/images/label-set/set.json with the 24 pairs (random left/right) and
 * the 16 sets (each product's 3 ads, per arm, in random order).
 */
async function buildLabelSet(control: CaseResult[], art: CaseResult[], tag: string): Promise<LabelSet> {
  const rand = seeded(tag);
  mkdirSync(join(LABEL_DIR, "img"), { recursive: true });
  const file = async (arm: string, r: CaseResult | undefined): Promise<string | null> => {
    const a = r ? bestOf(r) : undefined;
    if (!a?.png) return null;
    const name = `${createHash("sha256").update(`${tag}:${arm}:${r!.case}`).digest("hex").slice(0, 12)}.jpg`;
    await sharp(join(process.cwd(), a.png)).resize({ width: 720 }).jpeg({ quality: 82, mozjpeg: true }).toFile(join(LABEL_DIR, "img", name));
    return `img/${name}`;
  };
  const products = artProducts();
  const set: LabelSet = { created: new Date().toISOString(), source: tag, pairs: [], sets: [] };
  for (const p of products) {
    for (const b of p.briefs) {
      const id = `art.${p.id}.${b.angle}`;
      const [ci, ai] = await Promise.all([file("control", control.find((r) => r.case === id)), file("art", art.find((r) => r.case === id))]);
      if (!ci || !ai) continue;
      const flip = rand() < 0.5;
      set.pairs.push({
        id: `pair-${id}`,
        product: p.product.title,
        brand: p.kit.name,
        angle: b.angle,
        left: flip ? { source: "art", img: ai } : { source: "control", img: ci },
        right: flip ? { source: "control", img: ci } : { source: "art", img: ai },
      });
    }
    for (const [arm, rs] of [["control", control], ["art", art]] as const) {
      const imgs = await Promise.all(p.briefs.map((b) => file(arm, rs.find((r) => r.case === `art.${p.id}.${b.angle}`))));
      if (imgs.some((x) => !x)) continue;
      set.sets.push({ id: `set-${p.id}-${createHash("sha256").update(`${tag}:${arm}:${p.id}`).digest("hex").slice(0, 6)}`, product: p.product.title, brand: p.kit.name, source: arm, imgs: imgs as string[] });
    }
  }
  // Pairs in random order; sets in random order, so a product's two sets aren't adjacent in a fixed arm order.
  set.pairs = shuffle(set.pairs, rand);
  set.sets = shuffle(set.sets, rand);
  writeFileSync(join(LABEL_DIR, "set.json"), JSON.stringify(set, null, 2) + "\n");
  return set;
}
