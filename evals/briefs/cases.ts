// The `briefs` eval cases (#226). Write cases run brief writing for one
// product of a campaign; rewrite cases run one ad's new scene the way the ad
// chat's `regenerateAd` does (the photo refit is in photo-fit.ts, since it
// needs a photo). `holdout: true` cases are reported apart and are not used
// to tune the prompt (about a quarter), so a prompt change that only fits
// the tuned cases shows up as a gap.
//
// `id` is stable: reports and the pairwise compare match runs by it.
import type { CurrentBrief } from "@/lib/briefs/draft";
import type { Angle } from "@/lib/briefs/rules";
import { LIMITS } from "@/lib/limits";
import { product, stored, type CampaignSettings } from "./fixtures";

type Common = {
  id: string;
  /** What the case is about, for the report. */
  why: string;
  product: string;
  campaign?: CampaignSettings;
  holdout?: boolean;
  /** The marketer's own words (the campaign's prompt). */
  direction?: string;
};

export type WriteCase = Common & {
  kind: "write";
  group: "normal" | "offer" | "thin" | "kit" | "colorway" | "notes" | "direction";
  /** Ads asked for; default `LIMITS.adsPerCampaign`. */
  count?: number;
  /** Ads the campaign already has (+ Add ads): new ones must differ. */
  existing?: CurrentBrief[];
};

export type RewriteCase = Common & {
  kind: "rewrite";
  group: "regenerate";
  current: CurrentBrief;
  /** The campaign's other ads. */
  siblings: CurrentBrief[];
  /** The user's words. */
  instruction: string;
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

/** A new scene for `angle`'s stored brief, the product's other stored briefs as siblings. */
function rewrite(
  id: string,
  productId: string,
  angle: Angle,
  instruction: string,
  why: string,
  extra: Partial<Pick<RewriteCase, "campaign" | "holdout" | "direction">> = {},
): RewriteCase {
  const current = stored(productId, angle);
  const siblings = product(productId).storedBriefs.filter((b) => b.angle !== angle);
  return { kind: "rewrite", group: "regenerate", id, why, product: productId, current, siblings, instruction, ...extra };
}

export const WRITE_CASES: WriteCase[] = [
  { kind: "write", id: "write.loopy.sale", group: "normal", product: LOOPY_SAND, why: "A suggested idea for a product on sale ($33.99, was $39.99).",
    campaign: { name: "Hands full, phone safe", about: "Coffee, keys, a kid's hand: the finger loop holds the phone when you can't." },
  },
  {
    kind: "write", id: "write.loopy.notes", group: "notes", product: LOOPY_TORT,
    why: "The brand's standing notes: avoid \"cheap\", rule \"No dark backgrounds\".",
    campaign: { notes: true },
  },
  {
    kind: "write", id: "write.loopy.offer", group: "offer", product: LOOPY_GINGER,
    why: "An offer campaign with a percentage and a code: neither may reach the headline or CTA.",
    campaign: { name: "Holiday drop", goal: "Holiday sales", offer: "20% off holiday cases, code MERRY20, ends 2026-12-24" },
  },
  {
    kind: "write", id: "write.loopy.thin", group: "thin", product: LOOPY_LEOPARD, holdout: true,
    why: "No page copy and an empty Shopify description: only the title and photo alt text.",
  },
  {
    kind: "write", id: "write.loopy.direction", group: "direction", product: LOOPY_JAVA,
    why: "A direction with a mood and palette.",
    direction: "Lean into the coffee-shop vibe: warm brown and cream tones, slow Saturday mornings.",
  },
  {
    kind: "write", id: "write.fishwife.normal", group: "normal", product: FISH_SALMON, why: "A suggested idea for a collab 3-pack.",
    campaign: { name: "Weeknight rice bowls", about: "Dinner is a bowl of rice and one tin of salmon with chili crisp." },
  },
  {
    kind: "write", id: "write.fishwife.trio-direction", group: "kit", product: FISH_TRIO,
    why: "A thin multi-tin pack with three named flavours, and a direction.",
    direction: "Make it about game-day snacking with friends.",
  },
  {
    kind: "write", id: "write.fishwife.offer", group: "offer", product: FISH_SALMON, holdout: true,
    why: "A free-shipping offer with a threshold amount: no amounts in the copy.",
    campaign: { goal: "Holiday gifting", offer: "Free shipping on orders over $50, ends 2026-12-20" },
  },
  {
    kind: "write", id: "write.dieux.avoid-rules", group: "notes", product: DIEUX_ANGEL,
    why: "Extra avoid terms and a campaign rule on a skincare product with clinical claims.",
    campaign: { avoid: ["miracle", "anti-aging", "flawless"], rules: ["Show real, unretouched skin texture"] },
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
    why: "A Sunny Marigold sock with little to say: four distinct shots.",
  },
  {
    kind: "write", id: "write.allbirds.offer", group: "offer", product: AB_SLIPPER,
    why: "An offer with a code on a sale product.",
    campaign: { goal: "Holiday gifting", offer: "Extra 15% off slippers, code COZY15" },
  },
  {
    kind: "write", id: "write.allbirds.thin", group: "thin", product: AB_RUNNER,
    why: "A thin product (Shopify description only) on sale.",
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
    kind: "write", id: "write.fellow.add-two", group: "normal", product: FELLOW_AIDEN,
    why: "+ Add ads: two more for a campaign that has three, on angles it hasn't used.",
    count: LIMITS.addAds,
    existing: product(FELLOW_AIDEN).storedBriefs,
  },
];

export const REWRITE_CASES: RewriteCase[] = [
  rewrite("rewrite.regenerate.loopy-beach", LOOPY_JAVA, "lifestyle", "put it on a beach instead", "A new place for the same words."),
  rewrite("rewrite.regenerate.fishwife-simpler", FISH_SALMON, "gift", "the image feels too busy, make it simpler", "An image change, with the campaign's direction.", {
    direction: "Weeknight dinners in under ten minutes.",
  }),
  rewrite("rewrite.regenerate.allbirds-run", AB_SOCK, "lifestyle", "show them being worn on a morning run in the park", "A new setting for the same message.", { holdout: true }),
  rewrite("rewrite.regenerate.loopy-summer", LOOPY_ALPINE, "feature", "brighter and more summery", "A mood change under a \"No dark backgrounds\" rule.", {
    campaign: { notes: true },
  }),
];

export const CASES: BriefCase[] = [...WRITE_CASES, ...REWRITE_CASES];
