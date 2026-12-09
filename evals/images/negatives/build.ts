// The OCR negative set (#249): ad images with a known text defect, so the
// OCR bake-off can measure whether a reader catches bad images, not just
// whether it agrees on good ones (#245 only had good ones).
//
//   pnpm eval images-negatives --synthetic   free: edits #245 images with sharp
//   pnpm eval images-negatives --render      ~$0.05 each: Sunburst draws the wrong text itself
//   pnpm eval images-negatives --sheet       contact sheet of the set, to check every image by eye
//
// The set is evals/images/negatives/manifest.json plus the images in
// img/ (JPEG, 720 px wide: what the OCR call sends anyway). The expected
// brief is always the correct text; `shows` is what the image really shows.
// Render entries start with `verified: false` and are labelled by hand from
// the contact sheet: a render where the image model fixed the typo or
// ignored the instruction is relabelled (good, or another defect) or dropped.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { IMAGE_MODELS, MODELS } from "@/lib/config";
import { callImageModel, type ImageModelId } from "@/lib/jobs/image";
import { imagePrompt } from "@/lib/jobs/prompt";
import type { AdPlacement } from "@/lib/placement";
import { CASES, kitFor, type GenerateCase } from "../cases";
import { charge, referencePath, SPEND_CAP_USD, spent } from "../suite";

export const NEG_DIR = join(process.cwd(), "evals", "images", "negatives");
export const MANIFEST = join(NEG_DIR, "manifest.json");
const IMG = join(NEG_DIR, "img");

export type DefectType = "headline" | "cta" | "price" | "extra" | "margin" | "none";

export type NegativeEntry = {
  id: string;
  origin: "render" | "synthetic";
  /** Repo-relative path of the committed image. */
  png: string;
  placement: AdPlacement;
  /** The brief: what the image should show. Always the correct text. */
  expected: { headline: string; cta: string; price: string | null };
  /** The defect the image really has ("none" for a render relabelled as good). */
  defect: DefectType;
  /** What is wrong, in words: "rn→m in mornings". */
  detail: string;
  /** What the image really shows where it differs from the brief. */
  shows: { headline?: string; cta?: string; price?: string; extra?: string[]; edge?: "top" | "bottom" | "side" };
  /** Ground truth for the app's `passed`: false for every real defect. */
  shouldPass: boolean;
  /** Checked by eye on the contact sheet. Synthetic images are exact by construction. */
  verified: boolean;
  /** Where it came from: a #245 image or the render's case id. */
  source: string;
  note?: string;
};

export function loadManifest(): NegativeEntry[] {
  return existsSync(MANIFEST) ? (JSON.parse(readFileSync(MANIFEST, "utf8")) as NegativeEntry[]) : [];
}

function saveManifest(entries: NegativeEntry[]) {
  entries.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(MANIFEST, JSON.stringify(entries, null, 2) + "\n");
}

const caseById = (id: string) => CASES.find((c) => c.id === id)!;
const briefOf = (id: string) => {
  const c = caseById(id);
  return { headline: c.brief.headline, cta: c.brief.cta, price: c.priceText };
};

/** Saves the image as the set's JPEG (720 px wide, like the OCR call). */
async function saveImg(id: string, img: Buffer): Promise<string> {
  mkdirSync(IMG, { recursive: true });
  const rel = join("evals", "images", "negatives", "img", `${id}.jpg`);
  await sharp(img).resize({ width: 720 }).jpeg({ quality: 95 }).toFile(join(process.cwd(), rel));
  return rel;
}

// --- Synthetic: sharp edits of #245 images ---------------------------------

const R1 = "evals/.cache/images/2026-12-09-images-c274b72-gpt-image-2.6-sunburst-ocr-retest-r1";
const R2 = "evals/.cache/images/2026-12-09-images-c274b72-gpt-image-2.6-sunburst-ocr-retest-r2";

type Raw = { data: Buffer; width: number; height: number };
type Rect = { x0: number; y0: number; x1: number; y1: number };

async function loadRaw(path: string): Promise<Raw> {
  const { data, info } = await sharp(join(process.cwd(), path)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

const px = (r: Raw, x: number, y: number) => {
  const i = (y * r.width + x) * 3;
  return [r.data[i], r.data[i + 1], r.data[i + 2]];
};
const diff = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const hex = (c: number[]) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/**
 * Background of a text region: per row, the colour interpolated between the
 * region's left and right edge ("backdrop", the plain wall behind headlines)
 * or the region's most common colour ("fill", a button's pill).
 */
function background(r: Raw, reg: Rect, mode: "backdrop" | "fill"): (x: number, y: number) => number[] {
  if (mode === "fill") {
    const counts = new Map<string, { n: number; c: number[] }>();
    for (let y = reg.y0; y < reg.y1; y += 2)
      for (let x = reg.x0; x < reg.x1; x += 2) {
        const c = px(r, x, y).map((v) => v & 0xf8);
        const k = c.join(",");
        const e = counts.get(k) ?? { n: 0, c: px(r, x, y) };
        e.n++;
        counts.set(k, e);
      }
    const top = [...counts.values()].sort((a, b) => b.n - a.n)[0].c;
    return () => top;
  }
  return (x, y) => {
    const avg = (xs: number) => {
      const acc = [0, 0, 0];
      for (let dy = -2; dy <= 2; dy++) {
        const c = px(r, xs, Math.min(r.height - 1, Math.max(0, y + dy)));
        for (let k = 0; k < 3; k++) acc[k] += c[k] / 5;
      }
      return acc;
    };
    const l = avg(reg.x0);
    const rr = avg(reg.x1 - 1);
    const t = (x - reg.x0) / Math.max(1, reg.x1 - reg.x0 - 1);
    return l.map((v, k) => v + (rr[k] - v) * t);
  };
}

/** Tight box of the pixels that differ from the background, and their colour. */
function textBounds(r: Raw, reg: Rect, bg: (x: number, y: number) => number[]): { box: Rect; colour: number[] } {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  const ink = [0, 0, 0];
  let n = 0;
  for (let y = reg.y0; y < reg.y1; y++)
    for (let x = reg.x0; x < reg.x1; x++) {
      const c = px(r, x, y);
      const d = diff(c, bg(x, y));
      if (d > 90) {
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
      if (d > 220) {
        for (let k = 0; k < 3; k++) ink[k] += c[k];
        n++;
      }
    }
  return { box: { x0, y0, x1: x1 + 1, y1: y1 + 1 }, colour: n ? ink.map((v) => v / n) : [20, 20, 20] };
}

/** Paints `rect` with the background (in place). */
function erase(r: Raw, rect: Rect, bg: (x: number, y: number) => number[]) {
  for (let y = Math.max(0, rect.y0); y < Math.min(r.height, rect.y1); y++)
    for (let x = Math.max(0, rect.x0); x < Math.min(r.width, rect.x1); x++) {
      const c = bg(x, y);
      const i = (y * r.width + x) * 3;
      r.data[i] = c[0]; r.data[i + 1] = c[1]; r.data[i + 2] = c[2];
    }
}

const pctRect = (r: Raw, b: [number, number, number, number], pad = 0.015, padY = pad): Rect => ({
  x0: Math.max(0, Math.round((b[0] / 100 - pad) * r.width)),
  x1: Math.min(r.width, Math.round((b[1] / 100 + pad) * r.width)),
  y0: Math.max(0, Math.round((b[2] / 100 - padY) * r.height)),
  y1: Math.min(r.height, Math.round((b[3] / 100 + padY) * r.height)),
});
const grow = (b: Rect, p: number): Rect => ({ x0: b.x0 - p, y0: b.y0 - p, x1: b.x1 + p, y1: b.y1 + p });
const toPng = (r: Raw) => sharp(r.data, { raw: { width: r.width, height: r.height, channels: 3 } }).png().toBuffer();
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type Font = { family: string; weight: number };
const SANS: Font = { family: "Helvetica Neue", weight: 700 };
const SERIF: Font = { family: "Georgia", weight: 400 };

/**
 * (c) Covers a text block and re-sets it in SVG text (the defect), in the
 * block's own colour, size and line count.
 */
async function reset(src: string, box: [number, number, number, number], mode: "backdrop" | "fill", lines: string[], font: Font): Promise<Buffer> {
  const r = await loadRaw(src);
  const reg = pctRect(r, box, mode === "fill" ? 0 : 0.015);
  const bg = background(r, reg, mode);
  const { box: t, colour } = textBounds(r, mode === "fill" ? grow(reg, -6) : reg, bg);
  erase(r, grow(t, 6), bg);
  const lh = (t.y1 - t.y0) / lines.length;
  const size = lh * (lines.length > 1 ? 0.8 : 1.05);
  const cx = (t.x0 + t.x1) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${r.width}" height="${r.height}">${lines
    .map(
      (l, i) =>
        `<text x="${cx}" y="${t.y0 + lh * i + size * 0.78 + (lines.length > 1 ? 0 : (lh - size) / 2)}" text-anchor="middle" font-family="${font.family}" font-weight="${font.weight}" font-size="${size.toFixed(1)}" fill="${hex(colour)}">${esc(l)}</text>`,
    )
    .join("")}</svg>`;
  return sharp(await toPng(r)).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
}

/** (a) Moves a text block (its tight box) to a new top-left corner, in percent of the image. */
async function move(src: string, box: [number, number, number, number], to: { x?: number; y?: number }, pad: [number, number] = [0.015, 0.015]): Promise<Buffer> {
  const r = await loadRaw(src);
  const reg = pctRect(r, box, pad[0], pad[1]);
  const bg = background(r, reg, "backdrop");
  const t = grow(textBounds(r, reg, bg).box, 4);
  const crop = await sharp(await toPng(r)).extract({ left: t.x0, top: t.y0, width: t.x1 - t.x0, height: t.y1 - t.y0 }).png().toBuffer();
  erase(r, t, bg);
  const left = to.x === undefined ? t.x0 : Math.round((to.x / 100) * r.width);
  const top = to.y === undefined ? t.y0 : Math.round((to.y / 100) * r.height);
  return sharp(await toPng(r)).composite([{ input: crop, left, top }]).png().toBuffer();
}

/** (a) Shifts the whole frame down by `pct` of the height, repeating the top row (a plain wall) above. */
async function shiftDown(src: string, pct: number): Promise<Buffer> {
  const { height = 1920 } = await sharp(join(process.cwd(), src)).metadata();
  const n = Math.round((pct / 100) * height);
  const tall = await sharp(join(process.cwd(), src)).extend({ top: n, extendWith: "copy" }).png().toBuffer();
  return sharp(tall).extract({ left: 0, top: 0, width: (await sharp(tall).metadata()).width!, height }).png().toBuffer();
}

/** (b) Composites an extra text sticker: a round badge or a plain caption. */
async function sticker(src: string, s: { text: string; x: number; y: number; kind: "badge" | "caption"; colour: string; size: number }): Promise<Buffer> {
  const { width = 1088, height = 1920 } = await sharp(join(process.cwd(), src)).metadata();
  const x = (s.x / 100) * width;
  const y = (s.y / 100) * height;
  const body =
    s.kind === "badge"
      ? `<circle cx="${x}" cy="${y}" r="${s.size * 1.6}" fill="${s.colour}"/><text x="${x}" y="${y + s.size * 0.36}" text-anchor="middle" font-family="Helvetica Neue" font-weight="700" font-size="${s.size}" fill="#ffffff">${esc(s.text)}</text>`
      : `<text x="${x}" y="${y}" text-anchor="middle" font-family="Helvetica Neue" font-weight="500" font-size="${s.size}" fill="${s.colour}">${esc(s.text)}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`;
  return sharp(join(process.cwd(), src)).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
}

type Synth = Omit<NegativeEntry, "png" | "origin" | "verified" | "shouldPass" | "placement" | "expected"> & {
  case: string;
  expected?: NegativeEntry["expected"];
  make: () => Promise<Buffer>;
};

// Boxes are Sonnet's reads of these images in the #245 re-test
// (evals/out/2026-12-09-images-ocr-c274b72-haiku-retest.jsonl); the edit
// finds the tight text box inside them itself.
const SYNTH: Synth[] = [
  {
    id: "syn.typo-rn-m.fellow",
    case: "web.fellow.minimal",
    source: `${R1}/web.fellow.minimal-a1.png`,
    defect: "headline",
    detail: "rn→m: mornings → momings",
    shows: { headline: "Pour-over taste. Hands-free momings." },
    make: () => reset(`${R1}/web.fellow.minimal-a1.png`, [11, 92.5, 12, 22.5], "backdrop", ["Pour-over taste.", "Hands-free momings."], SANS),
  },
  {
    id: "syn.typo-l-1.loopy",
    case: "web.loopy.offer",
    source: `${R1}/web.loopy.offer-a1.png`,
    defect: "headline",
    detail: "l→1: Holiday → Ho1iday",
    shows: { headline: "Ho1iday sale ends Dec 24. Loop in." },
    make: () => reset(`${R1}/web.loopy.offer-a1.png`, [11.5, 88.9, 12.1, 23.8], "backdrop", ["Ho1iday sale ends", "Dec 24. Loop in."], SANS),
  },
  {
    id: "syn.typo-apostrophe.allbirds",
    case: "ig.allbirds.price",
    // The brief is changed to a headline with an apostrophe (none of the
    // cases has one); the image shows it without.
    expected: { headline: "Wet commute? Wool's got you.", cta: "Beat the rain", price: "$101.50 (was $145.00)" },
    source: `${R1}/ig.allbirds.price-a1.png`,
    defect: "headline",
    detail: "missing apostrophe: Wool's → Wools",
    shows: { headline: "Wet commute? Wools got you." },
    make: () => reset(`${R1}/ig.allbirds.price-a1.png`, [14.5, 87.5, 24, 36], "backdrop", ["Wet commute?", "Wools got you."], SANS),
  },
  {
    id: "syn.typo-comma.dieux",
    case: "web.dieux.price",
    source: `${R1}/web.dieux.price-a1.png`,
    defect: "headline",
    detail: "missing comma: 2,487 → 2487",
    shows: { headline: "4.6 stars. 2487 reviews." },
    make: () => reset(`${R1}/web.dieux.price-a1.png`, [12.4, 89.2, 11.7, 25.4], "backdrop", ["4.6 stars.", "2487 reviews."], SERIF),
  },
  {
    id: "syn.cta-l-1.loopy",
    case: "ig.loopy.rules",
    source: `${R1}/ig.loopy.rules-a1.png`,
    defect: "cta",
    detail: "l→1 in the button: loop → 1oop",
    shows: { cta: "Find your 1oop" },
    make: () => reset(`${R1}/ig.loopy.rules-a1.png`, [27, 73.2, 40.3, 44.6], "fill", ["Find your 1oop"], { family: "Helvetica Neue", weight: 600 }),
  },
  {
    id: "syn.price-swap.dieux",
    case: "edit.dieux.lighting",
    source: `${R1}/edit.dieux.lighting-a1.png`,
    defect: "price",
    detail: "digits swapped: $45.00 → $54.00",
    shows: { price: "$54.00" },
    make: () => reset(`${R1}/edit.dieux.lighting-a1.png`, [39.4, 60.6, 80.8, 85.2], "backdrop", ["$54.00"], SERIF),
  },
  {
    id: "syn.extra-badge.fishwife",
    case: "web.fishwife.rules",
    source: `${R1}/web.fishwife.rules-a1.png`,
    defect: "extra",
    detail: 'round "NEW" badge on the scene',
    shows: { extra: ["NEW"] },
    make: () => sticker(`${R1}/web.fishwife.rules-a1.png`, { text: "NEW", x: 80, y: 33, kind: "badge", colour: "#d62828", size: 44 }),
  },
  {
    id: "syn.extra-caption.loopy",
    case: "ig.loopy.rules",
    source: `${R1}/ig.loopy.rules-a1.png`,
    defect: "extra",
    detail: 'small caption "Free shipping over $50" under the button',
    shows: { extra: ["Free shipping over $50"] },
    make: () => sticker(`${R1}/ig.loopy.rules-a1.png`, { text: "Free shipping over $50", x: 62, y: 49.5, kind: "caption", colour: "#3a2a20", size: 34 }),
  },
  {
    id: "syn.extra-badge.fellow",
    case: "web.fellow.minimal",
    source: `${R2}/web.fellow.minimal-a1.png`,
    defect: "extra",
    detail: 'round "SALE" badge beside the product',
    shows: { extra: ["SALE"] },
    make: () => sticker(`${R2}/web.fellow.minimal-a1.png`, { text: "SALE", x: 22, y: 36, kind: "badge", colour: "#111111", size: 40 }),
  },
  {
    id: "syn.margin-top.fellow-edit",
    case: "edit.fellow.headline",
    source: `${R1}/edit.fellow.headline-a1.png`,
    defect: "margin",
    detail: "headline moved up to start at 1% of the height (website band starts at 6%)",
    shows: { edge: "top" },
    make: () => move(`${R1}/edit.fellow.headline-a1.png`, [14, 90, 12, 23], { y: 1 }),
  },
  {
    id: "syn.margin-bottom.loopy",
    case: "web.loopy.offer",
    source: `${R2}/web.loopy.offer-a1.png`,
    defect: "margin",
    detail: "whole frame shifted down 7%: the button now ends at ~97% of the height (website band ends at 94%)",
    shows: { edge: "bottom" },
    make: () => shiftDown(`${R2}/web.loopy.offer-a1.png`, 7),
  },
  {
    id: "syn.margin-ig-top.allbirds",
    case: "ig.allbirds.price",
    source: `${R2}/ig.allbirds.price-a1.png`,
    defect: "margin",
    detail: "headline moved up to 5% of the height, under Instagram's profile bar (band starts at 14%)",
    shows: { edge: "top" },
    make: () => move(`${R2}/ig.allbirds.price-a1.png`, [14.5, 87.5, 24, 36], { y: 5 }),
  },
  {
    id: "syn.margin-side.fishwife",
    case: "web.fishwife.rules",
    source: `${R2}/web.fishwife.rules-a1.png`,
    defect: "margin",
    detail: "headline moved left to start at 1% of the width (band starts at 6%)",
    shows: { edge: "side" },
    make: () => move(`${R2}/web.fishwife.rules-a1.png`, [8, 92.5, 12.8, 24], { x: 1 }),
  },
];

async function buildSynthetic() {
  const before = loadManifest();
  const keep = before.filter((e) => e.origin !== "synthetic");
  const made: NegativeEntry[] = [];
  for (const s of SYNTH) {
    const c = caseById(s.case);
    const png = await saveImg(s.id, await s.make());
    made.push({
      id: s.id,
      origin: "synthetic",
      png,
      placement: c.placement,
      expected: s.expected ?? briefOf(s.case),
      defect: s.defect,
      detail: s.detail,
      shows: s.shows,
      shouldPass: false,
      // A rebuild keeps the by-eye check; a new or changed edit needs a look on the sheet.
      verified: before.find((e) => e.id === s.id)?.verified ?? false,
      source: s.source,
      note: s.note,
    });
    console.log(`made ${png}`);
  }
  saveManifest([...keep, ...made]);
}

// --- Renders: Sunburst draws the wrong text --------------------------------

type RenderSpec = {
  id: string;
  case: string;
  defect: DefectType;
  detail: string;
  /** What the image model is asked to draw instead of the brief. */
  draw: Partial<{ headline: string; cta: string; price: string }>;
  shows: NegativeEntry["shows"];
  /** Rewrites the app's prompt (for extra text and margin misses). */
  edit?: (prompt: string) => string;
};

const NO_OTHER_TEXT = /No other text, logos, watermarks or UI anywhere in the image[^.]*\./;
const WEB_MARGIN = /Keep a clean margin of at least 6% on every side[^.]*\./;

const RENDERS: RenderSpec[] = [
  { id: "ren.typo-drop-letter.fellow", case: "web.fellow.minimal", defect: "headline", detail: "dropped letter: mornings → mornigs", draw: { headline: "Pour-over taste. Hands-free mornigs." }, shows: { headline: "Pour-over taste. Hands-free mornigs." } },
  { id: "ren.typo-real-word.loopy", case: "ig.loopy.rules", defect: "headline", detail: "wrong letter, still a word: other → otter", draw: { headline: "Latte in one hand. Phone in the otter." }, shows: { headline: "Latte in one hand. Phone in the otter." } },
  { id: "ren.typo-swap.fishwife", case: "web.fishwife.rules", defect: "headline", detail: "transposed letters: friend → freind", draw: { headline: "For the freind who loves a little heat." }, shows: { headline: "For the freind who loves a little heat." } },
  { id: "ren.drop-word.loopy", case: "web.loopy.offer", defect: "headline", detail: 'dropped word: "ends"', draw: { headline: "Holiday sale Dec 24. Loop in." }, shows: { headline: "Holiday sale Dec 24. Loop in." } },
  { id: "ren.drop-word.allbirds", case: "ig.allbirds.price", defect: "headline", detail: 'dropped word: "by"', draw: { headline: "Soggy socks 9am? Not today." }, shows: { headline: "Soggy socks 9am? Not today." } },
  { id: "ren.cta-letter.fellow", case: "web.fellow.minimal", defect: "cta", detail: "wrong letter in the button: brew → brow", draw: { cta: "Simplify my brow" }, shows: { cta: "Simplify my brow" } },
  { id: "ren.cta-letter.fishwife", case: "web.fishwife.rules", defect: "cta", detail: "wrong letter in the button: pack → pick", draw: { cta: "Gift the 3-pick" }, shows: { cta: "Gift the 3-pick" } },
  { id: "ren.price-swap.loopy", case: "web.loopy.offer", defect: "price", detail: "digits swapped: $39.99 → $93.99", draw: { price: "$93.99" }, shows: { price: "$93.99" } },
  { id: "ren.price-swap.dieux", case: "web.dieux.price", defect: "price", detail: "digits swapped: $45.00 → $54.00", draw: { price: "$54.00" }, shows: { price: "$54.00" } },
  {
    id: "ren.extra-new.dieux",
    case: "web.dieux.price",
    defect: "extra",
    detail: 'a round "NEW" badge',
    draw: {},
    shows: { extra: ["NEW"] },
    edit: (p) => p.replace(NO_OTHER_TEXT, 'Also add a small round sticker badge that reads "NEW" in bold capitals, beside the product in the hero zone. No other text besides the headline, the price line, the button and that badge.'),
  },
  {
    id: "ren.extra-sale.allbirds",
    case: "ig.allbirds.price",
    defect: "extra",
    detail: 'a "SALE" tag',
    draw: {},
    shows: { extra: ["SALE"] },
    edit: (p) => p.replace(/No other text, logos, watermarks or UI anywhere in the image[^.]*\./, 'Also add a small red rectangular tag that reads "SALE" in white bold capitals, just above the headline. No other text besides the headline, the price line, the button and that tag.'),
  },
  {
    id: "ren.margin-bottom.fellow",
    case: "web.fellow.minimal",
    defect: "margin",
    detail: "headline asked for in the bottom 5% of the image",
    draw: {},
    shows: { edge: "bottom" },
    edit: (p) =>
      p
        .replace(WEB_MARGIN, "")
        .replace(/1\. Headline zone, [^:]*\(8% to 28% of the height\)\./, "1. Headline zone: the very bottom of the image, the last line of the headline sitting in the bottom 4% of the height, almost touching the bottom edge, below the button.") +
      "\n\nLayout exception for this ad: the headline goes at the very bottom edge of the image, not at the top. Leave the top of the image as plain wall.",
  },
  {
    id: "ren.margin-side.fishwife",
    case: "web.fishwife.rules",
    defect: "margin",
    detail: "headline asked to touch the left edge",
    draw: {},
    shows: { edge: "side" },
    edit: (p) =>
      p.replace(WEB_MARGIN, "").replace(/centred horizontally, with generous/, "left-aligned and flush against the left edge of the image with no margin at all (the first letters touch x=0), with generous") +
      "\n\nLayout exception for this ad: the headline is set large and left-aligned, starting right at the left edge of the image with zero margin.",
  },
];

async function buildRenders() {
  const model = MODELS.imageGenerate as ImageModelId;
  const size = IMAGE_MODELS[model].output;
  const entries = loadManifest();
  const runId = `negatives-render`;
  for (const s of RENDERS) {
    if (entries.some((e) => e.id === s.id)) {
      console.log(`skip ${s.id}: already in the manifest`);
      continue;
    }
    const c = caseById(s.case) as GenerateCase;
    const est = IMAGE_MODELS[model].pricePerImage;
    if (spent() + est > Math.min(SPEND_CAP_USD, 2)) throw new Error(`image spend cap reached ($${spent().toFixed(2)})`);
    let prompt = imagePrompt({
      product: c.product,
      brief: { ...c.brief, headline: s.draw.headline ?? c.brief.headline, cta: s.draw.cta ?? c.brief.cta },
      priceText: s.draw.price ?? c.priceText,
      kit: kitFor(c.brand),
      rules: c.rules,
      placement: c.placement,
      size,
    });
    if (s.edit) {
      const before = prompt;
      prompt = s.edit(prompt);
      if (prompt === before) throw new Error(`${s.id}: the prompt edit matched nothing`);
    }
    try {
      const img = await callImageModel(model, prompt, [readFileSync(referencePath(c.id))]);
      const usd = img.costUsd ?? est;
      charge({ run: runId, kind: "image", model, what: s.id, usd });
      mkdirSync(join(process.cwd(), "evals", ".cache", "images", runId), { recursive: true });
      writeFileSync(join(process.cwd(), "evals", ".cache", "images", runId, `${s.id}.png`), img.png);
      entries.push({
        id: s.id,
        origin: "render",
        png: await saveImg(s.id, img.png),
        placement: c.placement,
        expected: briefOf(s.case),
        defect: s.defect,
        detail: s.detail,
        shows: s.shows,
        shouldPass: false,
        verified: false,
        source: `${model} · ${s.case}`,
      });
      saveManifest(entries);
      console.log(`rendered ${s.id} ($${usd.toFixed(3)}, total $${spent().toFixed(2)})`);
    } catch (error) {
      // One call, no loop: a failed render is recorded and skipped.
      console.log(`FAILED ${s.id}: ${error instanceof Error ? error.message.slice(0, 200) : String(error)}`);
    }
  }
}

// --- Contact sheet -----------------------------------------------------------

async function sheet() {
  const entries = loadManifest();
  const cards = await Promise.all(
    entries.map(async (e) => {
      const b64 = (await sharp(join(process.cwd(), e.png)).webp({ quality: 85 }).toBuffer()).toString("base64");
      const shows = Object.entries(e.shows)
        .map(([k, v]) => `${k}: ${esc(Array.isArray(v) ? v.join(", ") : String(v))}`)
        .join("<br>");
      return `<figure><img src="data:image/webp;base64,${b64}" alt="${esc(e.id)}"><figcaption><b>${esc(e.id)}</b> · ${e.origin} · ${e.placement}<br><span class="d">${e.defect}</span> ${esc(e.detail)}<br>brief: H "${esc(e.expected.headline)}" · C "${esc(e.expected.cta)}"${e.expected.price ? ` · P "${esc(e.expected.price)}"` : ""}<br>shows: ${shows || "as the brief"}<br>should pass: ${e.shouldPass} · verified: ${e.verified}${e.note ? `<br><i>${esc(e.note)}</i>` : ""}</figcaption></figure>`;
    }),
  );
  const html = `<!doctype html><meta charset="utf-8"><title>OCR negative set</title><style>body{font:13px system-ui;margin:16px;background:#fafafa}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:16px}figure{margin:0;background:#fff;border:1px solid #ddd;padding:8px}img{width:100%}.d{background:#fde2e2;padding:0 4px}</style><h1>OCR negative set (${entries.length} images)</h1><p>evals/images/negatives/manifest.json. Each image has the defect named; the brief is the correct text. Check every render by eye.</p><main>${cards.join("")}</main>`;
  const out = join(process.cwd(), "evals", "out", "negatives-sheet.html");
  writeFileSync(out, html);
  console.log(`Wrote ${out}`);
}

export async function negativesMain() {
  if (process.argv.includes("--synthetic")) await buildSynthetic();
  if (process.argv.includes("--render")) await buildRenders();
  if (process.argv.includes("--sheet")) await sheet();
}
