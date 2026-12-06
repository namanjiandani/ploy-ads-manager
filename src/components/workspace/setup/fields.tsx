"use client";

import { XIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** What the badge next to a field says (spec §1.4). */
export type Badge = "scraped" | "inferred" | "user" | "missing" | "asked";

const BADGE: Record<Badge, { label: string; className: string }> = {
  scraped: { label: "Scraped", className: "bg-muted text-muted-foreground" },
  inferred: { label: "Inferred: check this", className: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" },
  user: { label: "You", className: "bg-foreground text-background" },
  missing: { label: "Missing", className: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200" },
  asked: { label: "Asked", className: "border text-muted-foreground" },
};

export function ProvenanceBadge({ badge }: { badge: Badge }) {
  const b = BADGE[badge];
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap", b.className)}>{b.label}</span>;
}

/**
 * One row of the setup form: label, badge, the control and an optional
 * note. "Inferred" and "Missing" fields are highlighted so the eye goes
 * there first.
 */
export function Field({
  label,
  htmlFor,
  badge,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  badge?: Badge;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
}) {
  const highlight = badge === "inferred" || badge === "missing";
  return (
    <div
      className={cn(
        "space-y-2 rounded-lg p-3 -mx-3",
        badge === "inferred" && "bg-amber-50/70 dark:bg-amber-950/20",
        badge === "missing" && "bg-red-50/70 dark:bg-red-950/20",
        !highlight && "py-2",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        {badge && <ProvenanceBadge badge={badge} />}
      </div>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

/** A list of short strings as removable chips, plus an input that adds one on Enter. */
export function ChipsInput({
  id,
  values,
  onChange,
  placeholder,
  max = 30,
  disabled,
}: {
  id?: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  max?: number;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    if (!values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]);
    setDraft("");
  };
  return (
    <div className="space-y-2">
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {values.map((v) => (
            <li key={v} className="flex items-center gap-1 rounded-full border bg-background py-0.5 pr-1 pl-2.5 text-sm">
              {v}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onChange(values.filter((x) => x !== v))}
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={`Remove ${v}`}
                >
                  <XIcon className="size-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && values.length < max && (
        <Input
          id={id}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
        />
      )}
    </div>
  );
}

/** "37/120" under a text field with a limit. */
export function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span className={cn("tabular-nums", value.length > max && "text-destructive")}>
      {value.length}/{max}
    </span>
  );
}
