"use client";

import { ExternalLinkIcon, PlusIcon, QuoteIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isPageSource, plainQuote, quoteLink, type CitedField, type KitCite, type KitColors, type KitField } from "@/lib/brand-kit";
import { LIMITS } from "@/lib/limits";
import type { KitDraft } from "@/lib/setup/types";
import { cn } from "@/lib/utils";
import { ChipsInput, Counter, Field, type Badge } from "./fields";
import { LogoField } from "./logo-field";

export type KitErrors = Partial<Record<KitField | "colors", string>>;

const COLOR_ROLES: { key: keyof KitColors; label: string }[] = [
  { key: "primary", label: "Primary" },
  { key: "accent", label: "Accent" },
  { key: "background", label: "Background" },
  { key: "text", label: "Text" },
];

export const HEX = /^#[0-9a-fA-F]{6}$/;

/** The brand half of the setup screen (spec §1.4): every kit field, editable. */
export function BrandSection({
  brandId,
  kit,
  update,
  badge,
  cite,
  errors,
}: {
  brandId: string;
  kit: KitDraft;
  /** Change a field; `markEdited` false for changes that aren't a kit edit (voice.avoid is "Asked"). */
  update: <K extends keyof KitDraft>(field: K, value: KitDraft[K], markEdited?: boolean) => void;
  badge: (field: KitField) => Badge;
  /** The site quote behind an inferred one-liner or audience, if research found one. */
  cite?: (field: CitedField) => KitCite | null;
  errors: KitErrors;
}) {
  const colorsMissing = COLOR_ROLES.some((r) => !kit.colors[r.key]);

  return (
    // Two columns on a wide work panel (R6 §3.2): what the ads look like on
    // the left, what they say on the right.
    <div className="grid gap-x-10 @4xl:grid-cols-2">
      <div className="space-y-1">
        <LogoField
          brandId={brandId}
          logo={kit.logo}
          badge={badge("logo")}
          background={kit.colors.background && HEX.test(kit.colors.background) ? kit.colors.background : null}
          onChange={(logo) => update("logo", logo)}
        />

        <Field label="Name" htmlFor="kit-name" badge={badge("name")} error={errors.name}>
          <Input
            id="kit-name"
            value={kit.name}
            aria-invalid={!!errors.name}
            onChange={(e) => update("name", e.currentTarget.value)}
          />
        </Field>

        <Field
          label="Colours"
          badge={badge("colors")}
          error={errors.colors}
          hint={colorsMissing ? "Pick colours: we couldn't read all of them from the site. Not required." : undefined}
        >
          <div className="grid grid-cols-2 gap-2">
            {COLOR_ROLES.map(({ key, label }) => {
              const value = kit.colors[key];
              const invalid = value !== null && !HEX.test(value);
              return (
                <div key={key} className="space-y-1">
                  <span className="text-xs text-muted-foreground">{label}</span>
                  <div className="flex items-center gap-1.5">
                    <label
                      className={cn(
                        "relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-md border",
                        !value && "bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,var(--color-border)_4px,var(--color-border)_5px)]",
                      )}
                      style={value && !invalid ? { backgroundColor: value } : undefined}
                      title={`Pick the ${label.toLowerCase()} colour`}
                    >
                      <input
                        type="color"
                        className="absolute inset-0 cursor-pointer opacity-0"
                        value={value && !invalid ? value.toLowerCase() : "#000000"}
                        onChange={(e) => update("colors", { ...kit.colors, [key]: e.currentTarget.value })}
                        aria-label={`${label} colour picker`}
                      />
                    </label>
                    <Input
                      value={value ?? ""}
                      placeholder="#000000"
                      aria-label={`${label} colour hex`}
                      aria-invalid={invalid}
                      className="font-mono text-xs"
                      onChange={(e) => {
                        const v = e.currentTarget.value.trim();
                        update("colors", { ...kit.colors, [key]: v ? (v.startsWith("#") ? v : `#${v}`) : null });
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Field>

        <Field label="Fonts" badge={badge("fonts")} hint="Read from the site. Not editable in this version.">
          <p className="text-sm">
            {kit.fonts.heading || kit.fonts.body ? (
              // Each name in its own face when the browser has it (R6 §3.2).
              <span className="flex flex-col gap-0.5">
                <span style={kit.fonts.heading ? { fontFamily: `"${kit.fonts.heading}", var(--font-sans)` } : undefined} className="text-base font-semibold">
                  Heading: {kit.fonts.heading ?? "unknown"}
                </span>
                <span style={kit.fonts.body ? { fontFamily: `"${kit.fonts.body}", var(--font-sans)` } : undefined}>
                  Body: {kit.fonts.body ?? "unknown"}
                </span>
              </span>
            ) : (
              <span className="text-muted-foreground">We couldn&apos;t read the fonts.</span>
            )}
          </p>
        </Field>

      </div>

      <div className="space-y-1">
        <Field
          label="One-liner"
          htmlFor="kit-one-liner"
          badge={badge("one_liner")}
          source={cite?.("one_liner") && <SourceQuote cite={cite("one_liner")!} />}
          error={errors.one_liner}
          hint={<Counter value={kit.one_liner} max={LIMITS.oneLinerMaxChars} />}
        >
          <Textarea
            id="kit-one-liner"
            rows={2}
            value={kit.one_liner}
            maxLength={LIMITS.oneLinerMaxChars}
            aria-invalid={!!errors.one_liner}
            placeholder="What the brand sells, and to whom, in one sentence"
            onChange={(e) => update("one_liner", e.currentTarget.value)}
          />
        </Field>

        <Field
          label="Audience"
          htmlFor="kit-audience"
          badge={badge("audience")}
          source={cite?.("audience") && <SourceQuote cite={cite("audience")!} />}
        >
          <Textarea
            id="kit-audience"
            rows={2}
            value={kit.audience.summary}
            placeholder="Who buys from this store"
            onChange={(e) => update("audience", { ...kit.audience, summary: e.currentTarget.value })}
          />
          <ChipsInput
            values={kit.audience.segments}
            max={10}
            placeholder="Add a segment and press Enter"
            onChange={(segments) => update("audience", { ...kit.audience, segments })}
          />
        </Field>

        <Field label="Voice" badge={badge("voice")} hint="Sample lines are quoted from your site.">
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <Input
                key={i}
                value={kit.voice.adjectives[i] ?? ""}
                aria-label={`Voice adjective ${i + 1}`}
                placeholder="adjective"
                onChange={(e) => {
                  const adjectives = [0, 1, 2].map((j) => (j === i ? e.currentTarget.value : (kit.voice.adjectives[j] ?? "")));
                  update("voice", { ...kit.voice, adjectives });
                }}
              />
            ))}
          </div>
          {kit.voice.sample_lines.length > 0 && (
            <ul className="space-y-1">
              {kit.voice.sample_lines.map((line, i) => (
                <li key={i} className="border-l-2 pl-3 text-sm text-muted-foreground italic">
                  &ldquo;{line}&rdquo;
                </li>
              ))}
            </ul>
          )}
        </Field>

        <Field label="Imagery style" htmlFor="kit-imagery" badge={badge("imagery_style")}>
          <Textarea
            id="kit-imagery"
            rows={2}
            value={kit.imagery_style}
            placeholder="How the brand's photos look: light, setting, mood"
            onChange={(e) => update("imagery_style", e.currentTarget.value)}
          />
        </Field>

        <Field
          label="Default CTA"
          htmlFor="kit-cta"
          badge={badge("default_cta")}
          error={errors.default_cta}
          hint={<Counter value={kit.default_cta} max={LIMITS.ctaMaxChars} />}
        >
          <Input
            id="kit-cta"
            value={kit.default_cta}
            maxLength={LIMITS.ctaMaxChars}
            placeholder="Shop now"
            onChange={(e) => update("default_cta", e.currentTarget.value)}
          />
        </Field>

        <Field
          label="Proof points"
          badge={badge("proof_points")}
          error={errors.proof_points}
          hint={`Concrete claims from your site that ads can state as fact, up to ${LIMITS.proofPointsMax}. The link opens the line it came from.`}
        >
          {kit.proof_points.length === 0 && <p className="text-sm text-muted-foreground">None found on the site.</p>}
          <ul className="space-y-2">
            {kit.proof_points.map((p, i) => (
              <li key={i} className="flex items-center gap-1.5">
                <Input
                  value={p.text}
                  aria-label={`Proof point ${i + 1}`}
                  aria-invalid={!p.text.trim()}
                  onChange={(e) =>
                    update(
                      "proof_points",
                      kit.proof_points.map((q, j) => (j === i ? { ...q, text: e.currentTarget.value } : q)),
                    )
                  }
                />
                {p.source_url && (
                  <SourceQuote cite={{ quote: p.source_quote, url: p.source_url }} icon="link" />
                )}
                <button
                  type="button"
                  onClick={() => update("proof_points", kit.proof_points.filter((_, j) => j !== i))}
                  className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={`Remove proof point ${i + 1}`}
                >
                  <XIcon className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          {kit.proof_points.length < LIMITS.proofPointsMax && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => update("proof_points", [...kit.proof_points, { text: "", source_quote: "", source_url: "" }])}
            >
              <PlusIcon /> Add proof point
            </Button>
          )}
        </Field>

        <Field label="Words and claims to avoid" htmlFor="kit-avoid" badge="asked" hint="The agent never uses these in ads.">
          <ChipsInput
            id="kit-avoid"
            values={kit.voice.avoid}
            placeholder='For example "cheap" and press Enter'
            onChange={(avoid) => update("voice", { ...kit.voice, avoid }, false)}
          />
        </Field>
      </div>
    </div>
  );
}

/**
 * Where an inferred field came from: an icon that shows the site quote on
 * hover or focus. A quote from a page opens it scrolled to the quote
 * (`quoteLink`); one from the store description has no page to open.
 */
function SourceQuote({ cite, icon = "quote" }: { cite: KitCite; icon?: "quote" | "link" }) {
  const Icon = icon === "link" ? ExternalLinkIcon : QuoteIcon;
  const onPage = isPageSource(cite.url);
  const quote = plainQuote(cite.quote);
  const className = cn(
    "shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground",
    // Beside a label: don't make the label row taller.
    icon === "quote" && "-my-1.5",
  );
  const label = `Source: "${quote}"`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {onPage ? (
          <a href={quoteLink(cite.url, cite.quote)} target="_blank" rel="noreferrer" className={className} aria-label={label}>
            <Icon className="size-4" />
          </a>
        ) : (
          <button type="button" className={cn(className, "cursor-help")} aria-label={label}>
            <QuoteIcon className="size-4" />
          </button>
        )}
      </TooltipTrigger>
      <TooltipContent side="top" className="block max-w-72 space-y-1">
        <span className="block text-background/70">{onPage ? "From your homepage" : "From your store description"}</span>
        <span className="block italic">&ldquo;{quote}&rdquo;</span>
        {onPage && <span className="block text-background/70">Click to see it on the page.</span>}
      </TooltipContent>
    </Tooltip>
  );
}
