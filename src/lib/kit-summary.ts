// The brand kit in one glance (R7 D2, D3, D8): its approval state and the
// few fields the kit chip and the "Using <name> kit" line show. Shared by the
// server and the browser, so no server-only imports.
import type { KitColors, KitLogo, KitVoice } from "@/lib/brand-kit";
import type { Tables } from "@/lib/supabase/database.types";

export type KitStatus = Tables<"brand_kits">["kit_status"];

export type KitSummary = {
  status: KitStatus;
  name: string | null;
  logoUrl: string | null;
  /** The button colour on layered ads (spec §4.4). */
  primary: string | null;
  /** Up to 4 hex values, primary first; duplicates removed. */
  colors: string[];
  voice: string[];
  /** First approval. */
  confirmedAt: string | null;
  /** Last approved edit; "older kit" is anything made before it (R7 D4). */
  updatedAt: string | null;
};

/** The columns `kitSummaryFrom` reads, for `.select()`. */
export const KIT_SUMMARY_COLUMNS = "kit_status, name, logo, colors, voice, confirmed_at, kit_updated_at" as const;

type KitRow = Pick<Tables<"brand_kits">, "kit_status" | "name" | "logo" | "colors" | "voice" | "confirmed_at" | "kit_updated_at">;

export function kitSummaryFrom(row: KitRow | null): KitSummary {
  const logo = row?.logo as KitLogo | null | undefined;
  const colors = (row?.colors ?? {}) as Partial<KitColors>;
  const voice = (row?.voice ?? null) as KitVoice | null;
  return {
    status: row?.kit_status ?? "draft",
    name: row?.name ?? null,
    logoUrl: typeof logo?.url === "string" ? logo.url : null,
    primary: colors.primary ?? null,
    colors: [...new Set([colors.primary, colors.accent, colors.background, colors.text].filter((c): c is string => !!c))],
    voice: (voice?.adjectives ?? []).filter(Boolean),
    confirmedAt: row?.confirmed_at ?? null,
    updatedAt: row?.kit_updated_at ?? null,
  };
}

/** "5 Dec", in UTC so the server and the browser agree. */
export function kitDate(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** "approved 5 Dec, last edited 6 Dec" (the edit only when it is a later day). */
export function kitStatusLine(kit: Pick<KitSummary, "status" | "confirmedAt" | "updatedAt">): string {
  if (kit.status === "draft") return "draft (not approved yet)";
  const approved = kitDate(kit.confirmedAt);
  const edited = kitDate(kit.updatedAt);
  return [`approved${approved ? ` ${approved}` : ""}`, edited && edited !== approved && `last edited ${edited}`]
    .filter(Boolean)
    .join(", ");
}
