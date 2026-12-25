// Picture test (spec §4.4, R11 D14): the app's own scene writer, picture
// prompt and picture check, on 3 stores x 4 scenes x 2 image models. No
// database. Run: see README.md.
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { draftBriefs } from "@/lib/briefs/draft";
import type { BriefDraft } from "@/lib/briefs/prompt";
import { callImageModel, fetchReference, type ImageModelId } from "@/lib/jobs/image";
import { checkPicture } from "@/lib/jobs/picture-check";
import { picturePrompt } from "@/lib/jobs/picture-prompt";
import { baseFor, PRODUCTS } from "../../evals/briefs/fixtures";
import { CASES, kitFor } from "../../evals/images/cases";

const OUT = "spikes/picture-test/out";
const RAW = process.env.RAW_DIR!;
const MODELS: ImageModelId[] = ["openai/gpt-image-2.6-sunburst", "google/gemini-nano-banana-2.1"];
mkdirSync(RAW, { recursive: true });
const cases = CASES.filter((c) => c.kind === "generate" && ["loopy", "fishwife", "fellow"].includes(c.brand)).slice(0, 3);
const briefsFile = `${OUT}/briefs.json`;
const briefs: Record<string, BriefDraft[]> = existsSync(briefsFile) ? JSON.parse(readFileSync(briefsFile, "utf8")) : {};
const rows: unknown[] = [];
async function main() {
await Promise.all(
  cases.map(async (c) => {
    if (c.kind !== "generate") return;
    const id = Object.keys(PRODUCTS).find((k) => PRODUCTS[k].title === c.product.title);
    if (!id) throw new Error(`no fixture for ${c.product.title}: ${Object.values(PRODUCTS).map((p) => p.title).join(" | ")}`);
    const { base, allowed } = baseFor(id);
    if (!briefs[c.brand]) {
      const t = Date.now();
      const r = await draftBriefs({ ...base, allowedAngles: allowed, count: 4 }, { photoUrl: c.packshot, label: c.brand });
      briefs[c.brand] = r.drafts;
      console.log(c.brand, "briefs", Date.now() - t, "ms", r.firstProblems);
    }
    const ref = (await fetchReference(c.packshot))!;
    const kit = kitFor(c.brand);
    await Promise.all(
      briefs[c.brand].flatMap((b, n) =>
        MODELS.map(async (model) => {
          const name = `${c.brand}-${n + 1}-${model.includes("sunburst") ? "sunburst" : "nano"}`;
          try {
            const img = await callImageModel(model, picturePrompt({ product: c.product, scene: b.scene, kit, rules: c.rules }), [ref]);
            writeFileSync(`${RAW}/${name}.png`, img.png);
            await sharp(img.png).resize({ width: 540 }).jpeg({ quality: 82 }).toFile(`${OUT}/${name}.jpg`);
            const check = await checkPicture(img.png);
            rows.push({ name, model, ms: img.ms, cost: img.costUsd, headline: b.headline, cta: b.cta, check: check.ok ? check.check : check });
            console.log(name, img.ms, img.costUsd, check.ok ? check.check.problems : check.error);
          } catch (e) {
            rows.push({ name, model, error: String(e) });
            console.log(name, "FAILED", String(e));
          }
        }),
      ),
    );
  }),
);
writeFileSync(briefsFile, JSON.stringify(briefs, null, 1));
writeFileSync(`${OUT}/results.json`, JSON.stringify(rows, null, 1));
}
void main();
