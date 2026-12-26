// The product ad templates (spec §1.5c, R13): each one is a shot the brief
// writer fits to the product, and makes one ad. Pure, so the browser, the
// server and the tests share it. Every template passed the test in
// spikes/product-templates.

import { LIMITS } from "../limits.ts";

export type ProductKind = "food" | "beauty" | "fashion" | "home" | "tech" | "general";

export type Template = {
  id: string;
  name: string;
  group: "shots" | "styles";
  /** What the scene must be. The brief writer fits it to the product. */
  shot: string;
  /** Replaces the picture prompt's opening, when it isn't a plain photo on location. */
  look?: string;
  /** Replaces the picture prompt's framing, when the camera isn't a step back at eye level. */
  framing?: string;
  /** Only offered for these products. Absent: all. */
  only?: ProductKind[];
};

/** The top of every template's frame: calm, and part of the picture (S2: asking for "empty space" paints a band). */
const CALM_TOP = "Nothing important happens in the top third: only that same background, with its natural texture and light falloff. No flat panel, band, border or hard horizontal line.";

const STUDIO = "A vertical 9:16 commercial photograph, shot in a studio by an advertising photographer: one real, continuous photo from edge to edge.";

const LIST = [
  {
    id: "studio",
    name: "Studio",
    group: "shots",
    look: STUDIO,
    shot: "A clean studio shot. The product stands alone on a seamless paper backdrop in one colour from the brand's palette, with soft directional light and a gentle shadow. No props, no people, no room.",
  },
  {
    id: "floating",
    name: "Floating",
    group: "shots",
    look: STUDIO,
    shot: "The product floats in mid-air at a slight tilt before a seamless studio backdrop in one of the brand's colours, with a soft shadow on the backdrop. Nothing holds it, and there are no strings, props or people.",
    framing: `Framing: the product hangs in the lower middle of the frame, its top edge just above the centre, with clear air under it. The backdrop carries on up to the top edge as one real, softly lit studio backdrop. ${CALM_TOP}`,
  },
  {
    id: "in-use",
    name: "In use",
    group: "shots",
    shot: "A person using the product the way the facts say it's used, caught mid-moment. Show the hands, and the face only when the use needs it. The product is the sharpest thing in the frame.",
  },
  {
    id: "setting",
    name: "In its setting",
    group: "shots",
    shot: "The product at rest in the real place its owner keeps or uses it, with two or three everyday things around it. Lived-in and believable. No people.",
  },
  {
    id: "flat-lay",
    name: "Flat lay",
    group: "shots",
    shot: "Seen straight from above: the product laid on one plain surface (linen, wood, stone or paper), with three or four small things that belong with it beside and below it. The upper third of the surface is bare.",
    framing: `Framing: the camera looks straight down. The product and the things around it sit in the middle and lower part of the frame, starting below the top third. The same bare surface carries on up to the top edge. ${CALM_TOP}`,
  },
  {
    id: "made-of",
    name: "What it's made of",
    group: "shots",
    shot: "The product among the raw ingredients or materials that the product facts name, fresh and tactile, arranged around its base and beside it. Use only ingredients or materials in the facts. If the facts name none, show its texture and finish up close in raking light instead.",
    framing: `Framing: the product stands in the lower middle of the frame, its top edge just above the centre, with the ingredients or materials around its base and never above it. The plain background behind them carries on up to the top edge. ${CALM_TOP}`,
  },
  {
    id: "on-model",
    name: "On a model",
    group: "shots",
    only: ["fashion"],
    look: STUDIO,
    shot: "A model wearing the product in a simple studio, relaxed and natural, before a plain backdrop. Frame the part of the body that wears it, and say which part that is. The rest of the outfit is plain, so the product stands out.",
  },
  {
    id: "cozy-winter",
    name: "Cozy winter",
    group: "styles",
    shot: "A cold, bright winter's day: the product on snow or a frosted wooden ledge, soft snowfall, blurred snowy pines far behind it. Warm and inviting, not bleak. No holiday decorations.",
  },
  {
    id: "on-ice",
    name: "On ice",
    group: "styles",
    shot: "The product stands on crushed ice with a few large clear ice blocks beside it, frost and tiny water droplets catching crisp, cool light, before a pale, icy backdrop. The product isn't frozen inside the ice, and every side of it stays easy to see.",
  },
  {
    id: "golden-hour",
    name: "Golden hour",
    group: "styles",
    shot: "Low, warm evening sun from one side: the product on a sunlit surface, with long soft shadows of leaves or a window falling across a plain, warm wall behind it.",
  },
  {
    id: "watercolour",
    name: "Watercolour",
    group: "styles",
    shot: "The real product, photographed, set in a hand-painted watercolour world: loose washes in the brand's colours, with a few painted shapes from the product's own story around its base. The paint thins to bare paper higher up.",
    look: "A vertical 9:16 advertising image that combines a real photograph of the product with a hand-painted watercolour background on textured paper.",
    framing: "Framing: the product stands in the lower middle of the frame, its top edge just above the centre, sharp and photographic, never painted. The painted shapes stay around it and below its top edge. Above it, one very pale wash fades into the paper's own grain up to the top edge, with no hard line, band or border.",
  },
  {
    id: "in-my-bag",
    name: "In my bag",
    group: "styles",
    shot: "The product half out of an open everyday tote or bag on a chair or bench, with one or two ordinary belongings beside it, in natural daylight. At least three quarters of the product is visible. If it's too big for a bag, it stands beside the bag, ready to go.",
  },
] satisfies Template[];

export const TEMPLATES: readonly Template[] = LIST;
export type TemplateId = (typeof LIST)[number]["id"];

const byId = new Map(TEMPLATES.map((t) => [t.id, t]));
export const templateById = (id: string | null | undefined): Template | undefined => (id ? byId.get(id) : undefined);

/** The kinds with their own thumbnails: each shows one made-up product, so a case store doesn't see hand cream. */
export const THUMB_KINDS = ["food", "beauty", "fashion", "home", "tech"] as const;
export type ThumbKind = (typeof THUMB_KINDS)[number];

/** A template's example picture for a kind of product. */
export function templateThumb(id: string, kind: ProductKind): string {
  const only = templateById(id)?.only;
  const shown = only && !only.includes(kind) ? only[0] : kind;
  return `/templates/${shown === "general" ? "home" : shown}/${id}.jpg`;
}

const KINDS: [Exclude<ProductKind, "general">, RegExp][] = [
  // Cases, bags and bottles are named after what they go with, so they are ruled out first (kindOf).
  ["beauty", /\b(skin ?care|serum|moisturi[sz]er|cleanser|make-?up|lip ?(stick|balm|gloss)|mascara|shampoo|conditioner|perfume|fragrance|sunscreen|cosmetics?|beauty|lotion|body ?(wash|oil)|soap)\b/],
  ["fashion", /\b(apparel|clothing|clothes|shoes?|sneakers?|boots?|slippers?|sandals?|socks?|t-?shirts?|tees?|shirts?|hood(y|ie|ies)|sweat(er|ers|shirt|shirts)|jackets?|coats?|dress(es)?|skirts?|pants|trousers|jeans|leggings|shorts|hats?|caps?|beanies?|scarf|scarves|gloves|jewel(le)?ry|necklaces?|earrings?|bracelets?|rings?|sunglasses|swimwear|bikinis?|underwear|bras?|headbands?|knitwear)\b/],
  ["food", /\b(food|snacks?|seafood|tinned|canned|coffee beans?|coffee|teas?|chocolate|candy|sauces?|spices?|drinks?|beverages?|soda|juice|wine|beer|protein (powder|bar)s?|supplements?|gumm(y|ies)|oils?|honey|granola|cookies?|pasta)\b/],
  ["home", /\b(home|furniture|candles?|bedding|pillows?|blankets?|throws?|rugs?|lamps?|lighting|vases?|decor|kitchen|cookware|drinkware|mugs?|glassware|brewers?|kettles?|grinders?|towels?|planters?|posters?|prints?)\b/],
];
const TECH = /\b(phone|iphone|airpods?|tablet|ipad|laptop) (cases?|covers?|sleeves?|accessor(y|ies))\b|^cases?$|\b(chargers?|power ?banks?|headphones|earbuds|earphones)\b/;
const NOT_WHAT_IT_SAYS = /\b(phone )?cases?\b|\baccessor(y|ies)\b|\bgift cards?\b/;

/** What sort of product it is, from Shopify's type first, then its title. Only decides which templates are suggested. */
export function kindOf(p: { productType: string | null; title: string }): ProductKind {
  for (const text of [p.productType, p.title]) {
    const t = text?.toLowerCase() ?? "";
    if (TECH.test(t)) return "tech";
    if (NOT_WHAT_IT_SAYS.test(t)) return "general";
    const hit = KINDS.find(([, re]) => re.test(t));
    if (hit) return hit[0];
  }
  return "general";
}

/** Every kind's templates, best first, each with the reason the shopkeeper reads. */
const RANKED: Record<ProductKind, [TemplateId, string][]> = {
  food: [
    ["made-of", "Shows what's in it"],
    ["on-ice", "Looks fresh and cold"],
    ["in-use", "Shows it being enjoyed"],
    ["flat-lay", "Sets the table around it"],
    ["studio", "Puts the packaging first"],
    ["watercolour", "Gives it a story"],
    ["setting", "At home in the kitchen"],
    ["floating", "Simple and eye-catching"],
    ["in-my-bag", "A snack for the road"],
  ],
  beauty: [
    ["made-of", "Shows what's in it"],
    ["floating", "Clean, like a beauty counter"],
    ["in-use", "Shows how it goes on"],
    ["watercolour", "Soft colour around it"],
    ["setting", "On the bathroom shelf"],
    ["studio", "Puts the packaging first"],
    ["on-ice", "Looks cool and fresh"],
    ["in-my-bag", "An everyday carry"],
    ["flat-lay", "Part of the routine"],
  ],
  fashion: [
    ["on-model", "Shows the fit"],
    ["in-use", "Worn in real life"],
    ["flat-lay", "Shows the whole outfit"],
    ["made-of", "Shows the fabric up close"],
    ["setting", "Part of their wardrobe"],
    ["studio", "Every detail, no distraction"],
    ["floating", "Simple and eye-catching"],
    ["watercolour", "Gives it a story"],
    ["in-my-bag", "Packed and ready to go"],
  ],
  home: [
    ["setting", "Shows it in a real home"],
    ["in-use", "Shows it doing its job"],
    ["made-of", "Shows the material up close"],
    ["studio", "Shows the shape clearly"],
    ["flat-lay", "Styled from above"],
    ["floating", "Simple and eye-catching"],
    ["watercolour", "Gives it a story"],
    ["in-my-bag", "Just bought, on its way home"],
  ],
  tech: [
    ["in-use", "Shows it in the hand"],
    ["floating", "Shows off the design"],
    ["in-my-bag", "An everyday carry"],
    ["flat-lay", "With the rest of the essentials"],
    ["studio", "Every detail, no distraction"],
    ["watercolour", "Plays up the pattern"],
    ["setting", "On a desk they'd recognise"],
    ["made-of", "Shows the finish up close"],
  ],
  general: [
    ["in-use", "Shows what it's for"],
    ["studio", "Every detail, no distraction"],
    ["setting", "Shows it in real life"],
    ["floating", "Simple and eye-catching"],
    ["flat-lay", "Styled from above"],
    ["watercolour", "Gives it a story"],
    ["in-my-bag", "Goes where they go"],
    ["made-of", "Shows the material up close"],
  ],
};

export type Suggestion = { id: TemplateId; reason: string };

/**
 * Six to start with: one for the season, then the best for the product.
 * Templates the product already has ads from come last, so coming back
 * suggests something new.
 */
export function suggestTemplates(kind: ProductKind, date: Date, used: ReadonlySet<string> = new Set()): Suggestion[] {
  const month = date.getMonth();
  const golden: [TemplateId, string] = ["golden-hour", "Warm, flattering light"];
  const winter = month === 11 || month <= 1;
  // Golden hour suits any month, so in winter it waits at the end of the list.
  const ranked = winter ? [["cozy-winter", "Right for the season"] as const, ...RANKED[kind], golden] : [golden, ...RANKED[kind]];
  const all = ranked.map(([id, reason]) => ({ id, reason }));
  return [...all.filter((s) => !used.has(s.id)), ...all.filter((s) => used.has(s.id))].slice(0, LIMITS.productTemplatesMax);
}

/** The templates offered for a product, in the order they're shown. */
export function templatesFor(kind: ProductKind): Template[] {
  return TEMPLATES.filter((t) => !t.only || t.only.includes(kind));
}

/**
 * A template's part of the picture prompt. Once the user has asked in their
 * own words for another picture, the scene decides the camera (the template
 * may say "from above" where they said "on a table"), and only the look holds.
 */
export function templatePrompt(t: Template, askedFor: boolean): Pick<Template, "look" | "framing"> {
  return { look: t.look, framing: askedFor && t.framing ? SCENE_FRAMING : t.framing };
}

const SCENE_FRAMING = `Framing: take the camera angle from the scene. The product sits in the middle and lower part of the frame, its top edge below the top third. The scene's own background carries on up to the top edge. ${CALM_TOP}`;

/**
 * One of the brand's own styles (#325) as a template. The style is words, so
 * it goes to the writer (which scene) and to the image model (which look).
 */
export function styleTemplate(s: { id: string; name: string; description: string }): Template {
  return {
    id: s.id,
    name: s.name,
    group: "styles",
    shot: `The shopkeeper's own style: "${s.description}" Write a scene that shows this exact product in that style. The style sets the light, colours, setting and mood; the product stays the one in the facts, even if the style mentions another.`,
    look: `A vertical 9:16 advertising image, one continuous picture from edge to edge, in this style: "${s.description}" The style is for the surroundings; the product itself stays real and true to its reference.`,
    framing: `${SCENE_FRAMING} Big or bright shapes the style brings (a sun, a sign, a flower) go beside or behind the product, never in the top third.`,
  };
}

/** A template by id, whether it's in the list or one of the brand's own. */
export function findTemplate(id: string | null | undefined, styles: { id: string; name: string; description: string }[]): Template | undefined {
  const own = styles.find((s) => s.id === id);
  return own ? styleTemplate(own) : templateById(id);
}

/** False for a template with its own look: the brand's picture style isn't in its prompt, so changing the style changes nothing. */
export function usesPictureStyle(template: string | null | undefined): boolean {
  if (!template) return true;
  // Not in the list: one of the brand's own styles, which has its own look.
  const t = templateById(template);
  return !!t && !t.look;
}
