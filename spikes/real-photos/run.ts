// Real photos test: the app's own writer, templates, picture prompt and check
// make two of today's ads per product. No database. Run: see README.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { draftTemplateBriefs } from "@/lib/briefs/draft";
import { allowedAngles } from "@/lib/briefs/rules";
import { callImageModel, fetchReference } from "@/lib/jobs/image";
import { checkPicture } from "@/lib/jobs/picture-check";
import { picturePrompt } from "@/lib/jobs/picture-prompt";
import { kindOf, templateById, type ProductKind } from "@/lib/product-ads/templates";
import { BRANDS } from "../../evals/briefs/fixtures";
import { kitFor } from "../../evals/images/cases";
import { PHOTOS } from "./photos";

type Row = { kind: ProductKind; headline: string; cta: string; scenes: Record<string, string>; drawn: Record<string, { ms: number; cost: number | null; tone: string; problems: string[] }> };
type StoreProduct = { title: string; body_html: string | null; product_type: string; tags: string[] };

const RAW = process.env.RAW_DIR!;
const FILE = "spikes/real-photos/out/results.json";
const MODEL = "openai/gpt-image-2.6-sunburst" as const;
mkdirSync(RAW, { recursive: true });
const only = process.argv.slice(2);
const rows: Record<string, Row> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};

/** The two best-ranked photographic templates the app suggests for each kind (bold styles left out). */
const SHOTS: Record<ProductKind, string[]> = {
  tech: ["in-use", "floating"],
  food: ["made-of", "in-use"],
  beauty: ["made-of", "in-use"],
  fashion: ["on-model", "in-use"],
  home: ["setting", "in-use"],
  general: ["in-use", "setting"],
};

const stores = new Map<string, Promise<{ products: StoreProduct[] }>>();
const store = (s: string) => {
  if (!stores.has(s)) stores.set(s, fetch(`https://${s}/products.json?limit=60`).then((r) => r.json()));
  return stores.get(s)!;
};

async function main() {
  const save = () => writeFileSync(FILE, JSON.stringify(rows, null, 1));
  await Promise.all(
    PHOTOS.filter((p) => !only.length || only.includes(p.id)).map(async (p) => {
      const product = (await store(p.store)).products.find((x) => x.title === p.title)!;
      const b = BRANDS[p.brand];
      const description = String(product.body_html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1500);
      const kind = kindOf({ productType: product.product_type || null, title: p.title });
      const templates = SHOTS[kind].map((id) => templateById(id)!);
      const refUrl = p.ref ?? p.url;
      // Resumable: the copy is written once and kept, and only missing pictures are drawn.
      if (!rows[p.id]) {
        const r = await draftTemplateBriefs(
          {
            brand: b.kit,
            campaign: { name: null, about: null, goal: null, offer: null },
            product: { title: p.title, type: product.product_type || null, tags: product.tags, priceLine: null, description, benefits: [], imageAlts: [], thin: true },
            avoid: b.avoid,
            rules: [],
            allowedAngles: allowedAngles({ hasOffer: false, hasProofPoints: b.kit.proofPoints.length > 0 }),
          } as Parameters<typeof draftTemplateBriefs>[0],
          templates,
          [],
          { photoUrl: refUrl, label: p.id },
        );
        rows[p.id] = { kind, headline: r.drafts[0].headline, cta: r.drafts[0].cta, scenes: Object.fromEntries(templates.map((t, n) => [t.id, r.drafts[n].scene])), drawn: {} };
        save();
      }
      const row = rows[p.id];
      const photo = (await fetchReference(p.url))!;
      writeFileSync(`${RAW}/${p.id}.jpg`, photo);
      const ref = p.ref ? (await fetchReference(p.ref))! : photo;
      await Promise.all(
        templates.map(async (t) => {
          if (row.drawn[t.id]) return;
          const img = await callImageModel(MODEL, picturePrompt({ product: { title: p.title, productType: product.product_type || null }, scene: row.scenes[t.id], kit: kitFor(p.brand), rules: [], template: t }), [ref]);
          writeFileSync(`${RAW}/${p.id}-${t.id}.png`, img.png);
          const c = await checkPicture(img.png);
          row.drawn[t.id] = { ms: img.ms, cost: img.costUsd, tone: c.ok ? c.check.tone : c.tone, problems: c.ok ? c.check.problems : [c.error] };
          save();
        }),
      );
      console.log(p.id, kind, "|", row.headline, "|", row.cta, "|", Object.values(row.drawn).map((d) => d.problems));
    }).map((x) => x.catch((e) => console.log("FAILED", String(e)))),
  );
}
void main();
