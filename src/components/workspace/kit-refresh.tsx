"use client";

import { ArrowRightIcon } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { saveKit } from "@/app/brands/[brandId]/kit-actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { Provenance } from "@/lib/brand-kit";
import type { KitSummary } from "@/lib/kit-summary";
import type { RefreshChange, RefreshField } from "@/lib/research/refresh";
import type { KitDraft } from "@/lib/setup/types";
import { cleanKit } from "./setup/use-kit-form";

const LABELS: Record<RefreshField, string> = {
  name: "Name",
  logo: "Logo",
  colors: "Colours",
  fonts: "Fonts",
  one_liner: "One-liner",
  audience: "Audience",
  voice: "Voice",
  imagery_style: "Imagery style",
  default_cta: "Default CTA",
  proof_points: "Proof points",
};

/**
 * Brand kit → Refresh from site (spec §1.8, R7 D6): what the site says now
 * next to the saved kit, one row per changed field. Nothing changes until
 * Apply, which saves only the accepted rows. Fields the user edited are kept.
 */
export function KitRefreshDiff({
  brandId,
  kit,
  changes,
  warnings,
  onApplied,
  onClose,
}: {
  brandId: string;
  kit: KitDraft;
  changes: RefreshChange[];
  warnings: string[];
  onApplied: (summary: KitSummary, kit: KitDraft, provenance: Provenance) => void;
  onClose: () => void;
}) {
  const [accepted, setAccepted] = useState<Set<RefreshField>>(new Set());
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = (field: RefreshField, on: boolean) =>
    setAccepted((prev) => {
      const next = new Set(prev);
      if (on) next.add(field);
      else next.delete(field);
      return next;
    });

  const apply = () =>
    startSaving(async () => {
      setError(null);
      const next = { ...kit };
      for (const c of changes) if (accepted.has(c.field)) (next as Record<string, unknown>)[c.field] = c.proposed;
      const clean = cleanKit(next);
      const cites = Object.fromEntries(changes.filter((c) => accepted.has(c.field) && c.cite).map((c) => [c.field, c.cite]));
      const res = await saveKit({ brandId, kit: clean, edited: [], refreshed: [...accepted], cites }).catch(() => ({
        ok: false as const,
        error: "We couldn't reach the server. Try again.",
      }));
      if (!res.ok) return setError(res.error);
      onApplied(res.summary, clean, res.provenance);
    });

  return (
    <section aria-labelledby="refresh-heading" className="space-y-4 rounded-lg border bg-card p-4">
      <div className="space-y-1">
        <h2 id="refresh-heading" className="font-semibold">
          What your site says now
        </h2>
        <p className="text-sm text-muted-foreground">
          {changes.length
            ? "Accept the changes you want, then apply. Nothing changes until you do."
            : "Your brand kit already matches your site."}
        </p>
        {warnings.map((w) => (
          <p key={w} className="text-sm text-muted-foreground">
            {w}
          </p>
        ))}
      </div>

      {changes.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {changes.map((c) => (
            <li key={c.field} className="grid gap-2 p-3 @2xl:grid-cols-[9rem_1fr_auto] @2xl:items-start">
              <p className="text-sm font-medium">{LABELS[c.field]}</p>
              <div className="flex min-w-0 flex-col gap-1 text-sm @lg:flex-row @lg:items-start @lg:gap-2">
                <div className="min-w-0 flex-1 text-muted-foreground">
                  <Value change={c} which="current" />
                </div>
                <ArrowRightIcon aria-label="becomes" className="mt-0.5 size-4 shrink-0 rotate-90 text-muted-foreground @lg:rotate-0" />
                <div className="min-w-0 flex-1">
                  <Value change={c} which="proposed" />
                </div>
              </div>
              {c.kept ? (
                <p className="text-xs text-muted-foreground @2xl:pt-0.5">Kept (you edited this)</p>
              ) : (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    aria-label={`Accept the new ${LABELS[c.field].toLowerCase()}`}
                    className="size-4 accent-primary"
                    checked={accepted.has(c.field)}
                    onChange={(e) => toggle(c.field, e.target.checked)}
                    disabled={saving}
                  />
                  Accept
                </label>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 text-sm text-destructive">{error}</p>
        <Button variant="outline" onClick={onClose} disabled={saving}>
          {changes.length ? "Cancel" : "Close"}
        </Button>
        {changes.length > 0 && (
          <Button onClick={apply} disabled={saving || accepted.size === 0}>
            {saving && <Spinner />}
            Apply {accepted.size || ""}
          </Button>
        )}
      </div>
    </section>
  );
}

function Value({ change, which }: { change: RefreshChange; which: "current" | "proposed" }): ReactNode {
  const empty = <span className="italic">empty</span>;
  switch (change.field) {
    case "logo": {
      const logo = change[which] as KitDraft["logo"];
      return logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote store image
        <img src={logo.url} alt="" className="h-10 max-w-32 rounded border bg-card object-contain" />
      ) : (
        empty
      );
    }
    case "colors": {
      const colors = Object.entries(change[which] as KitDraft["colors"]).filter(([, c]) => c);
      if (!colors.length) return empty;
      return (
        <span className="flex flex-wrap gap-2">
          {colors.map(([role, c]) => (
            <span key={role} className="inline-flex items-center gap-1">
              <span className="size-3.5 rounded-full border" style={{ backgroundColor: c! }} aria-hidden />
              <span className="font-mono text-xs">{c}</span>
            </span>
          ))}
        </span>
      );
    }
    case "fonts": {
      const f = change[which] as KitDraft["fonts"];
      return [f.heading, f.body].filter(Boolean).join(" / ") || empty;
    }
    case "audience": {
      const a = change[which] as KitDraft["audience"];
      return [a.summary, a.segments.join(", ")].filter(Boolean).join(" · ") || empty;
    }
    case "voice": {
      // Sample lines too: the adjectives often stay the same when the lines change.
      const v = change[which] as KitDraft["voice"];
      if (!v.adjectives.length && !v.sample_lines.length) return empty;
      return (
        <span className="space-y-1">
          <span className="block">{v.adjectives.join(", ")}</span>
          {v.sample_lines.map((l, i) => (
            <span key={i} className="block italic">
              &ldquo;{l}&rdquo;
            </span>
          ))}
        </span>
      );
    }
    case "proof_points": {
      const p = change[which] as KitDraft["proof_points"];
      return p.length ? (
        <ul className="list-disc space-y-0.5 pl-4">
          {p.map((x, i) => (
            <li key={i}>{x.text}</li>
          ))}
        </ul>
      ) : (
        empty
      );
    }
    default:
      return (change[which] as string) || empty;
  }
}
