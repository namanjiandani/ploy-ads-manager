"use client";

import { BookmarkIcon, CheckIcon, ImageIcon, PencilIcon, RefreshCwIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { ChatUIMessage } from "@/lib/chat/tools";
import type { NotePart } from "@/lib/notes/note-calls";
import { cn } from "@/lib/utils";

type Part = ChatUIMessage["parts"][number];
type AskUserPart = Extract<Part, { type: "tool-askUser" }>;
type EditAdPart = Extract<Part, { type: "tool-editAd" }>;
type RegenerateAdPart = Extract<Part, { type: "tool-regenerateAd" }>;

/** The ad attached to a message (spec §2.2), as a chip: "Leopard · Problem-solution". */
export function AdChip({
  label,
  image,
  onRemove,
  className,
}: {
  label: string;
  /** A 9:16 thumbnail (the input's chip); sent messages show the icon. */
  image?: string | null;
  onRemove?: () => void;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border bg-background px-2.5 py-0.5 text-xs",
        image && "rounded-lg py-1 pl-1",
        className,
      )}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage public URL
        <img src={image} alt="" className="aspect-[9/16] h-8 shrink-0 rounded-sm border object-cover" />
      ) : (
        <ImageIcon className="size-3 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <span className="truncate">{label}</span>
      {onRemove && (
        <button type="button" onClick={onRemove} className="-mr-1 rounded-full p-0.5 hover:bg-muted" aria-label={`Detach ${label}`}>
          <XIcon className="size-3" />
        </button>
      )}
    </span>
  );
}

/**
 * `askUser` (spec §2.1, §2.2): the question with quick replies. Only the
 * open call (in the newest message, not answered) takes a click; a click
 * gives the call its output, which resumes the agent. If the user typed an
 * answer instead, the options stay greyed out.
 */
export function AskUserCard({
  part,
  active,
  onAnswer,
}: {
  part: AskUserPart;
  active: boolean;
  onAnswer: (answer: string) => void;
}) {
  if (part.state === "input-streaming" || !part.input) return null;
  const answer = part.state === "output-available" ? part.output.answer : null;
  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
      <p>{part.input.question}</p>
      <div className="flex flex-wrap gap-2">
        {part.input.options.map((o) => (
          <Button
            key={o}
            size="sm"
            variant={answer === o ? "default" : "outline"}
            disabled={!active || part.state !== "input-available"}
            onClick={() => onAnswer(o)}
          >
            {answer === o && <CheckIcon aria-hidden />}
            {o}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** `editAd` in the chat: what is changing, or why it was refused. */
export function EditAdCard({ part }: { part: EditAdPart }) {
  if (part.state === "input-streaming") return null;
  const out = part.state === "output-available" ? part.output : null;
  if (out && !out.ok) return <ToolLine icon={<XIcon className="size-3.5 text-destructive" />}>{out.error}</ToolLine>;
  if (part.state === "output-error") return <ToolLine icon={<XIcon className="size-3.5 text-destructive" />}>The edit didn&apos;t start.</ToolLine>;
  return (
    <ToolLine icon={out ? <PencilIcon className="size-3.5 text-muted-foreground" /> : <Spinner className="size-3.5" />}>
      Edit: {part.input.instruction}
    </ToolLine>
  );
}

/** `regenerateAd` in the chat: rewriting, then the new brief's headline and scene. */
export function RegenerateAdCard({ part }: { part: RegenerateAdPart }) {
  if (part.state === "input-streaming") return null;
  if (part.state === "output-error") return <ToolLine icon={<XIcon className="size-3.5 text-destructive" />}>The new image didn&apos;t start.</ToolLine>;
  if (part.state !== "output-available") {
    return <ToolLine icon={<Spinner className="size-3.5" />}>Rewriting the brief…</ToolLine>;
  }
  const out = part.output;
  if (!out.ok) return <ToolLine icon={<XIcon className="size-3.5 text-destructive" />}>{out.error}</ToolLine>;
  return (
    <ToolLine icon={<RefreshCwIcon className="size-3.5 text-muted-foreground" />}>
      <span className="block">New brief: &ldquo;{out.brief.headline}&rdquo;</span>
      <span className="line-clamp-2 text-muted-foreground">{out.brief.scene}</span>
    </ToolLine>
  );
}

/** How a note reads in the Notes list: an avoid term as Never say "…". */
export function noteLabel(kind: "avoid" | "rule", text: string): string {
  return kind === "avoid" ? `Never say \u201c${text}\u201d` : text;
}

/** The same, quoted for the card: "No dark backgrounds", Never say "grip". */
function quotedNote(kind: "avoid" | "rule", text: string): string {
  return kind === "avoid" ? noteLabel(kind, text) : `\u201c${text}\u201d`;
}

/**
 * `proposeStandingNote` (spec §2.3): "Save this for all future ads? 'Never
 * say grip' · Brand-wide" with Save and Don't save. Only cards in the newest
 * message with a note call take a click; once saved, the card says that
 * existing ads are unchanged.
 */
export function NoteCard({
  part,
  active,
  answering,
  error,
  onAnswer,
}: {
  part: NotePart;
  active: boolean;
  answering: boolean;
  error?: string;
  onAnswer: (approved: boolean) => void;
}) {
  if (part.state === "input-streaming" || !part.input) return null;
  const { kind, text, scope } = part.input;
  const label = quotedNote(kind, text);
  const out = part.state === "output-available" ? part.output : null;

  if (out?.ok) {
    return (
      <div className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
        <p className="flex items-start gap-2">
          <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden />
          <span>
            Saved: {label} &middot; {out.scopeLabel}
          </span>
        </p>
        <p className="text-muted-foreground">{out.appliesTo}</p>
      </div>
    );
  }
  if (out && !out.ok) return <ToolLine icon={<XIcon className="size-3.5 text-destructive" />}>{out.error}</ToolLine>;
  if (part.state === "output-error") return <ToolLine icon={<XIcon className="size-3.5 text-destructive" />}>Saving the note failed.</ToolLine>;
  const denied = part.state === "output-denied" || (part.state === "approval-responded" && !part.approval.approved);
  if (denied) {
    return <ToolLine icon={<XIcon className="size-3.5 text-muted-foreground" />}>Not saved: {label}</ToolLine>;
  }

  const waiting = part.state === "approval-requested";
  const saving = answering || (part.state === "approval-responded" && part.approval.approved);
  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm">
      <p className="flex items-start gap-2">
        <BookmarkIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span>
          {scope === "brand" ? "Save this for all future ads?" : "Save this for future ads in this campaign?"} {label} &middot;{" "}
          <span className="font-medium">{scope === "brand" ? "Brand-wide" : "This campaign only"}</span>
        </span>
      </p>
      {waiting && active && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={answering} onClick={() => onAnswer(true)}>
            {answering && <Spinner />}
            Save
          </Button>
          <Button size="sm" variant="outline" disabled={answering} onClick={() => onAnswer(false)}>
            Don&apos;t save
          </Button>
        </div>
      )}
      {waiting && !active && <p className="text-xs text-muted-foreground">Not answered.</p>}
      {saving && !answering && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Spinner className="size-3" /> Saving…
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function ToolLine({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="min-w-0">{children}</span>
    </div>
  );
}
