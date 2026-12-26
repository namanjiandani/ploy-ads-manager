// Draws the "In use" template three ways with the app's own writer, picture
// prompt and picture check. No database. Resumable: only missing pictures are
// drawn. Run: see README.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { draftTemplateBriefs } from "@/lib/briefs/draft";
import { allowedAngles } from "@/lib/briefs/rules";
import { callImageModel, fetchReference } from "@/lib/jobs/image";
import { checkPicture } from "@/lib/jobs/picture-check";
import { picturePrompt } from "@/lib/jobs/picture-prompt";
import { BRANDS } from "../../evals/briefs/fixtures";
import { kitFor } from "../../evals/images/cases";
import { CASES, VARIANTS } from "./cases";

type Row = { scene: string; ms?: number; cost?: number | null; tone?: string; problems?: string[] };
type StoreProduct = { title: string; body_html: string | null; product_type: string; tags: string[] };

const RAW = process.env.RAW_DIR!;
const FILE = "spikes/in-use/out/results.json";
const MODEL = "openai/gpt-image-2.6-sunburst" as const;
mkdirSync(RAW, { recursive: true });
const only = process.argv.slice(2);
const rows: Record<string, Row> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
const save = () => writeFileSync(FILE, JSON.stringify(rows, null, 1));

async function main() {
  const stores = Object.fromEntries(await Promise.all([...new Set(CASES.map((c) => c.store))].map(async (s) => [s, (await (await fetch(`https://${s}/products.json?limit=250`)).json()).products as StoreProduct[]] as const)));
  await Promise.all(
    CASES.map(async (c) => {
      const product = stores[c.store].find((x) => x.title === c.title);
      if (!product) return console.log("FAILED", c.id, "not in the store's products.json");
      const b = BRANDS[c.brand];
      const type = product.product_type || null;
      const description = String(product.body_html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1500);
      const ref = (await fetchReference(c.ref))!;
      const write = async (shot: string) => {
        const r = await draftTemplateBriefs(
          {
            brand: b.kit,
            campaign: { name: null, about: null, goal: null, offer: null },
            product: { title: c.title, type, tags: product.tags, priceLine: null, description, benefits: [], imageAlts: [], thin: true },
            avoid: b.avoid,
            rules: [],
            allowedAngles: allowedAngles({ hasOffer: false, hasProofPoints: b.kit.proofPoints.length > 0 }),
          } as Parameters<typeof draftTemplateBriefs>[0],
          [{ name: "In use", shot }],
          [],
          { photoUrl: c.ref, label: c.id },
        );
        return r.drafts[0].scene;
      };
      // Variants with the same shot share a scene, so A and B differ only in the look.
      const scenes = new Map<string, Promise<string>>();
      await Promise.all(
        Object.entries(VARIANTS).map(async ([v, t]) => {
          const name = `${c.id}-${v}`;
          if (only.length && !only.some((o) => name.includes(o))) return;
          if (rows[name]?.problems) return;
          try {
            if (!scenes.has(t.shot)) {
              const kept = Object.entries(VARIANTS).find(([k, x]) => x.shot === t.shot && rows[`${c.id}-${k}`]?.scene);
              scenes.set(t.shot, kept ? Promise.resolve(rows[`${c.id}-${kept[0]}`].scene) : write(t.shot));
            }
            rows[name] = { scene: await scenes.get(t.shot)! };
            save();
            const img = await callImageModel(MODEL, picturePrompt({ product: { title: c.title, productType: type }, scene: rows[name].scene, kit: kitFor(c.brand), rules: [], template: t }), [ref]);
            writeFileSync(`${RAW}/${name}.png`, img.png);
            const k = await checkPicture(img.png);
            Object.assign(rows[name], { ms: img.ms, cost: img.costUsd, tone: k.ok ? k.check.tone : k.tone, problems: k.ok ? k.check.problems : [k.error] });
            save();
            console.log(name, rows[name].problems);
          } catch (e) {
            console.log("FAILED", name, String(e).slice(0, 300));
          }
        }),
      );
    }),
  );
  const done = Object.values(rows).filter((r) => r.problems);
  console.log(done.length, "pictures, $", done.reduce((s, r) => s + (r.cost ?? 0), 0).toFixed(2));
}
void main();
