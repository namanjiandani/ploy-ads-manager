"use client";

import { useEffect, useState, useTransition } from "react";
import { archiveNote, listNotes } from "@/app/brands/[brandId]/note-actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { NoteRow } from "@/lib/notes/notes";

/**
 * Brand notes (spec §2.3, R10 D6): every active standing note, all brand-wide,
 * with Archive, then the archived ones. Shown in the setup screen's Brand section
 * and from the workspace header's Notes button. Reloads when `refreshKey`
 * changes (the chat moved on, so the agent may have saved one).
 */
export function NotesList({
  brandId,
  refreshKey,
  hideWhenEmpty = false,
  heading,
  onAvoidRemoved,
}: {
  brandId: string;
  refreshKey?: string;
  /** The setup screen shows the list only once there are notes. */
  hideWhenEmpty?: boolean;
  heading?: React.ReactNode;
  /**
   * An archived avoid note took its term out of the kit's `voice.avoid` (the
   * server does that when no other active avoid note has the same term), so a
   * kit form on the page can drop it too and not save it back.
   */
  onAvoidRemoved?: (term: string) => void;
}) {
  const [notes, setNotes] = useState<NoteRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    void listNotes(brandId)
      .then((rows) => !cancelled && setNotes(rows))
      .catch(() => !cancelled && setError("We couldn't load the notes."));
    return () => {
      cancelled = true;
    };
  }, [brandId, refreshKey]);

  const archive = (note: NoteRow) => {
    setArchiving(note.id);
    setError(null);
    startTransition(async () => {
      const res = await archiveNote(brandId, note.id).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      setArchiving(null);
      if (!res.ok) return setError(res.error);
      if (note.kind === "avoid") {
        const term = note.text.toLowerCase();
        const shared = notes?.some((n) => n.id !== note.id && n.status === "active" && n.kind === "avoid" && n.text.toLowerCase() === term);
        if (!shared) onAvoidRemoved?.(note.text);
      }
      setNotes((ns) => ns?.map((n) => (n.id === note.id ? { ...n, status: "archived" } : n)) ?? ns);
    });
  };

  if (!notes) {
    if (hideWhenEmpty) return null;
    return error ? <p className="text-sm text-destructive">{error}</p> : <div className="h-16 animate-pulse rounded-lg bg-muted" aria-busy />;
  }
  const active = notes.filter((n) => n.status === "active");
  const archived = notes.filter((n) => n.status === "archived");
  if (hideWhenEmpty && notes.length === 0) return null;

  return (
    <div className="space-y-3">
      {heading}
      {active.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No notes yet. Tell the agent a rule for every ad, like &ldquo;never say cheap&rdquo; or &ldquo;no dark backgrounds&rdquo;, and it
          offers to save it here.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card shadow-card">
          {active.map((n) => (
            <li key={n.id} className="flex items-start gap-3 p-3 text-sm">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="break-words">{noteLabel(n.kind, n.text)}</p>
                <p className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                  <span className="rounded-full border px-2 py-0.5">{n.kind === "avoid" ? "Avoid word" : "Rule"}</span>
                </p>
              </div>
              <Button size="sm" variant="outline" disabled={archiving === n.id} onClick={() => archive(n)}>
                {archiving === n.id && <Spinner />}
                Archive
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {archived.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Archived ({archived.length})</summary>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {archived.map((n) => (
              <li key={n.id} className="line-through decoration-muted-foreground/50">
                {noteLabel(n.kind, n.text)}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-xs text-muted-foreground">Notes apply to new briefs and images. Existing ads stay as they are.</p>
    </div>
  );
}

/** A note as the list shows it: a rule as written, an avoid note as Never say "grip". */
function noteLabel(kind: "avoid" | "rule", text: string): string {
  return kind === "avoid" ? `Never say \u201c${text}\u201d` : text;
}
