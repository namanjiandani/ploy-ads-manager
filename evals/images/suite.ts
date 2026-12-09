// The image eval (#231): each case through the app's real prompt, image and
// OCR code (no database, no Storage), the way `runAdJob` runs a job:
// draw, check the text, and one retry with `retryNote` when the check
// misses (spec §4.4), keeping the better of the two by `ocrScore`. The
// model under test answers with no fallback, so a failure counts against it.
//
// Raw PNGs and the packshots go in the gitignored evals/.cache/images/;
// the contact sheet embeds small WebP copies, so it opens from one file.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { IMAGE_GENERATE_WITH_PLAN, PROMPT_VERSIONS } from "@/lib/ai/prompt-versions";
import { IMAGE_MODELS } from "@/lib/config";
import { callImageModel, fetchReference, type ImageModelId } from "@/lib/jobs/image";
import { checkText, ocrScore, passed, type OcrResult } from "@/lib/jobs/ocr";
import { editPrompt, imagePrompt, retryNote } from "@/lib/jobs/prompt";
import type { AdPlacement } from "@/lib/placement";
import { CASES, kitFor, type EditCase, type GenerateCase, type ImageCase } from "./cases";

export const CACHE = join(process.cwd(), "evals", ".cache", "images");
/** Owner's cap for this track's image-generation spend (#231), across every run in the ledger (OCR is logged, not capped). */
export const SPEND_CAP_USD = 5;
const LEDGER = join(CACHE, "spend.jsonl");

/** One OCR read of one image, as stored in the run file. */
export type OcrRead = {
  model: string;
  ms: number;
  cost: number | null;
  error?: string;
  headline: { text: string | null; exact: boolean };
  cta: { text: string | null; exact: boolean };
  /** Null when the case shows no price. */
  price: { text: string | null; exact: boolean } | null;
  /** Blocks that are not the headline, CTA or price (#83). Missing in runs from before #83. */
  extra?: string[];
  band: boolean;
  outOfBand: string[];
  problems: string[];
  texts: OcrResult["texts"];
};

export type ImageAttempt = {
  n: number;
  model: string;
  ok: boolean;
  error?: string;
  ms: number;
  cost: number | null;
  /** Path under the repo root (gitignored cache). */
  png?: string;
  width?: number;
  height?: number;
  prompt: string;
  ocr?: OcrRead;
  /** Every check on this image: headline, CTA, price (when shown) and the band. */
  pass?: boolean;
};

export type CaseResult = {
  case: string;
  kind: ImageCase["kind"];
  placement: AdPlacement;
  model: string;
  promptVersion: string;
  attempts: ImageAttempt[];
  /** Index into attempts of the image the job would keep. */
  best: number | null;
  firstPass: boolean;
  finalPass: boolean;
  /** Edits: the source image and the share of pixels that changed outside the text boxes. */
  source?: { png: string; model: string };
  changeOutsideText?: number;
  error?: string;
  /** Wall time of the whole case (draw, check, retry). */
  ms: number;
};

export type RunOptions = {
  model: ImageModelId;
  only?: string;
  /** Run file whose final images the edit cases edit (cross-model edits). */
  editSource?: string;
  runId: string;
  concurrency: number;
  log: (line: string) => void;
  /** A lower spend cap for this run (Track 5's experiment: $4), checked against the same ledger. */
  capUsd?: number;
};

class BudgetError extends Error {}

export function spent(kind: "image" | "ocr" | "all" = "image"): number {
  if (!existsSync(LEDGER)) return 0;
  return readFileSync(LEDGER, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { kind: string; usd?: number })
    .filter((e) => kind === "all" || e.kind === kind)
    .reduce((s, e) => s + (e.usd ?? 0), 0);
}

export function charge(entry: { run: string; kind: "image" | "ocr"; model: string; what: string; usd: number }) {
  mkdirSync(CACHE, { recursive: true });
  appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n");
}

/** Image cost as the Gateway billed it, else the model's list price (spec §6.2). */
function imageCost(model: ImageModelId, cost: number | null) {
  return cost ?? IMAGE_MODELS[model].pricePerImage;
}

async function reference(c: GenerateCase): Promise<Buffer> {
  const path = join(CACHE, "refs", `${c.id}.jpg`);
  if (existsSync(path)) return readFileSync(path);
  const buf = await fetchReference(c.packshot);
  if (!buf) throw new Error(`no usable packshot for ${c.id}`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, buf);
  return buf;
}

export function referencePath(caseId: string) {
  return join(CACHE, "refs", `${caseId}.jpg`);
}

function readOcr(r: OcrResult, priceText: string | null, ms: number): OcrRead {
  return {
    model: r.model,
    ms,
    cost: r.cost_usd,
    headline: { text: r.headline.text, exact: r.headline.exact },
    cta: { text: r.cta.text, exact: r.cta.exact },
    // The app's own price check (#83); before it, the eval matched the price here.
    price: priceText && r.price ? { text: r.price.text, exact: r.price.exact } : null,
    extra: r.extra_text ?? [],
    band: r.in_safe_band,
    outOfBand: r.out_of_band,
    problems: r.problems,
    texts: r.texts,
  };
}

/** All of the checks, as the app's `passed` (#83): exact headline, CTA, price (when shown), inside the placement's band, no extra text. */
export function allPass(o: OcrRead | undefined): boolean {
  return !!o && !o.error && o.headline.exact && o.cta.exact && (o.price?.exact ?? true) && o.band && !o.extra?.length;
}

/** One OCR check with the app's OCR model (and its fallback), as the job runs it. */
export async function ocrImage(
  png: Buffer,
  expected: { headline: string; cta: string },
  priceText: string | null,
  placement: AdPlacement,
  opts: { model?: string; fallback?: boolean } = {},
): Promise<{ read: OcrRead; result: OcrResult | null }> {
  const t = Date.now();
  const r = await checkText(png, { ...expected, price: priceText }, undefined, placement, opts);
  const ms = Date.now() - t;
  if (!r.ok) {
    const empty = { text: null, exact: false };
    return {
      read: { model: opts.model ?? "?", ms, cost: null, error: r.error, headline: empty, cta: empty, price: priceText ? empty : null, band: false, outOfBand: [], problems: [], texts: [] },
      result: null,
    };
  }
  return { read: readOcr(r.result, priceText, ms), result: r.result };
}

/** Prompt version + a hash of what a sample case sends, so a run says which prompt it measured. */
export function promptId(): string {
  const g = CASES.find((c): c is GenerateCase => c.kind === "generate")!;
  const size = { width: 1088, height: 1920 };
  const sample = [
    imagePrompt({ ...promptInput(g), size }),
    imagePrompt({ ...promptInput({ ...g, placement: "instagram" }), size }),
    editPrompt({ instruction: "x", brief: { headline: "h", cta: "c" }, priceText: "$1", size, placement: "website" }),
    editPrompt({ instruction: "x", brief: { headline: "h", cta: "c" }, priceText: "$1", size, placement: "instagram" }),
  ].join("\n---\n");
  const hash = createHash("sha256").update(sample).digest("hex").slice(0, 10);
  return `${PROMPT_VERSIONS.image_generate} · ${PROMPT_VERSIONS.image_edit} · \`${hash}\``;
}

function promptInput(c: GenerateCase) {
  return {
    product: c.product,
    brief: c.brief,
    priceText: c.priceText,
    kit: kitFor(c.brand),
    rules: c.rules,
    placement: c.placement,
    artDirection: c.artDirection ?? null,
  };
}

/**
 * Runs one case: up to two images (the retry only after a miss of the
 * production check, `passed`), each read by OCR.
 */
export async function runOne(
  c: ImageCase,
  opts: RunOptions,
  sources: Map<string, { png: string; model: string }>,
): Promise<CaseResult> {
  const model = opts.model;
  const t0 = Date.now();
  const result: CaseResult = {
    case: c.id,
    kind: c.kind,
    placement: c.placement,
    model,
    promptVersion: c.kind === "edit" ? PROMPT_VERSIONS.image_edit : c.artDirection ? IMAGE_GENERATE_WITH_PLAN : PROMPT_VERSIONS.image_generate,
    attempts: [],
    best: null,
    firstPass: false,
    finalPass: false,
    ms: 0,
  };
  const size = IMAGE_MODELS[model].output;
  let images: Buffer[];
  let promptFor: (note: string | null) => string;
  const withNote = (p: string, note: string | null) => (note ? `${p}\n\n${note}` : p);
  if (c.kind === "generate") {
    images = [await reference(c)];
    promptFor = (note) => withNote(imagePrompt({ ...promptInput(c), size }), note);
  } else {
    const src = sources.get(c.source);
    if (!src) {
      result.error = `no source image (case ${c.source} has no final image in this run)`;
      result.ms = Date.now() - t0;
      return result;
    }
    result.source = src;
    images = [readFileSync(join(process.cwd(), src.png))];
    const e = c as EditCase;
    promptFor = (note) => withNote(editPrompt({ instruction: e.instruction, brief: e.brief, priceText: e.priceText, size, placement: e.placement }), note);
  }
  const expected = { headline: c.brief.headline, cta: c.brief.cta };

  const draw = async (n: number, note: string | null) => {
    const prompt = promptFor(note);
    const at: ImageAttempt = { n, model, ok: false, ms: 0, cost: null, prompt };
    result.attempts.push(at);
    const estimate = IMAGE_MODELS[model].pricePerImage;
    const cap = Math.min(opts.capUsd ?? SPEND_CAP_USD, SPEND_CAP_USD);
    if (spent() + estimate > cap) throw new BudgetError(`spend cap $${cap} reached ($${spent().toFixed(2)} spent)`);
    try {
      const img = await callImageModel(model, prompt, images);
      at.ok = true;
      at.ms = img.ms;
      at.cost = imageCost(model, img.costUsd);
      charge({ run: opts.runId, kind: "image", model, what: `${c.id}#${n}`, usd: at.cost });
      const rel = join("evals", ".cache", "images", opts.runId, `${c.id}-a${n}.png`);
      mkdirSync(dirname(join(process.cwd(), rel)), { recursive: true });
      writeFileSync(join(process.cwd(), rel), img.png);
      at.png = rel;
      at.width = img.width;
      at.height = img.height;
      const { read, result: ocr } = await ocrImage(img.png, expected, c.priceText, c.placement);
      if (read.cost) charge({ run: opts.runId, kind: "ocr", model: read.model, what: `${c.id}#${n}`, usd: read.cost });
      at.ocr = read;
      at.pass = allPass(read);
      return { at, ocr };
    } catch (error) {
      if (error instanceof BudgetError) throw error;
      // callImageModel already retried twice (SDK maxRetries): record and move on.
      at.error = error instanceof Error ? error.message.slice(0, 300) : String(error);
      return { at, ocr: null };
    }
  };

  try {
    const first = await draw(1, null);
    if (first.at.ok) result.best = 0;
    if (first.ocr && !passed(first.ocr)) {
      const second = await draw(2, retryNote(first.ocr.problems));
      if (second.ocr && ocrScore(second.ocr) > ocrScore(first.ocr)) result.best = 1;
    }
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
  result.firstPass = !!result.attempts[0]?.pass;
  result.finalPass = result.best !== null && !!result.attempts[result.best]?.pass;
  if (c.kind === "edit" && result.source && result.best !== null) {
    const out = result.attempts[result.best];
    if (out.png && out.ocr) result.changeOutsideText = await changeOutsideText(result.source.png, out.png, out.ocr.texts);
  }
  result.ms = Date.now() - t0;
  return result;
}

/**
 * Share of pixels that changed between the source and the edit outside the
 * edit's text boxes (#22's "keeps the look" check: Sunburst editing its own
 * ads changed 4-8%). Both images at 216x384, a pixel counts as changed when
 * a channel moved more than 32 of 255.
 */
export async function changeOutsideText(srcRel: string, outRel: string, boxes: OcrResult["texts"]): Promise<number> {
  const W = 216;
  const H = 384;
  const load = (p: string) => sharp(join(process.cwd(), p)).resize(W, H, { fit: "fill" }).removeAlpha().raw().toBuffer();
  const [a, b] = await Promise.all([load(srcRel), load(outRel)]);
  const pad = 2;
  const masked = (x: number, y: number) =>
    boxes.some((t) => {
      const px = (x / W) * 100;
      const py = (y / H) * 100;
      return px >= t.xLeftPct - pad && px <= t.xRightPct + pad && py >= t.yTopPct - pad && py <= t.yBottomPct + pad;
    });
  let changed = 0;
  let counted = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (masked(x, y)) continue;
      counted++;
      const i = (y * W + x) * 3;
      if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 32) changed++;
    }
  }
  return counted ? changed / counted : 0;
}

/** Final images of a saved run, by case id, for edit cases. */
export function sourcesFrom(results: CaseResult[]): Map<string, { png: string; model: string }> {
  const map = new Map<string, { png: string; model: string }>();
  for (const r of results) {
    const a = r.best !== null ? r.attempts[r.best] : undefined;
    if (r.kind === "generate" && a?.png) map.set(r.case, { png: a.png, model: r.model });
  }
  return map;
}

export function loadImageRun(path: string): CaseResult[] {
  return readFileSync(path, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as CaseResult);
}

export async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export async function runImages(opts: RunOptions): Promise<CaseResult[]> {
  const pick = (c: ImageCase) => !opts.only || c.id.startsWith(opts.only) || c.kind === opts.only || c.placement === opts.only;
  const cases = CASES.filter(pick);
  const gens = cases.filter((c) => c.kind === "generate");
  const edits = cases.filter((c) => c.kind === "edit");
  const line = (r: CaseResult) => {
    const a = r.best !== null ? r.attempts[r.best] : undefined;
    const o = a?.ocr;
    const flags = o ? `h${o.headline.exact ? "✓" : "✗"} c${o.cta.exact ? "✓" : "✗"}${o.price ? ` p${o.price.exact ? "✓" : "✗"}` : ""} band${o.band ? "✓" : "✗"}` : "no image";
    opts.log(`${r.finalPass ? "PASS" : "FAIL"} ${r.case} [${r.model.split("/").pop()}] ${r.attempts.length} image(s), ${flags}${r.error ? ` error: ${r.error}` : ""} (${(r.ms / 1000).toFixed(0)} s, spent so far $${spent().toFixed(2)})`);
  };
  const genResults = await pool(gens, opts.concurrency, async (c) => {
    const r = await runOne(c, opts, new Map());
    line(r);
    return r;
  });
  const sources = opts.editSource ? sourcesFrom(loadImageRun(opts.editSource)) : sourcesFrom(genResults);
  const editResults = await pool(edits, opts.concurrency, async (c) => {
    const r = await runOne(c, opts, sources);
    line(r);
    return r;
  });
  return [...genResults, ...editResults];
}
