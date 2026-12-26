"use client";

// The brand as cards (spec §1.4, §1.8, R11 D5, D6): each shows its value the
// way it looks, and opens a small dialog to change that one thing. Used by
// the brand screen (edits held until Let's go) and the Brand kit tab
// (saved at once): `onSave` decides.
import { ArrowUpRightIcon, PlusIcon, QuoteIcon, XIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { archiveNote, listNotes } from "@/app/brands/[brandId]/note-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { isPageSource, plainQuote, quoteLink, type CitedField, type KitColors, type KitField, type Provenance, type SetAsideItem } from "@/lib/brand-kit";
import { LIMITS } from "@/lib/limits";
import type { NoteRow } from "@/lib/notes/notes";
import { needsSharperLogo, type KitDraft } from "@/lib/setup/types";
import { cn } from "@/lib/utils";
import { cleanFamily, spaced } from "@/lib/ads/font-name";
import { useAdFont } from "../ads/ad-canvas";
import { useBrandLive } from "../use-brand-live";
import { ChipsInput, Counter } from "./fields";
import { cleanKit, HEX, validateKit } from "./kit-form";
import { LogoField } from "./logo-field";

type CardId = "about" | "logo" | "voice" | "audience" | "colors" | "look" | "facts" | "avoid";

/** The kit fields each card changes. Words to avoid live in `voice`, but aren't an edit of how the brand sounds. */
const FIELDS: Record<CardId, KitField[]> = {
  about: ["one_liner"],
  logo: ["logo", "name"],
  voice: ["voice"],
  audience: ["audience"],
  colors: ["colors"],
  look: ["imagery_style"],
  facts: ["proof_points"],
  avoid: [],
};

const COPY: Record<CardId, { title: string; help: string }> = {
  about: { title: "What you do", help: "One sentence: what you sell, and who it's for." },
  logo: { title: "Logo and name", help: "Pick the logo that looks right, or upload one." },
  voice: { title: "How you sound", help: "Three words your ads should sound like." },
  audience: { title: "Who you sell to", help: "Ads are written and pictured for these people." },
  colors: { title: "Colours", help: "Your main colour is used for the button on every ad." },
  look: { title: "Picture style", help: "How your pictures look: the light, the setting, the mood." },
  facts: { title: "Facts your ads can use", help: `Up to ${LIMITS.proofPointsMax}. Ads state these as fact, so keep them true.` },
  avoid: { title: "Never say", help: "Words and claims your ads must not use." },
};

const COLOURS: { key: keyof KitColors; label: string }[] = [
  { key: "primary", label: "Main" },
  { key: "accent", label: "Accent" },
  { key: "background", label: "Background" },
  { key: "text", label: "Text" },
];

export function BrandCards({
  brandId,
  kit,
  provenance,
  edited,
  photos,
  setAside,
  onSave,
  onMakeCampaign,
}: {
  brandId: string;
  kit: KitDraft;
  provenance: Provenance;
  /** Fields changed here and not saved yet: they've lost their quote. */
  edited?: Set<KitField>;
  photos: string[];
  setAside: SetAsideItem[];
  /** Resolves to an error to show in the dialog, or null when it's kept. */
  onSave: (kit: KitDraft, fields: KitField[]) => Promise<string | null>;
  onMakeCampaign: (text: string) => void;
}) {
  const [open, setOpen] = useState<CardId | null>(null);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  useEffect(() => {
    let cancelled = false;
    void listNotes(brandId)
      .then((rows) => !cancelled && setNotes(rows.filter((n) => n.status === "active" && n.kind === "rule")))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [brandId]);

  const { data: live } = useBrandLive();
  const adFont = useAdFont(live?.font ?? null);
  const heading = cleanFamily(kit.fonts.heading);
  /** The font ads use when the brand's own isn't on Google Fonts (§4.4). */
  const standIn = heading && live?.font && ![heading, spaced(heading)].includes(live.font.family) ? live.font.family : null;

  const cite = (field: CitedField) => {
    const p = provenance[field];
    return edited?.has(field) || p?.source !== "inferred" || !p.quote || !p.url ? null : { quote: p.quote, url: p.url };
  };
  const swatches = [...new Set(COLOURS.map((c) => kit.colors[c.key]).filter((c): c is string => !!c).map((c) => c.toUpperCase()))];
  const words = kit.voice.adjectives.filter((a) => a.trim());
  const card = (id: CardId) => ({ id, label: COPY[id].title, onOpen: () => setOpen(id) });
  const removeRule = (note: NoteRow) => {
    setNotes((ns) => ns.filter((n) => n.id !== note.id));
    void archiveNote(brandId, note.id)
      .catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }))
      .then((res) => {
        if (res.ok) return;
        toast.error(res.error);
        setNotes((ns) => [...ns, note]);
      });
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
      {/* Who you are, how you look, who you talk to and how, then the rules (spec §1.4). */}
      <Card {...card("logo")} className="lg:col-span-2">
        {kit.logo && (
          <span className={cn("flex h-20 w-full items-center justify-center rounded-xl bg-muted p-3 dark:bg-white")} style={kit.colors.background && HEX.test(kit.colors.background) ? { backgroundColor: kit.colors.background } : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element -- remote store image */}
            <img src={kit.logo.url} alt="" className="max-h-full max-w-full object-contain" />
          </span>
        )}
        {kit.name ? <p className="font-semibold">{kit.name}</p> : <Missing>Add your name</Missing>}
        {needsSharperLogo(kit.logo) && <p className="text-sm text-muted-foreground">We didn&apos;t find a sharp logo. Upload one if you have it.</p>}
      </Card>
      <Card {...card("about")} className="lg:col-span-4" cite={cite("one_liner")}>
        {kit.one_liner ? <p className="text-xl leading-snug font-semibold lg:text-3xl">{kit.one_liner}</p> : <Missing>Say what you do</Missing>}
      </Card>

      <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2 lg:grid-cols-1">
        <Card {...card("colors")}>
          {swatches.length ? (
            <ul className="flex flex-wrap gap-3">
              {swatches.map((c) => (
                <li key={c} className="space-y-1 text-center">
                  <span className="block size-14 rounded-full border border-foreground/10 dark:border-foreground/30" style={{ backgroundColor: c }} />
                  <span className="block font-mono text-[11px] text-muted-foreground">{c}</span>
                  {c === kit.colors.primary?.toUpperCase() && <span className="block text-[11px] font-medium">Ad buttons</span>}
                </li>
              ))}
            </ul>
          ) : (
            <Missing>Pick a colour</Missing>
          )}
          {swatches.length > 0 && !kit.colors.primary && <Missing>Pick a main colour</Missing>}
        </Card>
        <Card label="Fonts">
          {kit.fonts.heading || kit.fonts.body ? (
            <>
              <p className="text-5xl leading-none font-bold" style={{ fontFamily: `"${adFont ?? kit.fonts.heading ?? kit.fonts.body}", var(--font-sans)` }}>
                Aa
              </p>
              <p className="font-medium">{[...new Set([kit.fonts.heading, kit.fonts.body].filter(Boolean))].join(", with ")}</p>
              {standIn && <p className="text-sm text-muted-foreground">Ads use {standIn}, the closest font we have.</p>}
            </>
          ) : (
            <p className="text-muted-foreground">We couldn&apos;t read your fonts, so ads use a clean default.</p>
          )}
        </Card>
      </div>
      <Card {...card("look")} className="sm:col-span-2 lg:col-span-4">
        {photos.length > 0 && (
          <span className="grid w-full grid-cols-3 gap-2">
            {photos.slice(0, 3).map((url) => (
              // eslint-disable-next-line @next/next/no-img-element -- store CDN image
              <img key={url} src={url} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-muted object-cover" />
            ))}
          </span>
        )}
        {kit.imagery_style ? <p>{kit.imagery_style}</p> : <Missing>Describe your pictures</Missing>}
      </Card>

      <Card {...card("audience")} className="lg:col-span-3" cite={cite("audience")}>
        {kit.audience.summary ? <p>{kit.audience.summary}</p> : <Missing>Say who buys from you</Missing>}
        <Chips values={kit.audience.segments} />
      </Card>
      <Card {...card("voice")} className="lg:col-span-3">
        {words.length ? <Chips values={words} /> : <Missing>Pick three words</Missing>}
        {kit.voice.sample_lines.length > 0 && (
          <>
            <ul className="space-y-2">
              {kit.voice.sample_lines.slice(0, 3).map((line, i) => (
                <li key={i} className="border-l-[3px] border-foreground/20 pl-3 italic dark:border-foreground/30!" style={kit.colors.primary && HEX.test(kit.colors.primary) ? { borderColor: kit.colors.primary } : undefined}>
                  &ldquo;{line}&rdquo;
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">Lines from your own site. Your ads match them.</p>
          </>
        )}
      </Card>

      <Card {...card("facts")} className="sm:col-span-2 lg:col-span-4">
        {kit.proof_points.length ? (
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {kit.proof_points.map((p, i) => (
              <li key={i}>
                {isPageSource(p.source_url) ? (
                  <a href={quoteLink(p.source_url, p.source_quote)} target="_blank" rel="noreferrer" className="relative z-[1] underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground" title="Open your site at this line">
                    {p.text}
                    <ArrowUpRightIcon className="ml-0.5 inline size-3.5 text-muted-foreground" aria-hidden />
                  </a>
                ) : (
                  p.text
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">None found on your site. Add one, like a guarantee or a review count.</p>
        )}
      </Card>
      <Card {...card("avoid")} className="sm:col-span-2 lg:col-span-2">
        {kit.voice.avoid.length ? <Chips values={kit.voice.avoid} /> : notes.length === 0 && <p className="text-muted-foreground">Nothing yet</p>}
        {notes.length > 0 && (
          <ul className="w-full space-y-1.5">
            {notes.map((n) => (
              <li key={n.id} className="flex items-start justify-between gap-2 rounded-xl bg-muted px-3 py-2 text-sm">
                {n.text}
                <button type="button" onClick={() => removeRule(n)} className="relative z-[1] shrink-0 text-muted-foreground underline underline-offset-2 hover:text-foreground">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {setAside.length > 0 && (
        <Card label="Left out of your brand" className="sm:col-span-2 lg:col-span-6">
          <p className="text-muted-foreground">These looked seasonal, so everyday ads won&apos;t use them. You can still build a campaign on one.</p>
          <ul className="w-full space-y-2">
            {setAside.map((item, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted px-4 py-3">
                <span className="min-w-0 flex-1 basis-60">
                  <span className="block font-medium">{item.text}</span>
                  <span className="text-sm text-muted-foreground">{item.reason}</span>
                </span>
                <Button size="pill" variant="outline" className="bg-card" onClick={() => onMakeCampaign(item.text)}>
                  Make a campaign
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {open && <EditDialog key={open} id={open} brandId={brandId} kit={kit} onClose={() => setOpen(null)} onSave={onSave} />}
    </div>
  );
}

/** A card. With `onOpen`, a click anywhere on it opens its dialog, under any link or button it holds. */
function Card({ label, onOpen, cite, className, children }: { id?: CardId; label: string; onOpen?: () => void; cite?: { quote: string; url: string } | null; className?: string; children: ReactNode }) {
  const [quoted, setQuoted] = useState(false);
  return (
    <section
      className={cn(
        "relative flex animate-in flex-col items-start gap-3 rounded-2xl bg-card p-5 shadow-card duration-200 ease-snap fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none",
        onOpen && "transition-shadow hover:ring-2 hover:ring-foreground",
        className,
      )}
    >
      <div className="flex min-h-7 w-full items-center justify-between gap-2">
        <h2 className="text-[13px] text-muted-foreground">{label}</h2>
        <span className="flex items-center gap-1">
          {cite && (
            <button type="button" aria-expanded={quoted} onClick={() => setQuoted((q) => !q)} className="relative z-[1] rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Where this came from" title="Where this came from">
              <QuoteIcon className="size-3.5" aria-hidden />
            </button>
          )}
          {onOpen && (
            <button type="button" onClick={onOpen} aria-label={`Edit: ${label}`} className="rounded-lg px-2 py-1 text-[13px] text-muted-foreground outline-none after:absolute after:inset-0 after:cursor-pointer after:rounded-2xl hover:text-foreground focus-visible:after:ring-3 focus-visible:after:ring-ring/60">
              Edit
            </button>
          )}
        </span>
      </div>
      {children}
      {cite && quoted && (
        <figure className="relative z-[1] w-full rounded-xl bg-muted px-4 py-3 text-sm">
          <blockquote className="italic">&ldquo;{plainQuote(cite.quote)}&rdquo;</blockquote>
          <figcaption className="mt-1 text-muted-foreground">
            {isPageSource(cite.url) ? (
              <a href={quoteLink(cite.url, cite.quote)} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
                From your site
              </a>
            ) : (
              "From your store description"
            )}
          </figcaption>
        </figure>
      )}
    </section>
  );
}

function Chips({ values }: { values: string[] }) {
  if (!values.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <li key={v} className="rounded-full bg-muted px-3 py-1 text-sm font-medium">
          {v}
        </li>
      ))}
    </ul>
  );
}

function Missing({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-status-missing px-3 py-1 text-sm font-medium text-status-missing-foreground">{children}</span>;
}

function EditDialog({ id, brandId, kit: saved, onClose, onSave }: { id: CardId; brandId: string; kit: KitDraft; onClose: () => void; onSave: (kit: KitDraft, fields: KitField[]) => Promise<string | null> }) {
  const [kit, setKit] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<KitDraft>) => setKit((k) => ({ ...k, ...patch }));
  const errors = validateKit(kit);
  const problem = [...FIELDS[id]].map((f) => errors[f]).find(Boolean) ?? null;

  const save = async () => {
    if (problem) return setError(problem);
    setSaving(true);
    setError(null);
    const clean = cleanKit(kit);
    const changed = FIELDS[id].filter((f) => JSON.stringify(clean[f]) !== JSON.stringify(saved[f]));
    const failed = JSON.stringify(clean) === JSON.stringify(saved) ? null : await onSave(clean, changed);
    setSaving(false);
    if (failed) setError(failed);
    else onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[92dvh] gap-5 overflow-y-auto rounded-2xl p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{COPY[id].title}</DialogTitle>
          <DialogDescription>{COPY[id].help}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Fields id={id} brandId={brandId} kit={kit} set={set} />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" size="pill" variant="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" size="pill" disabled={saving}>
              {saving && <Spinner />} {error && !problem ? "Retry" : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Fields({ id, brandId, kit, set }: { id: CardId; brandId: string; kit: KitDraft; set: (patch: Partial<KitDraft>) => void }) {
  const input = "h-10 rounded-xl";
  switch (id) {
    case "about":
      return (
        <div className="space-y-1.5">
          <Textarea aria-label="What you do" rows={3} className="rounded-xl text-base" value={kit.one_liner} maxLength={LIMITS.oneLinerMaxChars} onChange={(e) => set({ one_liner: e.currentTarget.value })} />
          <p className="text-right text-xs text-muted-foreground">
            <Counter value={kit.one_liner} max={LIMITS.oneLinerMaxChars} />
          </p>
        </div>
      );
    case "logo":
      return (
        <>
          <LogoField brandId={brandId} logo={kit.logo} background={kit.colors.background && HEX.test(kit.colors.background) ? kit.colors.background : null} onChange={(logo) => set({ logo })} />
          <label className="block space-y-1.5 text-sm font-medium">
            Name
            <Input className={input} value={kit.name} maxLength={200} onChange={(e) => set({ name: e.currentTarget.value })} />
          </label>
        </>
      );
    case "voice":
      return (
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <Input
              key={i}
              className={input}
              aria-label={`Word ${i + 1}`}
              maxLength={40}
              value={kit.voice.adjectives[i] ?? ""}
              onChange={(e) => {
                const value = e.currentTarget.value;
                set({ voice: { ...kit.voice, adjectives: [0, 1, 2].map((j) => (j === i ? value : (kit.voice.adjectives[j] ?? ""))) } });
              }}
            />
          ))}
        </div>
      );
    case "audience":
      return (
        <>
          <Textarea aria-label="Who you sell to" rows={3} className="rounded-xl" maxLength={2000} value={kit.audience.summary} onChange={(e) => set({ audience: { ...kit.audience, summary: e.currentTarget.value } })} />
          <ChipsInput values={kit.audience.segments} max={10} placeholder="Add a group and press Enter" onChange={(segments) => set({ audience: { ...kit.audience, segments } })} />
        </>
      );
    case "colors":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          {COLOURS.map(({ key, label }) => {
            const value = kit.colors[key];
            const valid = !!value && HEX.test(value);
            const change = (v: string) => set({ colors: { ...kit.colors, [key]: v ? (v.startsWith("#") ? v : `#${v}`) : null } });
            return (
              <div key={key} className="space-y-1.5">
                <span className="block text-sm font-medium">{label}</span>
                <div className="flex items-center gap-2">
                  <label className="relative size-10 shrink-0 cursor-pointer overflow-hidden rounded-full border bg-muted" style={valid ? { backgroundColor: value } : undefined}>
                    <input type="color" aria-label={`${label} colour`} className="absolute inset-0 size-full cursor-pointer opacity-0" value={valid ? value.toLowerCase() : "#000000"} onChange={(e) => change(e.currentTarget.value)} />
                  </label>
                  <Input className={cn(input, "font-mono")} aria-label={`${label} hex code`} aria-invalid={!!value && !valid} placeholder="#000000" value={value ?? ""} onChange={(e) => change(e.currentTarget.value.trim())} />
                </div>
              </div>
            );
          })}
        </div>
      );
    case "look":
      return <Textarea aria-label="Picture style" rows={4} className="rounded-xl" maxLength={2000} value={kit.imagery_style} onChange={(e) => set({ imagery_style: e.currentTarget.value })} />;
    case "facts":
      return (
        <div className="space-y-2">
          {kit.proof_points.map((p, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Input className={input} aria-label={`Fact ${i + 1}`} maxLength={300} value={p.text} onChange={(e) => {
                const text = e.currentTarget.value;
                set({ proof_points: kit.proof_points.map((q, j) => (j === i ? { ...q, text } : q)) });
              }} />
              <Button type="button" size="icon-lg" variant="ghost" aria-label={`Remove fact ${i + 1}`} onClick={() => set({ proof_points: kit.proof_points.filter((_, j) => j !== i) })}>
                <XIcon aria-hidden />
              </Button>
            </div>
          ))}
          {kit.proof_points.length < LIMITS.proofPointsMax && (
            <Button type="button" variant="outline" className="rounded-full" onClick={() => set({ proof_points: [...kit.proof_points, { text: "", source_quote: "", source_url: "" }] })}>
              <PlusIcon aria-hidden /> Add a fact
            </Button>
          )}
        </div>
      );
    case "avoid":
      return <ChipsInput values={kit.voice.avoid} placeholder="A word, like “cheap”, then Enter" onChange={(avoid) => set({ voice: { ...kit.voice, avoid } })} />;
  }
}
