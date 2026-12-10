"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { deleteBrand } from "@/app/brands/[brandId]/brand-actions";
import { listOlderKitAds, loadKit, refreshKitFromSite, regenerateOlderKitAds, saveKit } from "@/app/brands/[brandId]/kit-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import type { Provenance } from "@/lib/brand-kit";
import { kitStatusLine, type KitSummary } from "@/lib/kit-summary";
import type { KitDraft } from "@/lib/setup/types";
import type { RefreshResult } from "@/lib/research/refresh";
import { KitRefreshDiff } from "./kit-refresh";
import { SavedArtifacts } from "./artifacts/saved-artifacts";
import { useBrandLive } from "./use-brand-live";
import { NotesList } from "./notes-list";
import { BrandSection } from "./setup/brand-section";
import { cleanKit, useKitForm } from "./setup/use-kit-form";

/**
 * The Brand kit tab (spec §1.8, R7 D3): the approved kit. Read-only until Edit; Save writes it and moves `kit_updated_at`,
 * then offers to regenerate ready ads made with the old kit (R7 D4).
 */
export function BrandKitPanel({
  brandId,
  brandName,
  onSaved,
}: {
  brandId: string;
  brandName: string;
  onSaved: (summary: KitSummary) => void;
}) {
  const [loaded, setLoaded] = useState<{ kit: KitDraft; provenance: Provenance; summary: KitSummary } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Set by a save in this tab: the regenerate offer only follows an edit.
  const [olderAds, setOlderAds] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadKit(brandId)
      .then((res) => {
        if (cancelled) return;
        if (res.ok) setLoaded(res);
        else setError(res.error);
      })
      .catch(() => !cancelled && setError("We couldn't load the brand kit."));
    return () => {
      cancelled = true;
    };
  }, [brandId, attempt]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-3 p-4 sm:p-8">
        <p className="text-sm text-destructive">{error}</p>
        <Button
          size="sm"
          onClick={() => {
            setError(null);
            setAttempt((a) => a + 1);
          }}
        >
          Retry
        </Button>
      </div>
    );
  }
  if (!loaded) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-8" aria-busy>
        <div className="h-8 w-1/3 animate-pulse rounded-lg bg-muted" />
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }
  return (
    <KitForm
      // A fresh form after each save, so edits start from what was saved.
      key={loaded.summary.updatedAt ?? ""}
      brandId={brandId}
      brandName={brandName}
      initial={loaded}
      onSaved={(summary, kit, provenance) => {
        // The saved provenance too, so the remounted form badges and cites what was saved.
        setLoaded((l) => (l ? { ...l, kit, summary, provenance } : l));
        onSaved(summary);
        void listOlderKitAds(brandId).then((ids) => setOlderAds(ids.length));
      }}
      // Keeps the copy Cancel resets to in step with the saved kit.
      onAvoidRemoved={(term) => setLoaded((l) => (l ? { ...l, kit: withoutAvoid(l.kit, term) } : l))}
      after={olderAds ? <OlderKitOffer brandId={brandId} count={olderAds} onDone={() => setOlderAds(null)} /> : null}
    />
  );
}

function KitForm({
  brandId,
  brandName,
  initial,
  onSaved,
  onAvoidRemoved,
  after,
}: {
  brandId: string;
  brandName: string;
  initial: { kit: KitDraft; provenance: Provenance; summary: KitSummary };
  onSaved: (summary: KitSummary, kit: KitDraft, provenance: Provenance) => void;
  /** An archived note took this term out of the saved kit's voice.avoid. */
  onAvoidRemoved: (term: string) => void;
  after?: ReactNode;
}) {
  const form = useKitForm(initial.kit, initial.provenance);
  const [editing, setEditing] = useState(false);
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const problems = Object.values(form.errors);
  // R7 D6: Refresh from site reads the site again and shows a diff here.
  const [refresh, setRefresh] = useState<RefreshResult | "loading" | null>(null);

  const startRefresh = () => {
    setRefresh("loading");
    void refreshKitFromSite(brandId)
      .catch((): RefreshResult => ({ ok: false, error: "We couldn't reach the server. Try again." }))
      .then(setRefresh);
  };

  const save = () =>
    startSaving(async () => {
      setSaveError(null);
      const kit = cleanKit(form.kit);
      const res = await saveKit({ brandId, kit, edited: [...form.edited] }).catch(() => ({
        ok: false as const,
        error: "We couldn't reach the server. Your edits are still here; try again.",
      }));
      if (!res.ok) return setSaveError(res.error);
      onSaved(res.summary, kit, res.provenance);
    });

  return (
    <div className="@container flex min-h-full flex-col">
      <div className="mx-auto w-full max-w-2xl flex-1 space-y-6 p-4 sm:p-8 @4xl:max-w-5xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">Brand kit</h1>
            <p className="text-sm text-muted-foreground">
              {capitalise(kitStatusLine(initial.summary))}. Every ad uses it. Edits apply to new briefs and ads;
              approved ads never change.
            </p>
          </div>
          {!editing && refresh === null && (
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={startRefresh}>
                Refresh from site
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
                Edit
              </Button>
            </div>
          )}
        </div>
        {after}
        {refresh === "loading" && (
          <div role="status" className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
            <Spinner /> Reading your site again. This takes a minute or two; nothing changes until you apply.
          </div>
        )}
        {refresh && refresh !== "loading" && !refresh.ok && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 text-sm">
            <p className="min-w-0 flex-1 text-destructive">{refresh.error}</p>
            <Button size="sm" variant="ghost" onClick={() => setRefresh(null)}>
              Close
            </Button>
            <Button size="sm" onClick={startRefresh}>
              Retry
            </Button>
          </div>
        )}
        {refresh && refresh !== "loading" && refresh.ok && (
          <KitRefreshDiff
            brandId={brandId}
            kit={initial.kit}
            changes={refresh.changes}
            warnings={refresh.warnings}
            onApplied={(summary, kit, provenance) => {
              setRefresh(null);
              onSaved(summary, kit, provenance);
            }}
            onClose={() => setRefresh(null)}
          />
        )}

        {/* Read-only until Edit: the same fields, disabled (R7 D3). */}
        <fieldset disabled={!editing} className={editing ? undefined : "opacity-90"}>
          <legend className="sr-only">Brand kit fields</legend>
          <BrandSection brandId={brandId} kit={form.kit} update={form.update} badge={form.badge} cite={form.cite} errors={form.errors} />
        </fieldset>

        <NotesList
          brandId={brandId}
          heading={<h2 className="font-semibold">Brand notes</h2>}
          onAvoidRemoved={(term) => {
            // The server already took the term out of voice.avoid: drop it here
            // too, or the next Save brand kit would write it back.
            form.update("voice", withoutAvoid(form.kit, term).voice, false);
            onAvoidRemoved(term);
          }}
        />
        <SavedArtifacts brandId={brandId} />
        <DeleteBrand brandId={brandId} brandName={brandName} />
      </div>

      {editing && (
        <div className="sticky bottom-0 border-t bg-card/95 backdrop-blur">
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 p-4 sm:flex-row sm:items-center sm:px-8">
            <div className="min-w-0 flex-1 text-sm">
              {saveError ? (
                <p className="text-destructive">{saveError}</p>
              ) : problems.length ? (
                <p className="text-muted-foreground">{problems[0]}</p>
              ) : null}
            </div>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => {
                form.reset(initial.kit);
                setSaveError(null);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
            <Button size="pill" onClick={save} disabled={saving || problems.length > 0 || form.edited.size === 0}>
              {saving && <Spinner />}
              {saveError ? "Retry" : "Save brand kit"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The kit without `term` in voice.avoid, matched ignoring case as the server does. */
function withoutAvoid(kit: KitDraft, term: string): KitDraft {
  const t = term.toLowerCase();
  return { ...kit, voice: { ...kit.voice, avoid: kit.voice.avoid.filter((a) => a.toLowerCase() !== t) } };
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * R7 D4: after a kit edit, one line offers to bring ready ads up to date.
 * Never automatic; approved ads are never in the count.
 */
function OlderKitOffer({ brandId, count, onDone }: { brandId: string; count: number; onDone: () => void }) {
  const [busy, startBusy] = useTransition();
  const [result, setResult] = useState<string | null>(null);

  const regenerate = () =>
    startBusy(async () => {
      const res = await regenerateOlderKitAds(brandId).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      if (!res.ok) return setResult(res.error);
      const skipped = res.skipped.length ? ` ${res.skipped.length} couldn't start: ${res.skipped[0].error}` : "";
      setResult(`Regenerating ${res.started} ad${res.started === 1 ? "" : "s"}. They update in place in about a minute.${skipped}`);
    });

  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
      {result ? (
        <>
          <p className="min-w-0 flex-1">{result}</p>
          <Button size="sm" variant="ghost" onClick={onDone}>
            Close
          </Button>
        </>
      ) : (
        <>
          <p className="min-w-0 flex-1">
            {count} ready ad{count === 1 ? " was" : "s were"} made with the old kit. Regenerate {count === 1 ? "it" : "them"}?
            Approved ads stay as they are.
          </p>
          <Button size="sm" variant="ghost" onClick={onDone} disabled={busy}>
            Not now
          </Button>
          <Button size="sm" onClick={regenerate} disabled={busy}>
            {busy && <Spinner />}
            Regenerate {count}
          </Button>
        </>
      )}
    </div>
  );
}

/**
 * Spec §1.8, #184: the last section of the Brand kit tab. A confirm dialog says what goes with the brand;
 * on success the visitor lands on Home.
 */
function DeleteBrand({ brandId, brandName }: { brandId: string; brandName: string }) {
  const router = useRouter();
  const { ads } = useBrandLive();
  const [open, setOpen] = useState(false);
  const [deleting, startDeleting] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const total = ads?.length ?? 0;
  const approved = ads?.filter((a) => a.approved_version_id).length ?? 0;

  const confirm = () =>
    startDeleting(async () => {
      setError(null);
      const res = await deleteBrand(brandId).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      if (!res.ok) return setError(res.error);
      router.push("/");
      router.refresh();
    });

  return (
    <section className="space-y-2 border-t pt-6">
      <h2 className="font-semibold">Delete brand</h2>
      <p className="text-sm text-muted-foreground">
        Removes {brandName} with its products, ads, runs, notes and artifacts. This can&apos;t be undone.
      </p>
      <Button type="button" variant="destructive" size="sm" onClick={() => setOpen(true)}>
        Delete brand
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (deleting) return;
          setOpen(next);
          setError(null);
        }}
      >
        <DialogContent showCloseButton={!deleting}>
          <DialogHeader>
            <DialogTitle>Delete {brandName}?</DialogTitle>
            <DialogDescription>
              {total === 0
                ? "This deletes its products, runs, notes and artifacts. It has no ads yet."
                : `This deletes ${total} ad${total === 1 ? "" : "s"}${approved ? ` (${approved} approved)` : ""} with ${
                    total === 1 ? "its image" : "their images"
                  }, and the brand's products, runs, notes and artifacts.`}{" "}
              This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button variant="outline" disabled={deleting} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={confirm}>
              {deleting && <Spinner />}
              Delete brand
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
