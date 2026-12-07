"use client";

// Brand kit → Saved artifacts (spec §1.8, R10 D5): one row per active
// artifact with its summary pills, "Used on N products", Edit and Archive,
// plus + New artifact. The form has the composer's fields plus rules.
import { PlusIcon } from "lucide-react";
import { useEffect, useId, useState, useTransition } from "react";
import {
  archiveBrandArtifact,
  createBrandArtifact,
  listBrandArtifacts,
  updateBrandArtifact,
} from "@/app/brands/[brandId]/artifact-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ARTIFACT_NAME_MAX, artifactPills, usedOnLabel, type Artifact } from "@/lib/artifacts/schema";
import { AnglesField, EMPTY_DRAFT, GoalField, OfferFields, RulesField, toDraft, VariationsField, type SettingsDraft } from "./settings-fields";

export function SavedArtifacts({ brandId, refreshKey }: { brandId: string; refreshKey?: string | number }) {
  const [items, setItems] = useState<Artifact[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // "new", an artifact id being edited, or nothing.
  const [editing, setEditing] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    void listBrandArtifacts(brandId)
      .then((rows) => !cancelled && setItems(rows))
      .catch(() => !cancelled && setError("We couldn't load the saved artifacts."));
    return () => {
      cancelled = true;
    };
  }, [brandId, refreshKey]);

  const archive = (a: Artifact) => {
    setArchiving(a.id);
    setError(null);
    startTransition(async () => {
      const res = await archiveBrandArtifact(brandId, a.id).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      setArchiving(null);
      if (!res.ok) return setError(res.error);
      setItems((xs) => xs?.filter((x) => x.id !== a.id) ?? xs);
    });
  };

  const saved = (a: Artifact) => {
    setItems((xs) => {
      const rest = (xs ?? []).filter((x) => x.id !== a.id);
      const old = xs?.find((x) => x.id === a.id);
      return old ? (xs ?? []).map((x) => (x.id === a.id ? { ...a, usedOn: old.usedOn } : x)) : [a, ...rest];
    });
    setEditing(null);
  };

  return (
    <section className="space-y-3" aria-labelledby="saved-artifacts-heading">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 id="saved-artifacts-heading" className="font-semibold">
            Saved artifacts
          </h2>
          <p className="text-sm text-muted-foreground">Reusable setups for Create ad, on any product.</p>
        </div>
        {editing !== "new" && (
          <Button size="sm" onClick={() => setEditing("new")}>
            <PlusIcon /> New artifact
          </Button>
        )}
      </div>
      {editing === "new" && <ArtifactForm brandId={brandId} onSaved={saved} onCancel={() => setEditing(null)} />}
      {!items ? (
        error ? <p className="text-sm text-destructive">{error}</p> : <div className="h-16 animate-pulse rounded-lg bg-muted" aria-busy />
      ) : items.length === 0 && editing !== "new" ? (
        <p className="text-sm text-muted-foreground">
          None yet. Save one from Create ad, or make one here: an offer and direction you can apply to any product in one click.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card shadow-card">
          {items.map((a) =>
            editing === a.id ? (
              <li key={a.id} className="p-3">
                <ArtifactForm brandId={brandId} artifact={a} onSaved={saved} onCancel={() => setEditing(null)} />
              </li>
            ) : (
              <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 text-sm">
                <p className="min-w-40 font-medium break-words">{a.name}</p>
                <p className="flex min-w-0 flex-1 flex-wrap gap-1.5 text-xs text-muted-foreground">
                  {artifactPills(a).map((p, i) => (
                    <span key={i} className="rounded-full border px-2 py-0.5">
                      {p}
                    </span>
                  ))}
                </p>
                <span className="text-xs text-muted-foreground">{usedOnLabel(a.usedOn)}</span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setEditing(a.id)} disabled={editing !== null}>
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => archive(a)} disabled={archiving === a.id}>
                    {archiving === a.id && <Spinner />}
                    Archive
                  </Button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
      {items && error && <p className="text-sm text-destructive">{error}</p>}
    </section>
  );
}

/** Create or edit one artifact. Also used by the kit screen's set-aside "Save as artifact" (prefilled). */
export function ArtifactForm({
  brandId,
  artifact,
  initial,
  onSaved,
  onCancel,
}: {
  brandId: string;
  artifact?: Artifact;
  initial?: { name: string; draft: SettingsDraft };
  onSaved: (a: Artifact) => void;
  onCancel: () => void;
}) {
  const uid = useId();
  const [name, setName] = useState(artifact?.name ?? initial?.name ?? "");
  const [draft, setDraft] = useState<SettingsDraft>(artifact ? toDraft(artifact) : (initial?.draft ?? EMPTY_DRAFT));
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const set = (patch: Partial<SettingsDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const save = () =>
    startSaving(async () => {
      setError(null);
      const input = { name, ...draft, goal: draft.goal, rules: draft.rules };
      const res = await (artifact ? updateBrandArtifact(brandId, artifact.id, input) : createBrandArtifact(brandId, input)).catch(() => ({
        ok: false as const,
        error: "We couldn't reach the server. Try again.",
      }));
      if (!res.ok) return setError(res.error);
      onSaved(res.artifact);
    });

  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-4 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="space-y-2">
        <label htmlFor={`${uid}-name`} className="text-sm font-medium">
          Name
        </label>
        <Input id={`${uid}-name`} value={name} maxLength={ARTIFACT_NAME_MAX} autoFocus placeholder="e.g. Holiday 20% off" onChange={(e) => setName(e.currentTarget.value)} />
      </div>
      <VariationsField value={draft.ideasCount} onChange={(n) => set({ ideasCount: n })} />
      <GoalField id={`${uid}-goal`} draft={draft} onChange={set} />
      <OfferFields id={`${uid}-offer`} offer={draft.offer} onChange={(offer) => set({ offer })} />
      <AnglesField value={draft.preferredAngles} onChange={(preferredAngles) => set({ preferredAngles })} />
      <RulesField value={draft.rules} onChange={(rules) => set({ rules })} />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving || !name.trim()}>
          {saving && <Spinner />}
          {artifact ? "Save changes" : "Save artifact"}
        </Button>
      </div>
    </form>
  );
}
