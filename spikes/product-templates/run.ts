// Product templates test (R13): the app's own writer, picture prompt and
// check, for 12 templates on 4 real products. No database. Run: see README.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { draftTemplateBriefs } from "@/lib/briefs/draft";
import { callImageModel, fetchReference } from "@/lib/jobs/image";
import { checkPicture } from "@/lib/jobs/picture-check";
import { picturePrompt } from "@/lib/jobs/picture-prompt";
import { templateById } from "@/lib/product-ads/templates";
import { baseFor, PRODUCTS } from "../../evals/briefs/fixtures";
import { CASES, kitFor } from "../../evals/images/cases";

const OUT = "spikes/product-templates/out";
const RAW = process.env.RAW_DIR!;
const MODEL = "openai/gpt-image-2.6-sunburst" as const;
const only = process.argv.slice(2).filter((a) => a !== "bold");
const bold = process.argv.includes("bold");
const wanted = (n: string) => !only.length || only.some((o) => n.includes(o));
mkdirSync(RAW, { recursive: true });

const SETS: Record<string, string[]> = {
  loopy: ["floating", "in-my-bag", "golden-hour", "flat-lay", "watercolour", "in-use"],
  fishwife: ["studio", "made-of", "on-ice", "setting", "watercolour", "in-use"],
  dieux: ["studio", "floating", "made-of", "on-ice", "cozy-winter", "setting"],
  allbirds: ["on-model", "flat-lay", "cozy-winter", "golden-hour", "in-my-bag"],
};
/** The bold styles (#324), each on two products. */
const BOLD: Record<string, string[]> = {
  loopy: ["colour-pop", "liquid-metal", "neon-night", "clay", "larger-than-life", "comic"],
  fishwife: ["colour-pop", "splash", "paper-craft", "clay", "comic"],
  dieux: ["splash", "liquid-metal", "podium", "in-bloom"],
  allbirds: ["neon-night", "paper-craft", "podium", "larger-than-life", "in-bloom"],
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
    Object.entries(bold ? BOLD : SETS).map(async ([brand, ids]) => {
      const c = CASES.find((x) => x.kind === "generate" && x.brand === brand);
      if (c?.kind !== "generate") throw new Error(brand);
      const todo = ids.filter((id) => wanted(`${brand}-${id}`));
      if (!todo.length) return;
      const key = Object.keys(PRODUCTS).find((k) => PRODUCTS[k].title === c.product.title);
      if (!key) throw new Error(`no fixture for ${c.product.title}`);
      const { base, allowed } = baseFor(key);
      const t = Date.now();
      const r = await draftTemplateBriefs({ ...base, allowedAngles: allowed }, ids.map((id) => templateById(id)!), [], { photoUrl: c.packshot, label: brand });
      rows[`${brand}-writing${bold ? "-bold" : ""}`] = { ms: Date.now() - t, problems: r.firstProblems, rewrites: r.calls.length - 1 };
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

async function main() {
  await realProducts();
  writeFileSync(resultsFile, JSON.stringify(rows, null, 1));
}
void main();
