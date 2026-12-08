"use client";

// The brand kit form's state: the draft, which fields the user edited, each
// field's provenance badge and the validation errors. Shared by the setup
// screen (spec §1.4) and the Brand kit tab (spec §1.8, R7 D3), so both badge
// and validate the kit the same way.
import { useMemo, useState } from "react";
import type { CitedField, KitCite, KitField, Provenance } from "@/lib/brand-kit";
import type { KitDraft } from "@/lib/setup/types";
import { HEX, type KitErrors } from "./brand-section";
import type { Badge } from "./fields";

export const KIT_FIELDS: KitField[] = ["logo", "name", "colors", "fonts", "one_liner", "audience", "voice", "imagery_style", "default_cta", "proof_points"];
const SCRAPED_FIELDS: KitField[] = ["name", "logo", "colors", "fonts", "proof_points"];

export function useKitForm(initial: KitDraft, provenance: Provenance) {
  const [kit, setKit] = useState<KitDraft>(initial);
  const [edited, setEdited] = useState<Set<KitField>>(new Set());

  const update = <K extends keyof KitDraft>(field: K, value: KitDraft[K], markEdited = true) => {
    setKit((k) => ({ ...k, [field]: value }));
    if (markEdited) setEdited((e) => (e.has(field) ? e : new Set(e).add(field)));
  };

  const badge = (field: KitField): Badge => {
    if (isEmpty(kit, field)) return "missing";
    if (edited.has(field)) return "user";
    const source = provenance[field]?.source;
    if (source === "user" || source === "inferred" || source === "scraped") return source;
    return SCRAPED_FIELDS.includes(field) ? "scraped" : "inferred";
  };

  /** The site quote an inferred field came from, until the user edits it. */
  const cite = (field: CitedField): KitCite | null => {
    const p = provenance[field];
    if (edited.has(field) || p?.source !== "inferred" || !p.quote || !p.url) return null;
    return { quote: p.quote, url: p.url };
  };

  const errors = useMemo(() => validateKit(kit), [kit]);
  const reset = (next: KitDraft) => {
    setKit(next);
    setEdited(new Set());
  };

  return {
    kit,
    edited,
    update,
    badge,
    cite,
    errors,
    reset,
    toCheck: KIT_FIELDS.filter((f) => badge(f) === "inferred").length,
    missing: KIT_FIELDS.filter((f) => badge(f) === "missing").length,
  };
}

function isEmpty(kit: KitDraft, field: KitField): boolean {
  switch (field) {
    case "name":
    case "one_liner":
    case "imagery_style":
    case "default_cta":
      return !kit[field].trim();
    case "logo":
      return !kit.logo;
    case "colors":
      return Object.values(kit.colors).every((c) => !c);
    case "fonts":
      return !kit.fonts.heading && !kit.fonts.body;
    case "audience":
      return !kit.audience.summary.trim() && kit.audience.segments.length === 0;
    case "voice":
      return kit.voice.adjectives.every((a) => !a.trim());
    case "proof_points":
      return kit.proof_points.length === 0;
  }
}

/** Required fields (spec §1.4: name, one-liner) and anything the server would reject. */
function validateKit(kit: KitDraft): KitErrors {
  const errors: KitErrors = {};
  if (!kit.name.trim()) errors.name = "Add the brand's name.";
  if (!kit.one_liner.trim()) errors.one_liner = "Add a one-liner.";
  if (Object.values(kit.colors).some((c) => c !== null && !HEX.test(c))) {
    errors.colors = "Colours need to be hex codes like #1a2b3c.";
  }
  if (kit.proof_points.some((p) => !p.text.trim())) errors.proof_points = "Fill in or remove the empty proof point.";
  return errors;
}

export function cleanKit(kit: KitDraft): KitDraft {
  return {
    ...kit,
    name: kit.name.trim(),
    one_liner: kit.one_liner.trim(),
    imagery_style: kit.imagery_style.trim(),
    default_cta: kit.default_cta.trim(),
    audience: { summary: kit.audience.summary.trim(), segments: kit.audience.segments },
    voice: { ...kit.voice, adjectives: kit.voice.adjectives.map((a) => a.trim()).filter(Boolean) },
    proof_points: kit.proof_points.map((p) => ({ ...p, text: p.text.trim() })),
  };
}
