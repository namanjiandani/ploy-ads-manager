"use client";

import { XIcon } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** A list of short strings as removable chips, plus an input that adds one on Enter. */
export function ChipsInput({ id, values, onChange, placeholder, max = 30, maxLength = 80 }: { id?: string; values: string[]; onChange: (values: string[]) => void; placeholder: string; max?: number; maxLength?: number }) {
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
            <li key={v} className="flex items-center gap-1 rounded-full bg-muted py-1 pr-1.5 pl-3 text-sm">
              {v}
              <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} className="rounded-full p-0.5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground" aria-label={`Remove ${v}`}>
                <XIcon className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {values.length < max && (
        <Input
          id={id}
          value={draft}
          placeholder={placeholder}
          maxLength={maxLength}
          className="h-10 rounded-xl"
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

/** "37/120" for a text field with a limit. */
export function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span className={cn("tabular-nums", value.trim().length > max && "text-destructive")}>
      {value.length}/{max}
    </span>
  );
}
