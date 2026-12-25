// Product templates test (R13): the app's own writer, picture prompt and
// check, for 12 templates on 4 real products, plus the template thumbnails on
// an unbranded product. No database. Run: see README.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { draftTemplateBriefs } from "@/lib/briefs/draft";
import { callImageModel, fetchReference } from "@/lib/jobs/image";
import { checkPicture } from "@/lib/jobs/picture-check";
import { picturePrompt } from "@/lib/jobs/picture-prompt";
import { templateById, TEMPLATES } from "@/lib/product-ads/templates";
import { baseFor, PRODUCTS } from "../../evals/briefs/fixtures";
import { CASES, kitFor } from "../../evals/images/cases";

const OUT = "spikes/product-templates/out";
const RAW = process.env.RAW_DIR!;
const MODEL = "openai/gpt-image-2.6-sunburst" as const;
const only = process.argv.slice(2);
const wanted = (n: string) => !only.length || only.some((o) => n.includes(o));
mkdirSync(RAW, { recursive: true });

const SETS: Record<string, string[]> = {
  loopy: ["floating", "in-my-bag", "golden-hour", "flat-lay", "watercolour", "in-use"],
  fishwife: ["studio", "made-of", "on-ice", "setting", "watercolour", "in-use"],
  dieux: ["studio", "floating", "made-of", "on-ice", "cozy-winter", "setting"],
  allbirds: ["on-model", "flat-lay", "cozy-winter", "golden-hour", "in-my-bag"],
};
const resultsFile = `${OUT}/results.json`;
const rows: Record<string, unknown> = existsSync(resultsFile) ? JSON.parse(readFileSync(resultsFile, "utf8")) : {};

async function draw(name: string, prompt: string, refs: Buffer[], extra: object = {}) {
  try {
    const img = await callImageModel(MODEL, prompt, refs);
    writeFileSync(`${RAW}/${name}.png`, img.png);
    await sharp(img.png).resize({ width: 540 }).jpeg({ quality: 82 }).toFile(`${OUT}/${name}.jpg`);
    const check = await checkPicture(img.png);
    rows[name] = { ms: img.ms, cost: img.costUsd, problems: check.ok ? check.check.problems : [check.error], ...extra };
    console.log(name, img.ms, check.ok ? check.check.problems : check.error);
    return img.png;
  } catch (e) {
    rows[name] = { error: String(e), ...extra };
    console.log(name, "FAILED", String(e));
    return null;
  }
}

async function realProducts() {
  await Promise.all(
    Object.entries(SETS).map(async ([brand, ids]) => {
      const c = CASES.find((x) => x.kind === "generate" && x.brand === brand);
      if (c?.kind !== "generate") throw new Error(brand);
      const todo = ids.filter((id) => wanted(`${brand}-${id}`));
      if (!todo.length) return;
      const key = Object.keys(PRODUCTS).find((k) => PRODUCTS[k].title === c.product.title);
      if (!key) throw new Error(`no fixture for ${c.product.title}`);
      const { base, allowed } = baseFor(key);
      const t = Date.now();
      const r = await draftTemplateBriefs({ ...base, allowedAngles: allowed }, ids.map((id) => templateById(id)!), [], { photoUrl: c.packshot, label: brand });
      rows[`${brand}-writing`] = { ms: Date.now() - t, problems: r.firstProblems, rewrites: r.calls.length - 1 };
      console.log(brand, "written", Date.now() - t, "ms", r.firstProblems);
      const ref = (await fetchReference(c.packshot))!;
      await Promise.all(
        ids.map((id, n) => {
          if (!todo.includes(id)) return;
          const { scene, headline, cta, angle } = r.drafts[n];
          return draw(`${brand}-${id}`, picturePrompt({ product: c.product, scene, kit: kitFor(c.brand), rules: [], template: templateById(id) }), [ref], { angle, headline, cta, scene });
        }),
      );
    }),
  );
}

/** The thumbnails: no store's product, so none is advertised in another store's app. */
async function thumbnails() {
  const refs: Record<string, [string, string]> = {
    bottle: ["Hand cream, 100 ml pump bottle", "A square product photo on plain white: one plain matte terracotta-orange pump bottle with a cream pump and a small blank cream label. No text or logo anywhere."],
    shirt: ["Overshirt", "A square product photo on plain white: one plain terracotta-orange cotton overshirt with buttons, laid flat and neat. No text or logo anywhere."],
  };
  const todo = TEMPLATES.filter((t) => wanted(`thumb-${t.id}`));
  if (!todo.length) return;
  const made: Record<string, Buffer> = {};
  await Promise.all(
    Object.entries(refs).map(async ([k, [, prompt]]) => {
      const file = `${RAW}/ref-${k}.png`;
      made[k] = existsSync(file) ? readFileSync(file) : (await callImageModel(MODEL, prompt, [])).png;
      writeFileSync(file, made[k]);
    }),
  );
  const kit = { name: "a small independent brand", colors: { primary: "#c8643c", accent: "#f0e2d0", background: "#f7f3ec" }, imageryStyle: "Natural light, warm, calm and uncluttered", voiceAdjectives: [] };
  await Promise.all(
    todo.map((t) => {
      const k = t.only?.includes("fashion") ? "shirt" : "bottle";
      return draw(`thumb-${t.id}`, picturePrompt({ product: { title: refs[k][0], productType: null }, scene: t.shot, kit, rules: [], template: t }), [made[k]]);
    }),
  );
}

async function main() {
  await Promise.all([realProducts(), thumbnails()]);
  writeFileSync(resultsFile, JSON.stringify(rows, null, 1));
}
void main();
