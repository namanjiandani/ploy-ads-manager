import { CheckIcon } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { OnboardingShell } from "@/components/onboarding/shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "How it works · Ploy Ads Manager" };

const CARDS: { title: string; body: string; picture: ReactNode }[] = [
  { title: "Build your brand kit", body: "Enter your store's address. We read your colours, your fonts and how you sound, and you fix anything that's off.", picture: <KitPicture /> },
  { title: "Get campaign ideas", body: "Three campaigns made for your store, each with four finished ads. Or describe your own.", picture: <CampaignPicture /> },
  { title: "Make every ad yours", body: "Every 9:16 ad has a headline and a button. Change the words as you type, change the picture by asking, then approve.", picture: <AdPicture /> },
];

// How it works (spec §1.2a): what the app does, before asking for anything.
export default function HowItWorksPage() {
  return (
    <OnboardingShell>
      <div className="w-full max-w-6xl animate-in space-y-10 text-center duration-250 ease-snap fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none">
        <div className="space-y-3">
          <h1 className="font-display text-5xl sm:text-7xl">Welcome to Ploy ads</h1>
          <p className="text-lg text-muted-foreground">On-brand 9:16 ads for your store, ready to run.</p>
        </div>
        <ol className="grid gap-4 text-left md:grid-cols-3">
          {CARDS.map((c, i) => (
            <li key={c.title} className="flex flex-col gap-4 rounded-4xl bg-card p-6 shadow-card">
              <span className="font-display text-4xl text-muted-foreground/50">{i + 1}</span>
              <h2 className="text-xl font-semibold tracking-tight">{c.title}</h2>
              <p className="flex-1 text-[15px] text-muted-foreground">{c.body}</p>
              <div className="flex h-48 items-center justify-center overflow-hidden rounded-3xl bg-background" aria-hidden>
                {c.picture}
              </div>
            </li>
          ))}
        </ol>
        <Button asChild size="pill" className="h-13 px-10 text-base">
          <Link href="/start">Let&apos;s go</Link>
        </Button>
      </div>
    </OnboardingShell>
  );
}

function KitPicture() {
  return (
    <div className="grid grid-cols-2 gap-2 text-sm">
      <span className="flex items-center gap-1.5 rounded-2xl bg-card p-3 shadow-card">
        {["#212121", "#C3DBFF", "#FFB8FC", "#D1F48C"].map((c) => (
          <span key={c} className="size-5 rounded-full border border-foreground/10" style={{ backgroundColor: c }} />
        ))}
      </span>
      <span className="flex items-center justify-center rounded-2xl bg-card p-3 text-2xl font-bold shadow-card">Aa</span>
      <span className="col-span-2 flex justify-center gap-1.5 rounded-2xl bg-card p-3 shadow-card">
        {["Playful", "Warm", "Direct"].map((w) => (
          <span key={w} className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
            {w}
          </span>
        ))}
      </span>
    </div>
  );
}

function CampaignPicture() {
  return (
    <div className="flex gap-2">
      {[1, 2, 3, 4].map((n) => (
        <Image key={n} src={`/landing/ad-${n}.jpg`} alt="" width={144} height={256} className="aspect-9/16 w-16 rounded-lg object-cover shadow-card" />
      ))}
    </div>
  );
}

function AdPicture() {
  return (
    <div className="flex items-center gap-4">
      <Image src="/landing/ad-5.jpg" alt="" width={180} height={320} className="aspect-9/16 w-22 rounded-xl object-cover shadow-card" />
      <div className="space-y-2 text-xs">
        {["Headline", "Button"].map((f) => (
          <span key={f} className="block w-28 rounded-xl bg-card px-3 py-2 shadow-card">
            {f}
            <span className="mt-1.5 block h-1.5 w-16 rounded-full bg-muted" />
          </span>
        ))}
        <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1.5 font-semibold text-background">
          <CheckIcon className="size-3" /> Approve
        </span>
      </div>
    </div>
  );
}
