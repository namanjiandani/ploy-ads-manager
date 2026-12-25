import type { Metadata } from "next";
import { StartBrandForm } from "@/components/home/start-brand-form";
import { OnboardingShell } from "@/components/onboarding/shell";

export const metadata: Metadata = { title: "Enter your store · Ploy Ads Manager" };

// startBrand posts to this page too, and runs research in after() (spec §5.4).
export const maxDuration = 300;

// Enter your store (spec §1.2a): the second way in, after How it works.
export default function StartPage() {
  return (
    <OnboardingShell>
      <div className="w-full max-w-xl space-y-6 rounded-4xl bg-card p-6 text-center shadow-[0_12px_40px_rgb(33_33_33/0.13)] sm:p-10">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Enter your store</h1>
          <p className="text-muted-foreground">We&apos;ll read it and build your brand kit. It takes about a minute.</p>
        </div>
        <StartBrandForm id="start-url" autoFocus label="Continue" />
      </div>
    </OnboardingShell>
  );
}
