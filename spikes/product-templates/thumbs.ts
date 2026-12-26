// The template thumbnails (#322): every template on one made-up product per
// kind, so a food store sees a tin and a case store sees a case. Each template
// has its own palette, or the tiles read as one picture. Run: see README.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { callImageModel } from "@/lib/jobs/image";
import { checkPicture } from "@/lib/jobs/picture-check";
import { picturePrompt } from "@/lib/jobs/picture-prompt";
import { templatesFor, templateThumb, THUMB_KINDS, type Template, type ThumbKind } from "@/lib/product-ads/templates";

const RAW = process.env.RAW_DIR!;
const MODEL = "openai/gpt-image-2.6-sunburst" as const;
const only = process.argv.slice(2);
mkdirSync(RAW, { recursive: true });

const PRODUCT: Record<ThumbKind, { title: string; ref: string; fit: Record<string, string> }> = {
  food: {
    title: "Tinned fish, one flat rectangular tin",
    ref: "one flat rectangular food tin with rounded corners and a ring pull, glossy sunflower-yellow, with a small blank white label",
    fit: {
      "in-use": "Hands lift a piece of fish with a fork from the open tin onto toast.",
      setting: "On a kitchen counter, by a cutting board and a lemon.",
      "made-of": "With fresh sardines on ice, lemon, olive oil and sea salt.",
      "flat-lay": "With crackers, a lemon half and a small fork.",
      splash: "Lemon slices and sprigs of dill fly in the splash.",
    },
  },
  beauty: {
    title: "Hand cream, pump bottle",
    ref: "one pump bottle, matte coral pink, with a white pump and a small blank white label",
    fit: {
      "in-use": "One hand presses the pump, the other catches the cream.",
      setting: "On a bathroom shelf, by a folded towel and a small plant.",
      "made-of": "With aloe leaves, almonds and a swirl of white cream.",
      "flat-lay": "With a cotton cloth, a wooden comb and a sprig of eucalyptus.",
      splash: "Orange slices and mint leaves fly in the splash.",
    },
  },
  fashion: {
    title: "Overshirt",
    ref: "one cotton overshirt with buttons, plain cobalt blue, laid flat and neat",
    fit: {
      "in-use": "A person buttons the shirt they are wearing while walking down a city street.",
      setting: "On a wooden hanger by a wardrobe, with a chair and boots.",
      "made-of": "With raw cotton bolls, a spool of blue thread and loose buttons.",
      "flat-lay": "Folded neatly, with a leather belt, sunglasses and a watch.",
    },
  },
  home: {
    title: "Stoneware mug",
    ref: "one stoneware mug with a round handle, glossy forest green, plain",
    fit: {
      "in-use": "Two hands hold the mug, steam rising.",
      setting: "On a breakfast table, by an open book and a small plate.",
      "made-of": "With a lump of raw clay, a potter's wooden tool and glaze powder.",
      "flat-lay": "With coffee beans, a spoon and a linen napkin.",
    },
  },
  tech: {
    title: "Phone case",
    ref: "one phone in a protective case seen from the back, the case in lavender with a simple cream wavy pattern, no logo",
    fit: {
      "in-use": "A hand holds the phone, its case facing us, on a busy street.",
      setting: "Leaning on a stack of books on a desk, by keys and a cup.",
      "made-of": "With swatches of soft silicone and small pigment dishes in the case's colours.",
      "flat-lay": "With keys, earphones and a small notebook.",
    },
  },
};

/** Primary, accent and background for each template's set: neighbours on the page should differ. */
const PALETTE: Record<string, [string, string, string]> = {
  studio: ["#b9d3ea", "#ffffff", "#b9d3ea"],
  floating: ["#f4a7b9", "#ffffff", "#f4a7b9"],
  "in-use": ["#7a9e7e", "#f3efe4", "#dfe8dc"],
  setting: ["#8c5a3c", "#e9d8c4", "#c9a78a"],
  "flat-lay": ["#3f5f8a", "#f1f1ee", "#8fa9c9"],
  "made-of": ["#e8c547", "#ffffff", "#f3dd8d"],
  "on-model": ["#d9cfe8", "#ffffff", "#d9cfe8"],
  "golden-hour": ["#d9793f", "#ffd9a0", "#e8a765"],
  "colour-pop": ["#ff4fa3", "#ffd400", "#ff4fa3"],
  splash: ["#4fb3e8", "#ffffff", "#8fd3f5"],
  "paper-craft": ["#2f8f83", "#f4a259", "#f6ead2"],
  clay: ["#8ec5a4", "#f2a7a0", "#f9d98c"],
  podium: ["#c9b8e8", "#f5d6c6", "#efe7f8"],
  "in-bloom": ["#e7a6bd", "#ffffff", "#e9efe2"],
  "in-my-bag": ["#a8322d", "#f0e6da", "#cfd8d2"],
};

async function draw(kind: ThumbKind, t: Template, ref: Buffer) {
  const p = PRODUCT[kind];
  const [primary, accent, background] = PALETTE[t.id] ?? [];
  const prompt = picturePrompt({
    product: { title: p.title, productType: null },
    scene: [t.shot, p.fit[t.id]].filter(Boolean).join(" "),
    kit: { name: "a small independent brand", colors: primary ? { primary, accent, background } : null, imageryStyle: "Clean, colourful and true to life", voiceAdjectives: [] },
    rules: [],
    template: t,
  });
  try {
    const img = await callImageModel(MODEL, prompt, [ref]);
    writeFileSync(`${RAW}/${kind}-${t.id}.png`, img.png);
    mkdirSync(`public/templates/${kind}`, { recursive: true });
    await sharp(img.png).resize({ width: 480 }).jpeg({ quality: 78, mozjpeg: true }).toFile(`public${templateThumb(t.id, kind)}`);
    const check = await checkPicture(img.png);
    console.log(kind, t.id, `$${img.costUsd}`, check.ok ? check.check.problems : check.error);
  } catch (e) {
    console.log(kind, t.id, "FAILED", String(e));
  }
}

/** Arguments: a kind (`tech`), a template (`studio`) or one picture (`tech-studio`). None: the missing ones. */
async function main() {
  await Promise.all(
    THUMB_KINDS.map(async (kind) => {
      const todo = templatesFor(kind).filter((t) => (!only.length && !existsSync(`public${templateThumb(t.id, kind)}`)) || [kind, t.id, `${kind}-${t.id}`].some((n) => only.includes(n)));
      if (!todo.length) return;
      const file = `${RAW}/ref-${kind}.png`;
      if (!existsSync(file)) writeFileSync(file, (await callImageModel(MODEL, `A square product photo on plain white: ${PRODUCT[kind].ref}. No text or logo anywhere.`, [])).png);
      const ref = readFileSync(file);
      await Promise.all(todo.map((t) => draw(kind, t, ref)));
    }),
  );
}
void main();
