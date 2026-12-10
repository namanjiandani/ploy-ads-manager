// What the ad drawer (spec §1.7) shows. Types only, safe in the browser.
import type { AdPlacement } from "@/lib/placement";
import type { AdAngle } from "./library-types";

/** What a Change photo version is labelled in the history (`ad_versions.instruction`, #267). */
export const NEW_PHOTO_LABEL = "New photo";

export type VersionKind = "generate" | "edit" | "regenerate";

export type AdVersionItem = {
  id: string;
  version_no: number;
  kind: VersionKind;
  image_url: string;
  /** The feedback behind it, else the edit instruction. Null for a first draw. */
  label: string | null;
  created_at: string;
  /** The job that drew it, so the chat's edit line can point at it. Null for versions from before jobs kept it. */
  job_id: string | null;
  /** How long the image took, for the chat's "usually about…" while the next one draws. */
  latency_ms: number | null;
};

export type AdDetail = {
  id: string;
  productTitle: string;
  productHandle: string;
  angle: AdAngle | null;
  headline: string;
  cta: string;
  /** The product's photos (Change photo, #267) and the one the brief draws from now. */
  photos: string[];
  photoUrl: string | null;
  /** Avoid terms for this ad's run (spec §2.3), checked as the user types. */
  avoid: string[];
  /** Newest first. */
  versions: AdVersionItem[];
  /** "Fix text placement" can run: the current version's check found something specific. */
  canFixText: boolean;
  /** The brand as the Story preview's top bar shows it. */
  brand: { name: string; logoUrl: string | null; defaultCta: string | null };
  /** Where the ad runs (spec §6.3): the overlay, the Story preview and the warnings follow it. */
  placement: AdPlacement;
  /** The placement's safe band as fractions (spec §6.3), for the outline toggle. Rail: Instagram only. */
  safeBand: { top: number; bottom: number; side: number; rail: { x: number; y: number } | null };
};
