// The setup screen's data (spec §1.4): what the server loads for it, and what
// Confirm sends back. Shared by the server actions and the browser, so no
// server-only imports here.
import { z } from "zod";
import type {
  KitAudience,
  KitColors,
  KitField,
  KitFonts,
  KitLogo,
  KitVoice,
  LogoCandidate,
  ProofPoint,
  Provenance,
  SetAsideItem,
} from "@/lib/brand-kit";
import { LIMITS } from "@/lib/limits";
import { GOAL_PRESETS, type GoalPreset } from "@/lib/setup/goal-presets";

export type SetupMode = "brand_and_campaign" | "campaign_only";

/** The editable kit fields, as the form holds them. */
export type KitDraft = {
  name: string;
  logo: KitLogo | null;
  colors: KitColors;
  fonts: KitFonts;
  one_liner: string;
  audience: KitAudience;
  voice: KitVoice;
  imagery_style: string;
  default_cta: string;
  proof_points: ProofPoint[];
};

/** One catalog row, trimmed to what the cards and the picker show. */
export type SetupProduct = {
  id: string;
  title: string;
  productType: string | null;
  price: number | null;
  compareAtPrice: number | null;
  available: boolean;
  image: string | null;
  /** Largest photo under `LIMITS.smallPhotoPx`: pickable, with a warning (R9 D3). */
  smallPhoto: boolean;
  /** For the picker's search, badges and chips (spec §1.4b). */
  tags: string[];
  bestseller: boolean;
  isNew: boolean;
  /** The newest other campaign this product is in, for the "In <campaign>" badge. */
  usedIn: string | null;
};

export type CampaignDraft = {
  id: string;
  name: string;
  goal: string;
  /** The goal chip picked, if any (R9 D6). */
  goalPreset: GoalPreset | null;
  offer: { text: string; code: string; ends_at: string };
  products: { product_id: string; reason: string | null }[];
  /** Briefs per product, 1–6 (R9 D5). Saved as `campaigns.ideas_per_product`. */
  ideasPerProduct: number;
};

export type SetupData = {
  brandId: string;
  domain: string;
  currency: string | null;
  kit: KitDraft;
  provenance: Provenance;
  setAside: SetAsideItem[];
  /** Every product of the store, for the cards and the picker. */
  products: SetupProduct[];
  /** Available products with a packshot, best first (research's ranking): swap suggestions come from here. */
  rankedIds: string[];
  /** What "Suggest products for me" fills in (R9 D1): picks with a reason, varied by product type. */
  suggestions: { product_id: string; reason: string | null }[];
  campaign: CampaignDraft;
  /** A product name chat gave that matched nothing: the search starts with it (R9 D10). */
  searchQuery: string;
  firecrawlSkipped: boolean;
  /** When the catalog was last read from the store (R7 D6). */
  catalogSyncedAt: string | null;
};

/** The new-campaign screen's catalog re-read (spec §1.4a, R7 D6). */
export type CatalogCheck =
  | { status: "fresh"; syncedAt: string }
  | {
      status: "synced";
      syncedAt: string;
      products: SetupProduct[];
      /** Picked products whose price or stock changed: flagged, never swapped. */
      changed: { id: string; oldPrice: number | null; wasAvailable: boolean }[];
    }
  | { status: "failed"; syncedAt: string | null };

// --- Confirm --------------------------------------------------------------

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const nullableText = (max = 2000) => z.string().trim().max(max);

const logoCandidate = z.object({
  url: z.url(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  source: z.enum(["og", "header", "upload"]),
});

export const KitInput = z.object({
  name: z.string().trim().min(1).max(200),
  logo: logoCandidate.extend({ candidates: z.array(logoCandidate).max(5) }).nullable(),
  colors: z.object({ primary: hex.nullable(), accent: hex.nullable(), background: hex.nullable(), text: hex.nullable() }),
  fonts: z.object({ heading: z.string().nullable(), body: z.string().nullable() }),
  one_liner: z.string().trim().min(1).max(LIMITS.oneLinerMaxChars),
  audience: z.object({ summary: nullableText(), segments: z.array(z.string().trim().min(1).max(80)).max(10) }),
  voice: z.object({
    adjectives: z.array(z.string().trim().max(40)).max(3),
    sample_lines: z.array(z.string()).max(10),
    avoid: z.array(z.string().trim().min(1).max(80)).max(30),
  }),
  imagery_style: nullableText(),
  default_cta: z.string().trim().max(LIMITS.ctaMaxChars),
  proof_points: z
    .array(z.object({ text: z.string().trim().min(1).max(300), source_quote: z.string(), source_url: z.string() }))
    .max(LIMITS.proofPointsMax),
});

const EDITABLE: [KitField, ...KitField[]] = [
  "name",
  "logo",
  "colors",
  "fonts",
  "one_liner",
  "proof_points",
  "audience",
  "voice",
  "imagery_style",
  "default_cta",
];

export const ConfirmInput = z.object({
  brandId: z.uuid(),
  /**
   * The kit as the brand check left it. Saved only while the kit is a draft:
   * the server reads `kit_status` and ignores this once the kit is approved
   * (R7 D2, D9). Kit edits after that go through the Brand kit tab.
   */
  kit: KitInput.nullable(),
  /** Fields the user changed: their provenance becomes `user`. */
  edited: z.array(z.enum(EDITABLE)),
  campaign: z.object({
    id: z.uuid(),
    name: z.string().trim().min(1).max(120),
    goal: nullableText(300),
    goalPreset: z.enum(GOAL_PRESETS).nullable(),
    offer: z.object({ text: nullableText(300), code: nullableText(60), ends_at: z.string().trim().max(10) }),
    products: z
      .array(z.object({ product_id: z.uuid(), reason: z.string().max(300).nullable() }))
      .min(LIMITS.productsPerCampaign.min)
      .max(LIMITS.productsPerCampaign.max),
    ideasPerProduct: z.number().int().min(LIMITS.briefsPerProduct.min).max(LIMITS.briefsPerProduct.max),
  }),
});
export type ConfirmInput = z.infer<typeof ConfirmInput>;

/** The Brand kit tab's Save (spec §1.8, R7 D3): the whole kit and the fields the user changed. */
export const SaveKitInput = z.object({
  brandId: z.uuid(),
  kit: KitInput,
  edited: z.array(z.enum(EDITABLE)),
  /** Fields accepted from Refresh from site (R7 D6): never one the user edited. */
  refreshed: z.array(z.enum(EDITABLE)).default([]),
});
export type SaveKitInput = z.input<typeof SaveKitInput>;

/** The output the client gives the `confirmSetup` tool call (spec §4.2). */
export type ConfirmSetupOutput = { campaignId: string };

/** Logos narrower than this get the "upload a sharp one" notice (spec §1.4). */
export const LOGO_MIN_WIDTH = 200;
export const LOGO_MAX_BYTES = 3 * 1024 * 1024;
export const LOGO_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;

/** No logo, or one measured narrower than 200 px. An unmeasured one (often an SVG) gets the benefit of the doubt. */
export function needsSharperLogo(logo: Pick<LogoCandidate, "width"> | null): boolean {
  return !logo || (logo.width !== null && logo.width < LOGO_MIN_WIDTH);
}
