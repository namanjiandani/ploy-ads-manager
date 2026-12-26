// Own styles test (#325): does a style, typed or read from a picture, show up
// in the ad while the product stays itself, and the headline keep its room?
// Uses the app's own reader, writer, picture prompt and check. Run: README.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { draftTemplateBriefs } from "@/lib/briefs/draft";
import { callImageModel, fetchReference } from "@/lib/jobs/image";
import { checkPicture } from "@/lib/jobs/picture-check";
import { picturePrompt } from "@/lib/jobs/picture-prompt";
import { readStyle } from "@/lib/product-ads/styles";
import { styleTemplate } from "@/lib/product-ads/templates";
import { baseFor, PRODUCTS } from "../../evals/briefs/fixtures";
import { CASES, kitFor } from "../../evals/images/cases";

const only = process.argv.slice(2);
const OUT = "spikes/product-templates/out/styles";
const MODEL = "openai/gpt-image-2.6-sunburst" as const;
mkdirSync(OUT, { recursive: true });

const TYPED = { name: "Neon night", description: "Night street, neon pink and blue light on wet ground, glossy reflections, bold and a little moody." };
/** A picture with its own product and words in it, to see that neither comes through. */
const REFERENCE = "A paper-craft advertising picture: a green soda can labelled FIZZO stands among layered cut-paper waves and clouds in teal, cream and orange, soft shadows between the layers, with the words SUMMER SALE cut out of paper above it.";

async function main() {
  const refFile = `${OUT}/reference.jpg`;
  if (!existsSync(refFile)) writeFileSync(refFile, await sharp((await callImageModel(MODEL, REFERENCE, [])).png).resize({ width: 700 }).jpeg({ quality: 82 }).toBuffer());
  const saved = existsSync(`${OUT}/results.json`) ? JSON.parse(readFileSync(`${OUT}/results.json`, "utf8")) : null;
  const read = saved?.read ?? (await readStyle(readFileSync(refFile), { brandId: null }));
  console.log("read:", read);
  const styles = [styleTemplate({ id: "typed", ...TYPED }), styleTemplate({ id: "picture", ...read })];
  const rows: Record<string, unknown> = { ...saved, read };
  await Promise.all(
    ["loopy", "fishwife"].map(async (brand) => {
      const c = CASES.find((x) => x.kind === "generate" && x.brand === brand);
      if (c?.kind !== "generate") throw new Error(brand);
      const key = Object.keys(PRODUCTS).find((k) => PRODUCTS[k].title === c.product.title)!;
      const { base, allowed } = baseFor(key);
      const [r, ref] = await Promise.all([draftTemplateBriefs({ ...base, allowedAngles: allowed }, styles, [], { photoUrl: c.packshot, label: brand }), fetchReference(c.packshot)]);
      await Promise.all(
        styles.map(async (t, n) => {
          if (only.length && !only.includes(t.id)) return;
          const { scene, headline } = r.drafts[n];
          const img = await callImageModel(MODEL, picturePrompt({ product: c.product, scene, kit: kitFor(c.brand), rules: [], template: t }), [ref!]);
          await sharp(img.png).resize({ width: 540 }).jpeg({ quality: 82 }).toFile(`${OUT}/${brand}-${t.id}.jpg`);
          const check = await checkPicture(img.png);
          rows[`${brand}-${t.id}`] = { headline, scene, cost: img.costUsd, problems: check.ok ? check.check.problems : [check.error] };
          console.log(brand, t.id, `$${img.costUsd}`, headline, check.ok ? check.check.problems : check.error);
        }),
      );
    }),
  );
  writeFileSync(`${OUT}/results.json`, JSON.stringify(rows, null, 1));
}
void main();
