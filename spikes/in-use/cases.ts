// What is under test: today's "In use" template against two rewrites, on the
// eight products the owner judged. Headlines and buttons are the ones from
// that first test, so only the picture differs.
import type { Template } from "@/lib/product-ads/templates";
import type { BrandKey } from "../../evals/briefs/fixtures";

type Variant = Pick<Template, "name" | "shot" | "look" | "framing">;

/** The owner said the rejected ads look fake or staged, so A changes what the person does. */
const REAL_ACTION =
  "One person really using the product, doing one simple, ordinary thing with it the way the facts say it's used. The product itself is what the hands are working with: it's never held up to the camera like a prop, held beside a face, or left standing there while something else is used. Hands hold it the way a real person would, at its real size, with its front still easy to see. Show the face only when the use needs it, and then absorbed in what they're doing, not posing or smiling for the camera. A real, slightly imperfect place, with only the things this use needs. If it's a set, one item is in use and the rest sit together close by.";

/** B is A, and the picture is a snapshot instead of an advertising shoot. */
const SNAPSHOT =
  "A vertical 9:16 candid photograph, one real, continuous photo from edge to edge, that looks like someone at home took it on a good phone: ordinary daylight with real shadows, true-to-life colours, natural skin with visible texture, everyday clothes and an ordinary, lived-in place. Nothing is styled, posed, polished or retouched.";

export const VARIANTS: Record<string, Variant> = {
  // Copied from templates.ts on 2026-12-25, so the test still runs once the template changes.
  old: { name: "In use", shot: "A person using the product the way the facts say it's used, caught mid-moment. Show the hands, and the face only when the use needs it. The product is the sharpest thing in the frame." },
  action: { name: "In use", shot: REAL_ACTION },
  snapshot: { name: "In use", shot: REAL_ACTION, look: SNAPSHOT },
};

/** `ref` is the picture the image model draws from. The first six were rejected, the last two accepted. */
export type Case = { id: string; brand: BrandKey; store: string; title: string; ref: string; headline: string; cta: string };
const cdn = (p: string) => `https://cdn.shopify.com/s/files/${p}`;

export const CASES: Case[] = [
  { id: "alpine", brand: "loopy", store: "loopycases.com", title: "Alpine Green", ref: cdn("1/0199/7596/files/alpine-2.jpg?v=1793422150"), headline: "Hands full? Your phone stays put.", cta: "Get in the Loop" },
  { id: "raspberry", brand: "loopy", store: "loopycases.com", title: "Raspberry Rose", ref: cdn("1/0199/7596/files/rose-5.jpg?v=1796749667"), headline: "Phone slipping again? Loop a finger in.", cta: "Find your loop" },
  { id: "trio", brand: "fishwife", store: "eatfishwife.com", title: "The Spicy Trio (3-Pack)", ref: cdn("1/0445/5199/5560/files/FishwifeBonIverandGreenTin0028.jpg?v=1750268389"), headline: "Chili crisp. Chili flakes. Hot pepper.", cta: "See the heat" },
  { id: "salmon", brand: "fishwife", store: "eatfishwife.com", title: "Smoked Salmon with Sweet & Spicy Zhong (3-Pack)", ref: cdn("1/0445/5199/5560/files/Frame3072.png?v=1778867054"), headline: "Smoked over beech, maple and birch.", cta: "See what's inside" },
  { id: "face", brand: "dieux", store: "dieuxskin.com", title: "Star-Powered Skin Kit", ref: cdn("1/0291/1449/9165/files/star-powered-skin-gift-set_gallery-variant-20260922-385eebfa.png?v=1790097364"), headline: "Redness, dark spots? Soften the look.", cta: "Shop the kit" },
  { id: "kettle", brand: "fellow", store: "fellowproducts.com", title: "Rebrew Corvo EKG Electric Kettle", ref: cdn("1/0057/6235/1219/products/0619_PolishedCorvo_Website_HomePage.png?v=1774046705"), headline: "Tea, oatmeal, pour-over. Pick your heat.", cta: "See the kettle" },
  { id: "tube", brand: "dieux", store: "dieuxskin.com", title: "Firm Revival 0.1% HydroRetinal™ Firming Serum", ref: cdn("1/0291/1449/9165/files/firmrevival2_gallery-06.png?v=1797013982"), headline: "0.1% retinal. Zero harsh side effects.", cta: "Meet Level 2" },
  { id: "espresso", brand: "fellow", store: "fellowproducts.com", title: "Rebrew Espresso Series 1", ref: cdn("1/0057/6235/1219/files/PDP-EspressoSeries1-CherryRed-05.png?v=1773352064"), headline: "Espresso feels fragile? Not anymore.", cta: "Meet Series 1" },
];
