import { XIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PloyLogo } from "@/components/landing/ploy-logo";

/** The bare page of the welcome steps (spec §1.2a): the logo, one thing in the middle, a way out. */
export function OnboardingShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" className="flex items-baseline gap-2" aria-label="Ploy Ads Manager, home">
          <span className="self-center">
            <PloyLogo />
          </span>
          <span className="text-sm text-muted-foreground">Ads Manager</span>
        </Link>
        <Link href="/" aria-label="Close" className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground">
          <XIcon className="size-5" aria-hidden />
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-16 sm:px-6">{children}</main>
    </div>
  );
}
