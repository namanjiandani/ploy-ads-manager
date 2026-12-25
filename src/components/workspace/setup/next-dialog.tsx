"use client";

import { MegaphoneIcon, PackageIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

/** "What do you want to make?" (spec §1.4): opens on Let's go, while the brand kit saves behind it. */
export function NextDialog({ open, going, onCampaigns, onClose }: { open: boolean; going: boolean; onCampaigns: () => void; onClose: () => void }) {
  const card = "flex flex-col items-start gap-3 rounded-3xl border bg-card p-5 text-left";
  const icon = "flex size-12 items-center justify-center rounded-2xl bg-muted [&_svg]:size-6";
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !going && onClose()}>
      <DialogContent className="gap-6 rounded-4xl p-6 sm:max-w-2xl sm:p-8">
        <DialogHeader className="items-center text-center">
          <DialogTitle className="text-2xl">Your brand kit is ready</DialogTitle>
          <DialogDescription className="text-base">What do you want to make?</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onCampaigns}
            disabled={going}
            className={`${card} transition-[box-shadow,border-color] outline-none hover:border-foreground hover:shadow-card focus-visible:border-foreground focus-visible:ring-3 focus-visible:ring-ring/40`}
          >
            <span className={icon}>{going ? <Spinner /> : <MegaphoneIcon aria-hidden />}</span>
            <span className="text-lg font-semibold">Campaigns</span>
            <span className="text-sm text-muted-foreground">Ideas made for your brand, each with four finished ads. Or describe your own.</span>
          </button>
          <button type="button" disabled className={`${card} cursor-not-allowed opacity-55`}>
            <span className={icon}>
              <PackageIcon aria-hidden />
            </span>
            <span className="flex items-center gap-2 text-lg font-semibold">
              Product ads <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">Coming soon</span>
            </span>
            <span className="text-sm text-muted-foreground">Pick one product and get a set of ads for it.</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
