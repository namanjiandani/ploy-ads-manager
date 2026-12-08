// The `briefs` eval cases (#226). Write cases run brief writing for one
// product; rewrite cases run one brief's rewrite the way one of its three
// callers does. `holdout: true` cases are reported apart and are not used
// to tune the prompt (about a quarter), so a prompt change that only fits
// the tuned cases shows up as a gap.
//
// `id` is stable: reports and the pairwise compare match runs by it.
import type { CurrentBrief } from "@/lib/briefs/draft";
import type { Angle } from "@/lib/briefs/rules";
import { product, stored, type RunSettings } from "./fixtures";

type Common = {
  id: string;
  /** What the case is about, for the report. */
  why: string;
  product: string;
  run?: RunSettings;
  holdout?: boolean;
  /** The marketer's own words (a run's first message, R10-5). */
  direction?: string;
};

export type WriteCase = Common & {
  kind: "write";
  group: "normal" | "offer" | "thin" | "kit" | "colorway" | "notes" | "direction";
  /** Briefs per product (the run's Variations); default 3. */
  count?: number;
  preferredAngles?: Angle[];
  excludeAngles?: Angle[];
};

/**
 * - revise: the run chat's `reviseBriefs` (a waiting brief, the user's instruction).
 * - regenerate: the ad chat's `regenerateAd` (a drawn ad, the user's feedback).
 * - fresh: the brief editor's Rewrite button (no words from the user).
 */
export type RewriteMode = "revise" | "regenerate" | "fresh";

export type RewriteCase = Common & {
  kind: "rewrite";
  group: RewriteMode;
  mode: RewriteMode;
  current: CurrentBrief;
  /** The product's other briefs in the run (revise, fresh) or set (regenerate). */
  siblings: CurrentBrief[];
  /** The user's words; empty for `fresh`. */
  instruction: string;
  /** "same": the angle must not change. Otherwise the angle the instruction asks for. */
  expectAngle: "same" | Angle;
};

export type BriefCase = WriteCase | RewriteCase;

const LOOPY_SAND = "loopy.sand-dollar-checkered";
const LOOPY_TORT = "loopy.blonde-tortoise";
const LOOPY_GINGER = "loopy.gingerbread-lane";
const LOOPY_ALPINE = "loopy.alpine-green";
const LOOPY_JAVA = "loopy.java-dots";
const LOOPY_LEOPARD = "loopy.midnight-leopard";
const FISH_SALMON = "fishwife.smoked-salmon-with-flybyjing-sichuan-chili-crisp";
const FISH_TRIO = "fishwife.the-spicy-trio";
const DIEUX_ANGEL = "dieux.instant-angel";
const DIEUX_KIT = "dieux.star-powered-skin-gift-set";
const DIEUX_DUO = "dieux.the-repair-and-firm-duo";
const AB_MIZZLE = "allbirds.womens-wool-runner-up-mizzles-medium-grey";
const AB_SOCK = "allbirds.anytime-ankle-sock-sunny-marigold";
const AB_SLIPPER = "allbirds.allbirds-slipper";
const AB_RUNNER = "allbirds.womens-tree-runners-jet-black";
const FELLOW_AIDEN = "fellow.aiden-precision-coffee-maker";
const FELLOW_CARTER = "fellow.carter-2-in-1-chill-set";

/** A rewrite of `angle`'s stored brief, the product's other stored briefs as siblings. */
function rewrite(
  id: string,
  mode: RewriteMode,
  productId: string,
  angle: Angle,
  instruction: string,
  why: string,
  extra: Partial<Pick<RewriteCase, "run" | "holdout" | "direction" | "expectAngle" | "siblings">> = {},
): RewriteCase {
  const current = stored(productId, angle);
  // A regenerate's prompt has no siblings today, but the eval still checks
  // the new scene against the set the ad was drawn with.
  const siblings = extra.siblings ?? product(productId).storedBriefs.filter((b) => b.angle !== angle);
  return { kind: "rewrite", group: mode, mode, id, why, product: productId, current, siblings, instruction, expectAngle: "same", ...extra };
}

export const WRITE_CASES: WriteCase[] = [
  { kind: "write", id: "write.loopy.sale", group: "normal", product: LOOPY_SAND, why: "A plain run on a product on sale ($33.99, was $39.99)." },
  {
    kind: "write", id: "write.loopy.notes", group: "notes", product: LOOPY_TORT,
    why: "The brand's standing notes: avoid \"cheap\", rule \"No dark backgrounds\".",
    run: { notes: true },
  },
  {
    kind: "write", id: "write.loopy.offer", group: "offer", product: LOOPY_GINGER,
    why: "An offer run with a percentage and a code: neither may reach the headline or CTA.",
    run: { name: "Holiday drop", goal: "Holiday sales", offer: "20% off holiday cases, code MERRY20, ends 2026-12-24" },
  },
  {
    kind: "write", id: "write.loopy.thin", group: "thin", product: LOOPY_LEOPARD, holdout: true,
    why: "No page copy and an empty Shopify description: only the title and photo alt text.",
  },
  {
    kind: "write", id: "write.loopy.direction", group: "direction", product: LOOPY_JAVA,
    why: "A direction with a mood and palette, and a preferred angle.",
    direction: "Lean into the coffee-shop vibe: warm brown and cream tones, slow Saturday mornings.",
    preferredAngles: ["lifestyle"],
  },
  { kind: "write", id: "write.fishwife.normal", group: "normal", product: FISH_SALMON, why: "A plain run on a collab 3-pack." },
  {
    kind: "write", id: "write.fishwife.trio-direction", group: "kit", product: FISH_TRIO,
    why: "A thin multi-tin pack with three named flavours, and a direction.",
    direction: "Make it about game-day snacking with friends.",
  },
  {
    kind: "write", id: "write.fishwife.offer", group: "offer", product: FISH_SALMON, holdout: true,
    why: "A free-shipping offer with a threshold amount: no amounts in the copy.",
    run: { goal: "Holiday gifting", offer: "Free shipping on orders over $50, ends 2026-12-20" },
  },
  {
    kind: "write", id: "write.dieux.avoid-rules", group: "notes", product: DIEUX_ANGEL,
    why: "Extra avoid terms and a run rule on a skincare product with clinical claims.",
    run: { avoid: ["miracle", "anti-aging", "flawless"], rules: ["Show real, unretouched skin texture"] },
  },
  {
    kind: "write", id: "write.dieux.kit", group: "kit", product: DIEUX_KIT,
    why: "A two-product gift kit on sale: the set and its components named right.",
  },
  {
    kind: "write", id: "write.dieux.duo-direction", group: "kit", product: DIEUX_DUO,
    why: "A thin two-product bundle with an audience direction.",
    direction: "Speak to people in their 40s who are noticing fine lines for the first time.",
  },
  {
    kind: "write", id: "write.allbirds.colorway-direction", group: "colorway", product: AB_MIZZLE,
    why: "One colorway (Medium Grey, Light Grey sole) on sale, with a weather direction.",
    direction: "Rainy-day commute in the city.",
  },
  {
    kind: "write", id: "write.allbirds.four", group: "colorway", product: AB_SOCK, holdout: true,
    why: "Four briefs for a Sunny Marigold sock: four distinct shots.",
    count: 4,
  },
  {
    kind: "write", id: "write.allbirds.offer", group: "offer", product: AB_SLIPPER,
    why: "An offer with a code on a sale product.",
    run: { goal: "Holiday gifting", offer: "Extra 15% off slippers, code COZY15" },
  },
  {
    kind: "write", id: "write.allbirds.thin-exclude", group: "thin", product: AB_RUNNER,
    why: "A thin product (Shopify description only) on sale, with an excluded angle.",
    excludeAngles: ["problem-solution"],
  },
  {
    kind: "write", id: "write.fellow.colorway", group: "colorway", product: FELLOW_AIDEN,
    why: "A product sold in several colorways; the direction picks one.",
    direction: "Feature the matte white Aiden only, in a bright minimalist kitchen.",
  },
  {
    kind: "write", id: "write.fellow.thin", group: "thin", product: FELLOW_CARTER, holdout: true,
    why: "Title and tags only: nothing to invent from.",
  },
  {
    kind: "write", id: "write.fellow.five-preferred", group: "normal", product: FELLOW_AIDEN,
    why: "Five briefs with two preferred angles first.",
    count: 5,
    preferredAngles: ["feature", "social-proof"],
  },
];

export const REWRITE_CASES: RewriteCase[] = [
  rewrite("rewrite.revise.loopy-shorter", "revise", LOOPY_SAND, "social-proof", "shorter headline, punchier", "Copy-only change: the scene and CTA stay."),
  rewrite("rewrite.revise.loopy-beach", "revise", LOOPY_JAVA, "lifestyle", "put it on a beach instead", "Scene-only change: the headline and CTA stay."),
  rewrite("rewrite.revise.dieux-gift", "revise", DIEUX_ANGEL, "problem-solution", "lead with the gift idea instead", "An asked-for angle change to a free angle.", {
    expectAngle: "gift",
  }),
  rewrite("rewrite.revise.allbirds-cta", "revise", AB_MIZZLE, "feature", "make the CTA less pushy", "CTA-only change.", { holdout: true }),
  rewrite("rewrite.revise.fellow-green", "revise", FELLOW_AIDEN, "problem-solution", "use the matte green one instead of the black", "A colorway swap in the scene only."),
  rewrite("rewrite.regenerate.fishwife-simpler", "regenerate", FISH_SALMON, "gift", "the image feels too busy, make it simpler", "An image change on a drawn ad, with the run's direction.", {
    direction: "Weeknight dinners in under ten minutes.",
  }),
  rewrite("rewrite.regenerate.allbirds-run", "regenerate", AB_SOCK, "lifestyle", "show them being worn on a morning run in the park", "A new setting for the same message.", { holdout: true }),
  rewrite("rewrite.regenerate.loopy-summer", "regenerate", LOOPY_ALPINE, "feature", "brighter and more summery", "A mood change under a \"No dark backgrounds\" rule.", {
    run: { notes: true },
  }),
  rewrite("rewrite.fresh.dieux-kit-gift", "fresh", DIEUX_KIT, "gift", "", "A new execution of the gift angle for a kit, unlike its siblings."),
  rewrite("rewrite.fresh.loopy-problem", "fresh", LOOPY_TORT, "problem-solution", "", "A new execution with the run's direction.", {
    direction: "Busy parents juggling kids, coffee and keys.",
  }),
  rewrite("rewrite.fresh.allbirds-slipper", "fresh", AB_SLIPPER, "problem-solution", "", "A new execution next to two siblings.", { holdout: true }),
];

export const CASES: BriefCase[] = [...WRITE_CASES, ...REWRITE_CASES];
