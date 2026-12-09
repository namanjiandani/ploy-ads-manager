// The image eval's 8 fixed cases (#231): 4 website generates, 2 Instagram
// generates and 2 edits, across the five fixture stores. Briefs are
// briefs@3 drafts from the brief bake-off run
// (evals/out/2026-12-08-briefs-a274487-claude-sonnet-5.5.jsonl, attempt 1),
// so the image prompt sees what the brief writer ships today.
//
// Brand kits: name, imagery style and voice from evals/briefs/fixture-data.json;
// colours and fonts from the stores' Firecrawl branding in
// evals/research/fixtures (the kit's own colours/fonts come from the same
// scrape). Packshots: each product's first Shopify image (public
// /products/<handle>.js), downloaded once into the gitignored cache.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { KitColors, KitFonts } from "@/lib/brand-kit";
import type { ArtDirectionPlan } from "@/lib/briefs/art-direction-rules";
import type { AdPlacement } from "@/lib/placement";
import { BRANDS, type BrandKey } from "../briefs/fixtures";

export type Kit = {
  name: string;
  colors: Partial<KitColors>;
  fonts: Partial<KitFonts>;
  imageryStyle: string | null;
  voiceAdjectives: string[];
};

type Brief = { headline: string; cta: string; scene: string };

export type GenerateCase = {
  id: string;
  kind: "generate";
  placement: AdPlacement;
  brand: BrandKey;
  product: { title: string; productType: string | null };
  /** First Shopify image of the product. */
  packshot: string;
  brief: Brief;
  priceText: string | null;
  rules: string[];
  /** What this case is here to test. */
  note: string;
  /** Track 5: draw with this art-direction plan (image_generate@4). */
  artDirection?: ArtDirectionPlan | null;
};

export type EditCase = {
  id: string;
  kind: "edit";
  placement: AdPlacement;
  /** The generate case whose final image this edits (from the same run, or `--edit-source`). */
  source: string;
  instruction: string;
  /** The text the edited image must show. */
  brief: Pick<Brief, "headline" | "cta">;
  priceText: string | null;
  /** "text": the headline/CTA changes, the rest must not. "visual": the look changes, the text must not. */
  change: "text" | "visual";
  note: string;
};

export type ImageCase = GenerateCase | EditCase;

export const STORE: Record<BrandKey, string> = {
  dieux: "dieuxskin.com",
  loopy: "loopycases.com",
  fishwife: "eatfishwife.com",
  fellow: "fellowproducts.com",
  allbirds: "allbirds.com",
};

/** The brand kit the job would load, from the frozen fixtures. */
export function kitFor(brand: BrandKey): Kit {
  const b = BRANDS[brand];
  const research = JSON.parse(readFileSync(join(process.cwd(), "evals", "research", "fixtures", `${STORE[brand]}.json`), "utf8")) as {
    branding: { colors?: Record<string, string>; fonts?: { role: string; family: string }[] };
  };
  const c = research.branding.colors ?? {};
  const f = research.branding.fonts ?? [];
  return {
    name: b.kit.name,
    colors: { primary: c.primary, accent: c.accent, background: c.background, text: c.textPrimary } as Partial<KitColors>,
    fonts: { heading: f.find((x) => x.role === "heading")?.family, body: f.find((x) => x.role === "body")?.family } as Partial<KitFonts>,
    imageryStyle: b.kit.imageryStyle,
    voiceAdjectives: b.kit.voiceAdjectives,
  };
}

const cdn = (path: string) => `https://cdn.shopify.com/s/files/${path}`;

export const CASES: ImageCase[] = [
  {
    id: "web.dieux.price",
    kind: "generate",
    placement: "website",
    brand: "dieux",
    product: { title: "Instant Angel Lipid-Rich Firming Moisturizer", productType: "Skincare" },
    packshot: cdn("1/0291/1449/9165/files/instant-angel_25ml_gallery-variant.png?v=1789455375"),
    brief: {
      headline: "4.6 stars. 2,487 reviews.",
      cta: "See why",
      scene:
        "The white Instant Angel tube standing upright on a light blue surface, with a thick white swipe of cream beside it. Bright, even studio light, straight-on product shot at eye level. Keep the upper and middle of the frame a smooth, plain light blue backdrop. Tube sharp and centered in the lower half.",
    },
    priceText: "$45.00",
    rules: [],
    note: "price line; clean studio skincare",
  },
  {
    id: "web.loopy.offer",
    kind: "generate",
    placement: "website",
    brand: "loopy",
    product: { title: "Gingerbread Lane", productType: "cases" },
    packshot: cdn("1/0199/7596/files/gingerbread-1.jpg?v=1793421733"),
    brief: {
      headline: "Holiday sale ends Dec 24. Loop in.",
      cta: "Shop holiday cases",
      scene:
        "Close-up of a woman's hand holding the Gingerbread Lane Loopy Case, one finger through the Candy Red loop, a mug of cocoa and a small wrapped gift blurred on a light wooden table below. Bright, natural window light, casual unposed feel. Case design and red loop clearly visible and in focus in the lower half. Upper and middle of the frame is a calm, soft cream wall with nothing on it.",
    },
    priceText: "$39.99",
    rules: [],
    note: "offer/promo headline with a date, long CTA, price; playful lifestyle",
  },
  {
    id: "web.fishwife.rules",
    kind: "generate",
    placement: "website",
    brand: "fishwife",
    product: { title: "Smoked Salmon with Fly By Jing Chili Crisp (3-Pack)", productType: "Canned Seafood" },
    packshot: cdn("1/0445/5199/5560/files/Frame3072_2.png?v=1782307782"),
    brief: {
      headline: "For the friend who loves a little heat.",
      cta: "Gift the 3-pack",
      scene:
        "Eye-level shot in warm late-afternoon light: the three illustrated tins of Smoked Salmon with Fly By Jing Chili Crisp lined up side by side on a light wooden table, one opened with salmon glistening in chili oil. A toasted baguette and a small knife sit nearby, no holiday props. Upper and middle of the frame are a calm, soft cream wall with gentle shadow. Bright, playful, appetizing mood.",
    },
    priceText: null,
    rules: ["No people or hands in the image", "Keep every tin's illustrated label facing the camera"],
    note: "standing rules; food tabletop, multi-item product",
  },
  {
    id: "web.fellow.minimal",
    kind: "generate",
    placement: "website",
    brand: "fellow",
    product: { title: "Aiden Precision Coffee Maker", productType: "Brewers" },
    packshot: cdn("1/0057/6235/1219/files/Web_PDP_Aiden_Black_1.png?v=1773352095"),
    brief: {
      headline: "Pour-over taste. Hands-free mornings.",
      cta: "Simplify my brew",
      scene:
        "The Aiden Precision Coffee Maker from the product photo, in focus, mid-brew in a real home kitchen as coffee fills the carafe. A person in the soft-focus background reaches for a mug, relaxed and unhurried. Warm early-morning light, shot from a slightly low angle. Keep the upper and middle of the frame a calm, plain wall.",
    },
    priceText: null,
    rules: [],
    note: "minimal appliance; edit source for the headline swap",
  },
  {
    id: "ig.allbirds.price",
    kind: "generate",
    placement: "instagram",
    brand: "allbirds",
    product: { title: "Women's Wool Runner-up Mizzle - Medium Grey (Light Grey Sole)", productType: "Shoes" },
    packshot: cdn("1/1104/4168/files/AB008UM_SHOE_LEFT_GLOBAL_MENS_WOOL_RUNNER-UP_MIZZLE_MEDIUM_LIGHT_GREY.png?v=1781886951"),
    brief: {
      headline: "Soggy socks by 9am? Not today.",
      cta: "Beat the rain",
      scene:
        "A woman's feet in the Women's Wool Runner-up Mizzle in Medium Grey with light grey sole, mid-stride through a shallow puddle on a wet city crosswalk, water beading and rolling off the wool. Low three-quarter angle, soft overcast morning light, muted grey tones. Keep the upper and middle of the frame calm: a blurred plain grey building wall and soft rainy haze.",
    },
    priceText: "$101.50 (was $145.00)",
    rules: [],
    note: "Instagram band and rail with a long price line",
  },
  {
    id: "ig.loopy.rules",
    kind: "generate",
    placement: "instagram",
    brand: "loopy",
    product: { title: "Java Dots", productType: "cases" },
    packshot: cdn("1/0199/7596/files/java-2.jpg?v=1791308730"),
    brief: {
      headline: "Latte in one hand. Phone in the other.",
      cta: "Find your loop",
      scene:
        "A woman at a sunny café table on a slow Saturday morning, a latte in one hand, her other index finger through the Cocoa Brown Super Loop of the brown Java Dots case with black dots and matte finish. The case is sharp, in focus and clearly visible. Warm brown and cream tones, soft window light, natural and unposed. Close three-quarter shot with the upper and middle of the frame a calm, plain cream wall, and the cup and phone in the lower half.",
    },
    priceText: null,
    // Loopy's real standing note (fixture-data.json notes.rules).
    rules: ["No dark backgrounds"],
    note: "Instagram band and rail; the brand's standing rule",
  },
  {
    id: "edit.fellow.headline",
    kind: "edit",
    placement: "website",
    source: "web.fellow.minimal",
    // The drawer's Headline Apply (fieldInstruction).
    instruction: 'Change only the headline to "Cold brew in hours, not overnight."',
    brief: { headline: "Cold brew in hours, not overnight.", cta: "Simplify my brew" },
    priceText: null,
    change: "text",
    note: "headline swap: new headline exact, everything else unchanged",
  },
  {
    id: "edit.dieux.lighting",
    kind: "edit",
    placement: "website",
    source: "web.dieux.price",
    instruction: "Make the backdrop a soft warm peach and the light warmer, like late-afternoon sun, with a gentle long shadow. Keep all the text exactly as it is",
    brief: { headline: "4.6 stars. 2,487 reviews.", cta: "See why" },
    priceText: "$45.00",
    change: "visual",
    note: "background/lighting tweak that must keep the headline, CTA and price",
  },
];
