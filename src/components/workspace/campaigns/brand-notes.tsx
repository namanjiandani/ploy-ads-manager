"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { keepOldStyle, keepRetext, redrawOldStyle, retryRetext, undoRetext } from "@/app/brands/[brandId]/campaign-actions";
import { imagePrice } from "@/app/brands/[brandId]/product-actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { RETEXT_FAILED } from "@/lib/campaigns/types";
import { usesPictureStyle } from "@/lib/product-ads/templates";
import { isRunning } from "../ads/ad-card";
import { useBrandLive } from "../use-brand-live";

/** What a brand edit did, or could do, to the ads already made (spec §2.5). */
export function BrandNotes({ brandId }: { brandId: string }) {
  const { data, reload } = useBrandLive();
  const [price, setPrice] = useState<number | null>(null);
  const [busy, start] = useTransition();
  const since = data?.pictureStyleChangedAt ?? null;
  const open = (data?.ads ?? []).filter((a) => !a.approved_version_id && !a.rejected_at);
  const old = since ? open.filter((a) => a.version_created_at && Date.parse(a.version_created_at) < Date.parse(since) && !isRunning(a) && a.status === "ready" && usesPictureStyle(a.template)) : [];
  const reworded = open.filter((a) => a.text_before);
  const failed = data?.campaigns.some((c) => c.status === "live" && c.error === RETEXT_FAILED);
  const showStyle = old.length > 0;

  useEffect(() => {
    if (showStyle) void imagePrice().then(setPrice, () => {});
  }, [showStyle]);

  const act = (fn: (id: string) => Promise<{ ok: true } | { ok: false; error: string } | void>) =>
    start(async () => {
      const res = await fn(brandId).catch(() => ({ ok: false as const, error: "We couldn't reach the server. Try again." }));
      if (res && !res.ok) toast.error(res.error);
      await reload();
    });

  return (
    <>
      {failed && (
        <Note text={<><b className="font-semibold">Your brand changed, but we couldn&apos;t update some headlines.</b> They still have the old wording.</>}>
          <Button size="pill" disabled={busy} onClick={() => act(retryRetext)}>
            {busy && <Spinner />} Retry
          </Button>
        </Note>
      )}
      {reworded.length > 0 && (
        <Note text={<><b className="font-semibold">We updated {reworded.length} headline{reworded.length === 1 ? "" : "s"}</b> to match your brand.</>}>
          <Button size="pill" variant="outline" disabled={busy} onClick={() => act(undoRetext)}>
            Undo
          </Button>
          <Button size="pill" disabled={busy} onClick={() => act(keepRetext)}>
            Looks good
          </Button>
        </Note>
      )}
      {showStyle && (
        <Note text={<><b className="font-semibold">Your picture style changed.</b> The ads you have still use the old one.</>}>
          <Button size="pill" variant="outline" disabled={busy} onClick={() => act(keepOldStyle)}>
            Keep them
          </Button>
          <Button size="pill" disabled={busy} onClick={() => act(redrawOldStyle)}>
            {busy && <Spinner />} Redraw {old.length} ad{old.length === 1 ? "" : "s"}
            {price !== null && `, about $${(price * old.length).toFixed(2)}`}
          </Button>
        </Note>
      )}
    </>
  );
}

function Note({ text, children }: { text: React.ReactNode; children: React.ReactNode }) {
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-5 py-3.5 text-sm shadow-card">
      <p>{text}</p>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}
