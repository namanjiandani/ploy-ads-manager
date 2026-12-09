// Art direction (art_direction@1, Track 5): the plan's shape, the angle →
// archetype defaults and the code checks. Pure, with relative imports only,
// so `pnpm test` runs it without the AI SDK; the model call is in
// ./art-direction.ts and the prompt lines it turns into are in
// src/lib/jobs/prompt.ts (image_generate@4).
import type { AdPlacement } from "../placement.ts";

export const ARCHETYPES = ["hero_still_life", "lifestyle_in_use", "flat_lay", "texture_macro", "color_block", "gift_moment"] as const;
export type Archetype = (typeof ARCHETYPES)[number];

export const CAMERA_ANGLES = ["eye_level", "three_quarter", "low_angle", "high_angle", "overhead"] as const;
export const CAMERA_DISTANCES = ["close_up", "medium", "wide"] as const;
export const POSITIONS = ["center", "center_left", "center_right", "lower_center"] as const;
export const TYPE_PLANS = ["negative_space", "color_band", "darkened_photo"] as const;
export type TypePlan = (typeof TYPE_PLANS)[number];
export type ProductPosition = (typeof POSITIONS)[number];

/** One brief's look. Stored in `ad_versions.brief_snapshot.art_direction`. */
export type ArtDirectionPlan = {
  /** The brief's angle, so a plan is matched to its brief. */
  angle: string;
  archetype: Archetype;
  camera: { angle: (typeof CAMERA_ANGLES)[number]; distance: (typeof CAMERA_DISTANCES)[number] };
  product: {
    /** The product's height as a percent of the image height. */
    frame_share: number;
    position: ProductPosition;
    /** What it rests on or is held by. */
    resting_surface: string;
  };
  lighting: string;
  /** The backdrop behind the product. */
  surface: string;
  /** 0-3 generic objects, never with text or logos. */
  props: string[];
  /** A kit hex colour that leads the image, or "natural". */
  palette_lead: string;
  type_plan: TypePlan;
  /** One sentence: the brief's scene rewritten for this look. Null on a regenerate, whose rewritten brief scene wins. */
  scene: string | null;
};

/** Defaults, not rules: the model may pick another archetype when the brief's scene asks for it. */
export const ANGLE_ARCHETYPES: Record<string, Archetype[]> = {
  "problem-solution": ["lifestyle_in_use"],
  "social-proof": ["color_block", "hero_still_life"],
  gift: ["gift_moment", "flat_lay"],
  feature: ["texture_macro", "hero_still_life"],
  lifestyle: ["lifestyle_in_use"],
  offer: ["color_block"],
};

/**
 * Where the product may sit so the placement's text zones stay clear
 * (image_generate@3's layouts). Website: the hero zone is 26-70% of the
 * height (44 points), centred. Instagram: text takes 15-63%, so the product
 * sits low and at most 45% tall.
 */
export const PRODUCT_LIMITS: Record<AdPlacement, { maxShare: number; positions: ProductPosition[] }> = {
  website: { maxShare: 44, positions: ["center", "center_left", "center_right"] },
  instagram: { maxShare: 45, positions: ["lower_center"] },
};
export const MIN_SHARE = 25;
export const MAX_SHARE = 60;

/** Words that mean a prop carries text (unless it is said to be blank or plain). */
const TEXT_WORDS = /\b(text|texts|label(?:led|s)?|lettering|letters?|sign(?:s|age)?|writing|written|words?|typography|newspapers?|magazines?|books?|menus?|receipts?|posters?|cards?|notes?|tags?|stickers?|price tags?|packaging|calendar)\b/i;
const LOGO_WORDS = /\b(logos?|brand(?:ed|s)?|trademark|monogram(?:med)?)\b/i;
const BLANK = /\b(blank|plain|unprinted|unlabell?ed|unmarked|empty)\b/i;
/** Brand names image models like to add (and the store's own name, added per call). */
const KNOWN_BRANDS = ["apple", "iphone", "ipad", "macbook", "airpods", "samsung", "starbucks", "nike", "adidas", "le creuset", "chemex", "stanley", "yeti", "hydro flask", "nespresso", "kitchenaid", "smeg", "aesop", "glossier", "coca-cola", "coke", "pepsi", "instagram", "tiktok"];

/** Why a prop is not allowed, or null. */
export function propProblem(prop: string, brandName: string): string | null {
  const p = prop.trim();
  const lower = p.toLowerCase();
  const names = [...KNOWN_BRANDS, brandName.toLowerCase().trim()].filter((n) => n.length > 1);
  const brand = names.find((n) => new RegExp(`(?<![a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`).test(lower));
  if (brand) return `names a brand ("${brand}")`;
  if (LOGO_WORDS.test(p)) return "has a logo or branding";
  // A capitalised word after the first is usually a brand or product name.
  const words = p.split(/\s+/);
  const proper = words.slice(1).find((w) => /^[A-Z][a-z]/.test(w));
  if (proper) return `looks like a brand or product name ("${proper}")`;
  if (TEXT_WORDS.test(p) && !BLANK.test(p)) return "would carry text";
  return null;
}

const HEX = /^#[0-9a-f]{6}$/i;

/** The kit's hex colours, lower-cased. */
export function kitHexes(colors: Record<string, string | null | undefined> | null | undefined): string[] {
  return [...new Set(Object.values(colors ?? {}).filter((c): c is string => !!c && HEX.test(c.trim())).map((c) => c.trim().toLowerCase()))];
}

export type CheckContext = {
  /** The briefs' angles, in order. */
  angles: string[];
  kitColors: Record<string, string | null | undefined> | null;
  brandName: string;
  placement: AdPlacement;
};

/**
 * The code checks (art_direction@1), as sentences the model can act on.
 * Empty means the plans can be used.
 */
export function checkPlans(plans: ArtDirectionPlan[], ctx: CheckContext): string[] {
  const problems: string[] = [];
  if (plans.length !== ctx.angles.length) {
    problems.push(`Write exactly ${ctx.angles.length} plans, one per brief, in the briefs' order.`);
  }
  plans.forEach((p, i) => {
    const want = ctx.angles[i];
    if (want && p.angle !== want) problems.push(`Plan ${i + 1} is for the ${want} brief; set its angle to "${want}".`);
  });
  if (plans.length >= 2 && new Set(plans.map((p) => p.archetype)).size < 2) {
    problems.push(`All ${plans.length} plans use ${plans[0].archetype}; use at least two different archetypes so the set doesn't look the same.`);
  }
  const hexes = kitHexes(ctx.kitColors);
  const limits = PRODUCT_LIMITS[ctx.placement];
  for (const p of plans) {
    const who = `The ${p.angle} plan`;
    const lead = p.palette_lead.trim().toLowerCase();
    if (lead !== "natural" && !hexes.includes(lead)) {
      problems.push(`${who}'s palette_lead "${p.palette_lead}" isn't a kit colour; use one of ${hexes.length ? hexes.join(", ") : "(none)"} or "natural".`);
    }
    if (p.props.length > 3) problems.push(`${who} has ${p.props.length} props; use at most 3.`);
    for (const prop of p.props) {
      const why = propProblem(prop, ctx.brandName);
      if (why) problems.push(`${who}'s prop "${prop}" ${why}; props are plain generic objects with no text, logos or brand names.`);
    }
    const share = p.product.frame_share;
    if (!Number.isFinite(share) || share < MIN_SHARE || share > Math.min(MAX_SHARE, limits.maxShare)) {
      problems.push(`${who}'s frame_share ${share} is outside ${MIN_SHARE}-${Math.min(MAX_SHARE, limits.maxShare)}% (the product must fit between the text zones).`);
    }
    if (!limits.positions.includes(p.product.position)) {
      problems.push(`${who}'s product position "${p.product.position}" would overlap the text; use ${limits.positions.join(" or ")}.`);
    }
  }
  return problems;
}

/** How many different archetypes a set uses (the eval reports it per product). */
export function archetypeDiversity(plans: Pick<ArtDirectionPlan, "archetype">[]): number {
  return new Set(plans.map((p) => p.archetype)).size;
}
