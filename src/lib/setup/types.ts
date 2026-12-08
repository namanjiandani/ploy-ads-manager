// The setup screen's data (spec §1.4): what the server loads for it, and what
// Confirm sends back. Shared by the server actions and the browser, so no
// server-only imports here.
import { z } from "zod";
import { CITED_FIELDS } from "@/lib/brand-kit";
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
};

/** The Products tab's catalog re-read (spec §1.4a, R7 D6). */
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

/** Confirm brand kit (spec §1.4, R10 D7): the kit as the screen left it, and the fields the user changed. */
export const ConfirmKitInput = z.object({
  brandId: z.uuid(),
  kit: KitInput,
  /** Fields the user changed: their provenance becomes `user`. */
  edited: z.array(z.enum(EDITABLE)),
});
export type ConfirmKitInput = z.input<typeof ConfirmKitInput>;

/** What the kit screen loads (spec §1.4). */
export type KitScreenData = {
  brandId: string;
  kit: KitDraft;
  provenance: Provenance;
  setAside: SetAsideItem[];
};

/** The Brand kit tab's Save (spec §1.8, R7 D3): the whole kit and the fields the user changed. */
export const SaveKitInput = z.object({
  brandId: z.uuid(),
  kit: KitInput,
  edited: z.array(z.enum(EDITABLE)),
  /** Fields accepted from Refresh from site (R7 D6): never one the user edited. */
  refreshed: z.array(z.enum(EDITABLE)).default([]),
  /** The site quotes behind refreshed one-liner / audience, for their provenance. */
  cites: z
    .partialRecord(z.enum(CITED_FIELDS), z.object({ quote: z.string().max(2000), url: z.url({ protocol: /^https?$/ }) }))
    .default({}),
});
export type SaveKitInput = z.input<typeof SaveKitInput>;

export const LOGO_MIN_WIDTH = 200;
export const LOGO_MAX_BYTES = 3 * 1024 * 1024;
export const LOGO_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;

/** No logo, or one measured narrower than 200 px. An unmeasured one (often an SVG) gets the benefit of the doubt. */
export function needsSharperLogo(logo: Pick<LogoCandidate, "width"> | null): boolean {
  return !logo || (logo.width !== null && logo.width < LOGO_MIN_WIDTH);
}
