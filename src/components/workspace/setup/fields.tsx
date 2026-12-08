"use client";

import { XIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** What the badge next to a field says (spec §1.4). */
export type Badge = "scraped" | "inferred" | "user" | "missing" | "asked";

const BADGE: Record<Badge, { label: string; variant: "quiet" | "check" | "info" | "missing" | "outline" }> = {
  scraped: { label: "Scraped", variant: "quiet" },
  inferred: { label: "Inferred: check this", variant: "check" },
  user: { label: "You", variant: "info" },
  missing: { label: "Missing", variant: "missing" },
  asked: { label: "Asked", variant: "quiet" },
};

export function ProvenanceBadge({ badge }: { badge: Badge }) {
  const b = BADGE[badge];
  return (
    <UiBadge variant={b.variant} className="text-[11px]">
      {b.label}
    </UiBadge>
  );
}

/**
 * One row of the setup form: label, badge, the control and an optional
 * note. "Inferred" and "Missing" fields get a 2 px rule in their status
 * colour (R6 §3.2), and `data-badge` lets the summary bar jump to them.
 */
export function Field({
  label,
  htmlFor,
  badge,
  hint,
  error,
  source,
  children,
}: {
  label: string;
  htmlFor?: string;
  badge?: Badge;
  /** Shown after the label: where the value came from (a `SourceQuote`). */
  source?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div
      data-badge={badge}
      // Scrolled to from the summary bar: leave room for the sticky bits.
      tabIndex={-1}
      className={cn(
        "-ml-3.5 scroll-mt-20 space-y-2 border-l-2 border-transparent py-2.5 pl-3 outline-none",
        badge === "inferred" && "border-status-check-foreground/60",
        badge === "missing" && "border-status-missing-foreground/60",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-0.5">
          <label htmlFor={htmlFor} className="text-sm font-medium">
            {label}
          </label>
          {source}
        </div>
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

/**
 * "4 to check · 1 missing" (R6 §3.2). Each count is a button that scrolls to
 * the next field with that badge, wrapping around.
 */
export function CheckSummary({ toCheck, missing }: { toCheck: number; missing: number }) {
  const [next, setNext] = useState<Record<"inferred" | "missing", number>>({ inferred: 0, missing: 0 });
  if (!toCheck && !missing) {
    return <p className="text-sm text-muted-foreground">Everything was read from your store. Give it a quick look.</p>;
  }
  const jump = (badge: "inferred" | "missing") => {
    const fields = document.querySelectorAll<HTMLElement>(`[data-badge="${badge}"]`);
    if (!fields.length) return;
    const el = fields[next[badge] % fields.length];
    scrollPanelTo(el);
    el.focus({ preventScroll: true });
    setNext((n) => ({ ...n, [badge]: n[badge] + 1 }));
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {toCheck > 0 && (
        <button type="button" onClick={() => jump("inferred")} className="rounded-full focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none">
          <UiBadge variant="check" className="h-6 px-2.5 text-xs">
            {toCheck} to check
          </UiBadge>
        </button>
      )}
      {missing > 0 && (
        <button type="button" onClick={() => jump("missing")} className="rounded-full focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none">
          <UiBadge variant="missing" className="h-6 px-2.5 text-xs">
            {missing} missing
          </UiBadge>
        </button>
      )}
      <span className="text-muted-foreground">Click a count to jump to the next one.</span>
    </div>
  );
}

/**
 * Scroll the nearest scrolling ancestor (the work panel) so `el` sits near
 * its top. Not `scrollIntoView`, which also scrolls the page and hides the
 * workspace header.
 */
export function scrollPanelTo(el: HTMLElement, offset = 80) {
  let box = el.parentElement;
  while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) {
    box = box.parentElement;
  }
  if (!box) return;
  const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - offset;
  box.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
