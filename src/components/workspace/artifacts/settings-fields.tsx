"use client";

// The fields a run and a saved artifact share (spec §1.5 composer, §1.8):
// variations, goal chips and line, offer, preferred angles and rules. Used
// by the Brand kit's artifact form and the product page's composer.
import { PlusIcon, XIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ARTIFACT_RULE_MAX_CHARS, ARTIFACT_RULES_MAX } from "@/lib/artifacts/schema";
import { ANGLES, ANGLE_LABELS, type Angle } from "@/lib/briefs/rules";
import { LIMITS } from "@/lib/limits";
import { GOAL_PRESET_INFO, GOAL_PRESETS, isPresetGoal, type GoalPreset } from "@/lib/setup/goal-presets";
import { tabFillsPlaceholder } from "@/lib/placeholder-fill";
import { cn } from "@/lib/utils";

/** The editable form of the settings: plain strings, cleaned by the schema on save. */
export type SettingsDraft = {
  goalPreset: GoalPreset | null;
  goal: string;
  offer: { text: string; code: string; ends_at: string };
  ideasCount: number;
  preferredAngles: Angle[];
  rules: string[];
};

export const EMPTY_DRAFT: SettingsDraft = {
  goalPreset: null,
  goal: "",
  offer: { text: "", code: "", ends_at: "" },
  ideasCount: LIMITS.briefsPerProduct.default,
  preferredAngles: [],
  rules: [],
};

/** From saved settings (an artifact or a run) to the editable draft. */
export function toDraft(s: {
  goalPreset: GoalPreset | null;
  goal: string | null;
  offer: { text: string; code?: string; ends_at?: string } | null;
  ideasCount: number;
  preferredAngles: Angle[];
  rules: string[];
}): SettingsDraft {
  return {
    goalPreset: s.goalPreset,
    goal: s.goal ?? "",
    offer: { text: s.offer?.text ?? "", code: s.offer?.code ?? "", ends_at: s.offer?.ends_at ?? "" },
    ideasCount: s.ideasCount,
    preferredAngles: [...s.preferredAngles],
    rules: [...s.rules],
  };
}

const COUNTS = Array.from({ length: LIMITS.briefsPerProduct.max - LIMITS.briefsPerProduct.min + 1 }, (_, i) => LIMITS.briefsPerProduct.min + i);

function Label({ children, htmlFor, hint }: { children: React.ReactNode; htmlFor?: string; hint?: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {children}
      </label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function VariationsField({ value, onChange, hint }: { value: number; onChange: (n: number) => void; hint?: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>Variations</Label>
      <ToggleGroup
        type="single"
        variant="outline"
        value={String(value)}
        onValueChange={(v) => v && onChange(Number(v))}
        aria-label="Variations"
      >
        {COUNTS.map((n) => (
          <ToggleGroupItem key={n} value={String(n)} className="size-9 data-[state=on]:bg-foreground data-[state=on]:text-background">
            {n}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Goal chips fill an editable line (R9 D6); picking Sale focuses the offer. */
export function GoalField({
  id,
  draft,
  onChange,
  onSale,
}: {
  id: string;
  draft: SettingsDraft;
  onChange: (patch: Partial<SettingsDraft>) => void;
  onSale?: () => void;
}) {
  const pick = (preset: GoalPreset | null) => {
    const keepText = !isPresetGoal(draft.goal);
    onChange({ goalPreset: preset, goal: keepText ? draft.goal : preset ? GOAL_PRESET_INFO[preset].goal : "" });
    if (preset === "sale") onSale?.();
  };
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Goal</Label>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={draft.goalPreset ?? ""}
        onValueChange={(v) => pick((v || null) as GoalPreset | null)}
        aria-label="Goal presets"
      >
        {GOAL_PRESETS.map((p) => (
          <ToggleGroupItem key={p} value={p} className="rounded-full! px-3 data-[state=on]:bg-foreground data-[state=on]:text-background">
            {GOAL_PRESET_INFO[p].label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Input
        id={id}
        value={draft.goal}
        maxLength={300}
        placeholder="Optional, e.g. holiday gifting"
        onChange={(e) => onChange({ goal: e.currentTarget.value })}
        onKeyDown={tabFillsPlaceholder((goal) => onChange({ goal }))}
      />
    </div>
  );
}

export function OfferFields({
  id,
  offer,
  onChange,
  inputRef,
}: {
  id: string;
  offer: SettingsDraft["offer"];
  onChange: (offer: SettingsDraft["offer"]) => void;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} hint="Only if it really runs: ads lead with it, and the offer angle needs it.">
        Offer
      </Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          ref={inputRef}
          id={id}
          className="sm:flex-[2]"
          value={offer.text}
          maxLength={300}
          placeholder="e.g. 20% off everything"
          onChange={(e) => onChange({ ...offer, text: e.currentTarget.value })}
          onKeyDown={tabFillsPlaceholder((text) => onChange({ ...offer, text }))}
        />
        <Input
          aria-label="Offer code"
          className="sm:flex-1"
          value={offer.code}
          maxLength={60}
          placeholder="Code"
          onChange={(e) => onChange({ ...offer, code: e.currentTarget.value })}
        />
        <Input
          aria-label="Offer ends"
          type="date"
          className="sm:flex-1"
          value={offer.ends_at}
          onChange={(e) => onChange({ ...offer, ends_at: e.currentTarget.value })}
        />
      </div>
    </div>
  );
}

/** Angles used first, in the order picked (spec §3.2). */
export function AnglesField({ value, onChange }: { value: Angle[]; onChange: (a: Angle[]) => void }) {
  const toggle = (a: Angle) => onChange(value.includes(a) ? value.filter((x) => x !== a) : [...value, a]);
  return (
    <div className="space-y-2">
      <Label hint="Optional. Briefs use these first, in this order; the agent picks the rest.">Preferred angles</Label>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preferred angles">
        {ANGLES.map((a) => {
          const i = value.indexOf(a);
          return (
            <button
              key={a}
              type="button"
              aria-pressed={i >= 0}
              onClick={() => toggle(a)}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-full border px-3 text-xs transition-colors",
                i >= 0 ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-muted",
              )}
            >
              {i >= 0 && <span className="tabular-nums opacity-70">{i + 1}</span>}
              {ANGLE_LABELS[a]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Extra direction for brief and image prompts, one rule per line (spec §2.3). */
export function RulesField({ value, onChange }: { value: string[]; onChange: (r: string[]) => void }) {
  const lastRef = useRef<HTMLInputElement>(null);
  // A row added with "Add a rule" takes the focus once it has rendered.
  const added = useRef(false);
  useEffect(() => {
    if (!added.current) return;
    added.current = false;
    lastRef.current?.focus();
  }, [value.length]);
  const set = (i: number, text: string) => onChange(value.map((r, j) => (j === i ? text : r)));
  return (
    <div className="space-y-2">
      <Label hint="Optional. Direction for these ads only, e.g. warm golden-hour light. Rules for every ad are brand notes.">Rules</Label>
      {value.length > 0 && (
        <ul className="space-y-1.5">
          {value.map((r, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <Input
                ref={i === value.length - 1 ? lastRef : undefined}
                aria-label={`Rule ${i + 1}`}
                value={r}
                maxLength={ARTIFACT_RULE_MAX_CHARS}
                onChange={(e) => set(i, e.currentTarget.value)}
              />
              <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove rule ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {value.length < ARTIFACT_RULES_MAX && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="-ml-2"
          onClick={() => {
            added.current = true;
            onChange([...value, ""]);
          }}
        >
          <PlusIcon /> Add a rule
        </Button>
      )}
    </div>
  );
}
