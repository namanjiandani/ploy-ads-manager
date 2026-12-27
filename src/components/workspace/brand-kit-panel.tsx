"use client";

import { RefreshCwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteBrand } from "@/app/brands/[brandId]/brand-actions";
import { saveKit } from "@/app/brands/[brandId]/kit-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ThemeMenu } from "@/components/theme/theme-menu";
import { Spinner } from "@/components/ui/spinner";
import type { KitSummary } from "@/lib/kit-summary";
import type { RefreshResult } from "@/lib/research/refresh";
import { BrandNotes } from "./campaigns/brand-notes";
import { KitRefreshDiff } from "./kit-refresh";
import { LoadingLine, WAITS } from "./loading-line";
import { BrandCards } from "./setup/brand-cards";
import { KitLoading, useKitScreen } from "./setup/brand-screen";
import { useBrandLive } from "./use-brand-live";

/** The Brand kit tab (spec §1.8): the brand cards, each saved on its own, Refresh from site and Delete brand. */
export function BrandKitPanel({ brandId, brandName, onSaved, onMakeCampaign }: { brandId: string; brandName: string; onSaved: (summary: KitSummary) => void; onMakeCampaign: (text: string) => void }) {
  const { data, fresh, setData, error, retry } = useKitScreen(brandId);
  const live = useBrandLive();
  const [refresh, setRefresh] = useState<RefreshResult | "loading" | null>(null);
  if (!data) return <KitLoading error={error} retry={retry} />;

  const startRefresh = () => {
    setRefresh("loading");
    // A route, not an action, so the tab's other actions don't wait for it.
    void fetch(`/api/brands/${brandId}/kit/refresh`, { method: "POST" })
      .then((res): Promise<RefreshResult> => res.json())
      .catch((): RefreshResult => ({ ok: false, error: "We couldn't reach the server. Try again." }))
      .then(setRefresh);
  };
  const saved = (summary: KitSummary, kit: typeof data.kit, provenance: typeof data.provenance) => {
    setData({ ...data, kit, provenance });
    onSaved(summary);
    // The picture style note, or a new font, comes with this.
    void live.reload();
  };

  return (
    <div inert={!fresh} className="@container mx-auto w-full max-w-6xl space-y-6 p-4 pb-16 sm:px-8 sm:pt-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="page-title text-4xl">Brand kit</h1>
          <p className="text-muted-foreground">Every ad follows this. Ads you&apos;ve approved never change.</p>
        </div>
        <div className="flex items-center gap-1">
          <Button size="pill" variant="outline" className="bg-card" onClick={startRefresh} disabled={refresh === "loading"}>
            <RefreshCwIcon aria-hidden /> Refresh from site
          </Button>
          {/* The rail has no room for it on a phone. */}
          <ThemeMenu className="sm:hidden" />
        </div>
      </div>
      <BrandNotes brandId={brandId} />
      {refresh === "loading" && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl bg-card px-5 py-3.5 text-sm shadow-card">
          <LoadingLine lines={WAITS.refresh} className="text-foreground" />
          <p className="text-muted-foreground">Usually about a minute</p>
        </div>
      )}
      {refresh && refresh !== "loading" && !refresh.ok && (
        <p role="alert" className="text-sm text-destructive">
          {refresh.error}
        </p>
      )}
      {refresh && refresh !== "loading" && refresh.ok && (
        <KitRefreshDiff
          brandId={brandId}
          kit={data.kit}
          changes={refresh.changes}
          warnings={refresh.warnings}
          onApplied={(summary, kit, provenance) => {
            setRefresh(null);
            saved(summary, kit, provenance);
          }}
          onClose={() => setRefresh(null)}
        />
      )}
      <BrandCards
        brandId={brandId}
        kit={data.kit}
        provenance={data.provenance}
        photos={data.photos}
        setAside={data.setAside}
        onSave={async (kit, edited) => {
          const res = await saveKit({ brandId, kit, edited }).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Your edit is still here." }));
          if (!res.ok) return res.error;
          saved(res.summary, kit, res.provenance);
          return null;
        }}
        onMakeCampaign={onMakeCampaign}
      />
      <DeleteBrand brandId={brandId} brandName={brandName} />
    </div>
  );
}

/**
 * Delete brand (spec §1.8, #184), last on the tab. A confirm dialog says what goes with the brand;
 * on success the visitor lands on Home.
 */
function DeleteBrand({ brandId, brandName }: { brandId: string; brandName: string }) {
  const router = useRouter();
  const { data } = useBrandLive();
  const [open, setOpen] = useState(false);
  const [deleting, startDeleting] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const ads = data?.ads;
  const total = ads?.length ?? 0;
  const campaigns = data?.campaigns.length ?? 0;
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
    <section className="space-y-3 border-t pt-6">
      <h2 className="font-semibold">Delete brand</h2>
      <p className="text-sm text-muted-foreground">
        Removes {brandName} with its campaigns, ads and rules. This can&apos;t be undone.
      </p>
      <Button type="button" variant="destructive" size="pill" onClick={() => setOpen(true)}>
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
              This deletes {campaigns} campaign{campaigns === 1 ? "" : "s"} and {total} ad{total === 1 ? "" : "s"}
              {approved ? ` (${approved} approved)` : ""} with their images.{" "}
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
