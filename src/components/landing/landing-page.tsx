import Image from "next/image";
import { CheckIcon, PlusIcon } from "lucide-react";
import { BrandCard, type BrandCardData } from "@/components/home/brand-card";
import { SaveYourWork, type Account } from "@/components/home/save-your-work";
import { StartBrandForm } from "@/components/home/start-brand-form";
import { Balloon } from "./balloon";
import { ScrollFill } from "./scroll-fill";

// Home as a Ploy feature page (spec §1.2, decisions.md 2026-12-08 and
// 2026-12-09). Laid out like ploy.ai/features/ai-website-builder: hero, the
// visitor's brands (once they have any), scroll-fill statement, how it works,
// gallery, who it's for, FAQ.

// Approved ads made with this app (public/landing/), 9:16.
const ADS = [
  { src: "/landing/ad-1.jpg", store: "loopycases.com" },
  { src: "/landing/ad-2.jpg", store: "allbirds.com" },
  { src: "/landing/ad-3.jpg", store: "fiadh.ie" },
  { src: "/landing/ad-4.jpg", store: "loopycases.com" },
  { src: "/landing/ad-5.jpg", store: "allbirds.com" },
  { src: "/landing/ad-6.jpg", store: "fiadh.ie" },
  { src: "/landing/ad-7.jpg", store: "loopycases.com" },
  { src: "/landing/ad-8.jpg", store: "allbirds.com" },
  { src: "/landing/ad-9.jpg", store: "fiadh.ie" },
  { src: "/landing/ad-10.jpg", store: "allbirds.com" },
];

const STEPS = [
  {
    label: "Read",
    title: "Drop a URL. We read the store.",
    body: "Point it at your Shopify store. It reads every product and price straight from the catalog, then your homepage for the voice, colours, fonts and logo that make the brand yours.",
    points: [
      "Prices and photos come from Shopify, so they're exact",
      "Voice, audience and proof points, each with the quote it came from",
      "Never a blank page: you start from what's already yours",
    ],
  },
  {
    label: "Check",
    title: "You check the brand. Once.",
    body: "Before any ad is drawn, you see the brand kit it built. Everything it guessed shows where it came from, so checking takes a minute, not an afternoon.",
    points: [
      "Fix a colour, a line of voice or the audience in place",
      "Standing notes like “never show a discount” apply to every ad after",
      "Refresh from your site whenever the brand moves",
    ],
  },
  {
    label: "Make",
    title: "Briefs first. Then 9:16 ads.",
    body: "Pick a product, a goal and an offer. It writes the briefs (the angle, the scene, the headline) and you edit them before a single image is drawn.",
    points: [
      "Up to six angles per product, each a different reason to buy",
      "Drawn at 9:16 for Stories, Reels and TikTok",
      "Every ad's text is read back and checked before you see it",
    ],
  },
  {
    label: "Review",
    title: "Approve it, or say what's off.",
    body: "Ads land in one place. Approve the ones you'd run, reject the rest, or tell it what's wrong in plain words and get a new version beside the old one.",
    points: [
      "One-click fixes: warmer light, cleaner background, bigger product",
      "Every version kept, so you can always go back",
      "Download the approved PNGs, ready to upload",
    ],
  },
  {
    label: "Iterate",
    title: "Your notes make the next ad better.",
    body: "Feedback doesn't vanish with the ad. Notes that apply to the whole brand become standing notes, so the next batch starts where the last one ended.",
    points: [
      "More angles on a winner, or another run on the same brief",
      "Standing notes carry into every future brief",
      "The library grows; the brand stays consistent",
    ],
  },
];

const AUDIENCES = [
  {
    label: "Shopify founders",
    line: "Run paid social before there's a designer to hire.",
    points: ["Ads for a new drop in minutes", "On-brand without a design pass", "Test angles, not just colours"],
  },
  {
    label: "Agencies",
    soon: true,
    line: "On-brand ads for every client store you manage.",
    points: ["One workspace per client", "Each brand's rules kept apart", "Cut production time, keep the margin"],
  },
  {
    label: "Any store",
    soon: true,
    line: "WooCommerce, BigCommerce and custom storefronts.",
    points: ["Same read, check, make loop", "Catalog from your platform's feed", "No Shopify required"],
  },
];

const FAQ = [
  {
    q: "What does it read from my store?",
    a: "Your public Shopify catalog (products, prices, photos) and your homepage: colours, fonts, logo, and the words you already use. From those it writes a brand kit with a one-liner, an audience, a voice and proof points, each with the quote it was based on.",
  },
  {
    q: "Which stores does it work with?",
    a: "Shopify stores, for now. It reads prices from the catalog rather than guessing them from the page, which keeps every price in an ad exact. Other platforms are next.",
  },
  {
    q: "Will the ads get my prices and product right?",
    a: "Prices and offers come from the catalog and your run settings, never from the image model. The product is drawn from your own photos, and every ad's text is read back and checked against the brief before you see it.",
  },
  {
    q: "Can I change what it learned about my brand?",
    a: "Yes. The brand kit is yours to edit before any ad is made, and any time after. Standing notes (“always show the strap”, “no beach scenes”) apply to every brief from then on.",
  },
  {
    q: "What do I get at the end?",
    a: "Approved 9:16 PNGs, one per ad, ready for Stories, Reels and TikTok. Every version stays in your library with the brief it came from.",
  },
  {
    q: "Do I need an account?",
    a: "No. Your workspace starts the moment you open the page. Save your work with an email and password to keep it, or to open it in another browser.",
  },
];

export function LandingPage({ account, brands }: { account: Account | null; brands: BrandCardData[] }) {
  const hasBrands = brands.length > 0;
  return (
    <div className="w-full overflow-x-clip">
      <Nav showSignIn={!!account && !account.email} showBrands={hasBrands} />
      <Hero />
      {hasBrands && <YourBrands brands={brands} account={account} />}
      <LogoWall />
      <Statement />
      <HowItWorks />
      <Gallery />
      <Audiences />
      <Faq />
      {/* With brands, the account line sits under the brand list instead. */}
      {!hasBrands && <SignIn account={account} />}
    </div>
  );
}

function Nav({ showSignIn, showBrands }: { showSignIn: boolean; showBrands: boolean }) {
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
      <span className="flex items-baseline gap-2">
        <a href="https://www.ploy.ai" aria-label="Ploy" className="self-center">
          <PloyLogo />
        </a>
        <span className="text-sm text-muted-foreground">Ads Manager</span>
      </span>
      <nav className="flex items-center gap-1 text-sm sm:gap-5">
        <a href="#how" className="hidden px-2 py-1 hover:underline sm:inline">
          How it works
        </a>
        <a href="#faq" className="hidden px-2 py-1 hover:underline sm:inline">
          FAQ
        </a>
        {showBrands && (
          <a href="#brands" className="px-2 py-1 hover:underline">
            Your brands
          </a>
        )}
        {showSignIn && (
          <a href="#sign-in" className="rounded-full border bg-card px-4 py-2 font-medium hover:bg-muted">
            Sign in
          </a>
        )}
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 pt-6 pb-20 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-12 lg:pb-28">
      <div className="flex flex-col items-start gap-6">
        {/* ploy.ai's "Built in Ploy" pill. */}
        <span className="inline-flex h-8 items-center rounded-full bg-[#212121] px-3 text-sm leading-[1.4286] font-semibold tracking-[-0.01em] whitespace-nowrap text-[#C3DBFF]">
          New in Ploy
        </span>
        <h1 className="font-display text-[56px] sm:text-8xl lg:text-[112px]">
          The AI ad maker built for stores.
        </h1>
        <p className="text-lg text-muted-foreground">
          Ploy reads your brand and makes ads for your products, in your colours, in your voice.
        </p>
        <div className="w-full max-w-xl">
          <StartBrandForm size="lg" />
        </div>
      </div>
      <HeroAds />
    </section>
  );
}

function HeroAds() {
  const cards = [
    { ad: ADS[1], className: "-rotate-8 translate-x-6 translate-y-8 [animation-delay:-2s]" },
    { ad: ADS[0], className: "z-10 rotate-0 -translate-y-2" },
    { ad: ADS[2], className: "rotate-8 -translate-x-6 translate-y-10 [animation-delay:-4s]" },
  ];
  return (
    <div className="flex items-start justify-center" aria-label="Ads made with Ploy">
      {cards.map(({ ad, className }, i) => (
        <div key={ad.src} className={`landing-float w-1/3 max-w-[260px] ${className}`}>
          <Image
            src={ad.src}
            alt={`Ad for ${ad.store}`}
            width={540}
            height={960}
            priority={i === 1}
            className="aspect-9/16 w-full rounded-2xl object-cover shadow-[0_24px_48px_-12px_rgb(0_0_0/0.35)]"
          />
        </div>
      ))}
    </div>
  );
}

// The visitor's brands, newest activity first, right under the hero so a
// returning visitor lands on the same page as a new one and finds their work
// one scroll (or the nav's "Your brands") away.
function YourBrands({ brands, account }: { brands: BrandCardData[]; account: Account | null }) {
  return (
    <section id="brands" className="mx-auto w-full max-w-7xl scroll-mt-6 px-4 pb-8 sm:px-6">
      <div className="space-y-6 rounded-3xl bg-card p-6 shadow-card sm:p-10">
        <h2 className="font-display text-4xl sm:text-5xl">Your brands</h2>
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {brands.map((brand) => (
            <li key={brand.id}>
              <BrandCard brand={brand} />
            </li>
          ))}
        </ul>
        {account && (
          <div id="sign-in" className="scroll-mt-24">
            <SaveYourWork account={account} />
          </div>
        )}
      </div>
    </section>
  );
}

// ploy.ai's own logo wall: the teams that build with Ploy, marks served from
// Ploy's CDN (like the balloon). `scale` evens out marks drawn at odd sizes.
const CDN = "https://cdn.ploy.ai/d21bf4ad-2458-43ee-9561-54c28ab0e85f/user";
const CUSTOMERS = [
  { name: "Avoca", mark: "7db83973-avoca-mark.webp" },
  { name: "Nursa", mark: "bc046a5b-nursa-mark.webp" },
  { name: "Banyan Software", mark: "d1541367-banyan-mark.webp", scale: 0.9 },
  { name: "Attention", mark: "b4901e13-attention-mark.webp", scale: 1.15 },
  { name: "Clay", mark: "32265885-clay-mark.webp" },
  { name: "Together AI", mark: "6692b617-together-ai-mark.webp" },
  { name: "Adaptive", mark: "c18f1c7a-adaptive-mark.webp" },
  { name: "Hex", mark: "8bec4c6b-hex-logo.png" },
  { name: "Leadbay", mark: "356e6d33-leadbay-logo.png" },
  { name: "Volca", mark: "18073b06-volca-logo.png", scale: 1.05 },
  { name: "Once", mark: "c2e3acb2-once-logo.png" },
  { name: "Indie Health", mark: "032d0ef5-indie-health-logo.png" },
  { name: "TNT Growth", mark: "379451b5-tnt-growth-icon.svg" },
  { name: "Tonik", mark: "273409d5-tonik-logo-256.png" },
];

function LogoWall() {
  // Twice over, so the strip loops without a gap.
  const strip = [...CUSTOMERS, ...CUSTOMERS];
  return (
    <section className="flex justify-center overflow-hidden px-4 pt-16 pb-36 max-lg:pt-12 max-lg:pb-28 max-[540px]:pt-10 max-[540px]:pb-24 sm:px-5 lg:px-6">
      <div className="flex w-full max-w-7xl flex-col items-center gap-10 max-lg:gap-8">
        <p className="text-center text-sm font-semibold text-[#212121]/68">
          Trusted by high-horsepower founding teams at
        </p>
        <div className="relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent_0,black_8%,black_92%,transparent_100%)]">
          <ul className="landing-logo-marquee flex w-max items-center">
            {strip.map((c, i) => (
              <li
                key={i}
                aria-hidden={i >= CUSTOMERS.length}
                className="group relative flex shrink-0 items-center gap-2.5 pr-12 select-none max-lg:pr-10 max-[540px]:pr-8"
              >
                <span
                  aria-hidden
                  className="relative size-7 shrink-0 opacity-70 transition-opacity duration-500 ease-out group-hover:opacity-100 max-lg:size-6"
                  style={c.scale ? { transform: `scale(${c.scale})` } : undefined}
                >
                  {/* Grey at rest, colour on hover. Plain <img>: remote marks, no resizing needed. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`${CDN}/${c.mark}`}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 size-full object-contain grayscale transition-opacity duration-500 ease-out group-hover:opacity-0"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`${CDN}/${c.mark}`}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 size-full object-contain opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
                  />
                </span>
                <span className="text-[20px] leading-none font-semibold tracking-[-0.015em] whitespace-nowrap text-[#212121]/55 transition-colors duration-500 ease-out group-hover:text-[#212121] max-lg:text-[18px] max-[540px]:text-[16px]">
                  {c.name}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Statement() {
  return (
    <section className="relative flex justify-center px-4 pt-36 pb-28 sm:px-6 lg:pt-40 lg:pb-32">
      <Balloon className="pointer-events-none absolute top-0 left-1/2 z-[1] size-40 -translate-x-1/4 scale-[1.45] -rotate-6 sm:size-52 lg:size-72" />
      <ScrollFill
        text="The first ad is the starting line, not the finish."
        className="font-display relative z-[2] max-w-5xl text-center text-[56px] text-balance sm:text-[80px] lg:text-[136px]"
      />
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="mx-auto w-full max-w-7xl scroll-mt-6 px-4 py-20 sm:px-6">
      <div className="max-w-2xl space-y-4">
        <p className="eyebrow">How Ploy works</p>
        <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">You bring the store. We&apos;ll make the ads.</h2>
        <p className="text-lg text-muted-foreground">
          You know your brand better than anyone. Ploy reads it, checks it with you, and turns each product into ads
          you&apos;d actually run. Then it keeps learning from every yes and no.
        </p>
      </div>
      <ol className="mt-14 grid gap-4">
        {STEPS.map((step, i) => (
          <li
            key={step.label}
            className="grid gap-6 rounded-3xl bg-card p-6 shadow-card sm:p-10 lg:grid-cols-[200px_1fr_1fr] lg:gap-10"
          >
            <div className="flex items-baseline gap-3 lg:flex-col lg:gap-2">
              <span className="font-display text-5xl text-muted-foreground/40">0{i + 1}</span>
              <span className="font-display text-3xl">{step.label}</span>
            </div>
            <div className="space-y-3">
              <h3 className="text-2xl font-semibold tracking-tight">{step.title}</h3>
              <p className="text-muted-foreground">{step.body}</p>
            </div>
            <ul className="space-y-3 lg:pt-1">
              {step.points.map((p) => (
                <li key={p} className="flex gap-3 text-sm">
                  <CheckIcon className="mt-0.5 size-4 shrink-0" />
                  {p}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Gallery() {
  // Twice over, so the strip loops without a gap.
  const strip = [...ADS, ...ADS];
  return (
    <section className="py-20">
      <div className="mx-auto grid w-full max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:items-end">
        <h2 className="font-display text-6xl sm:text-8xl">
          Ads,
          <br />
          shipped
          <br />
          with Ploy.
        </h2>
        <p className="max-w-md text-lg text-muted-foreground lg:justify-self-end">
          Every ad below was made and approved in Ploy, from nothing but the store&apos;s URL.
        </p>
      </div>
      <div className="group mt-14 overflow-hidden">
        <ul className="landing-marquee flex w-max gap-4 group-hover:[animation-play-state:paused]">
          {strip.map((ad, i) => (
            <li key={i} aria-hidden={i >= ADS.length} className="w-44 shrink-0 sm:w-56">
              <Image
                src={ad.src}
                alt={i < ADS.length ? `Ad for ${ad.store}` : ""}
                width={540}
                height={960}
                // The strip moves, so lazy loading would show blank cards.
                loading="eager"
                className="aspect-9/16 w-full rounded-2xl object-cover shadow-card"
              />
              <p className="mt-2 text-sm text-muted-foreground">{ad.store}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Audiences() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6">
      <p className="eyebrow">Who it&apos;s for</p>
      <h2 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
        For stores shipping products faster than creative can keep up.
      </h2>
      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {AUDIENCES.map((a) => (
          <div key={a.label} className="flex flex-col gap-4 rounded-3xl bg-card p-6 shadow-card sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-2xl">{a.label}</span>
              {a.soon && (
                <span className="shrink-0 rounded-full bg-status-info px-2.5 py-0.5 text-xs font-medium text-status-info-foreground">
                  Coming soon
                </span>
              )}
            </div>
            <p className="text-lg font-medium">{a.line}</p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {a.points.map((p) => (
                <li key={p} className="flex gap-2">
                  <CheckIcon className="mt-0.5 size-4 shrink-0 text-foreground" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className="mx-auto grid w-full max-w-7xl scroll-mt-6 gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
      <div className="space-y-4">
        <p className="eyebrow">Frequently asked</p>
        <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">AI ad maker questions, answered.</h2>
      </div>
      <div className="divide-y border-y">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
              {q}
              <PlusIcon className="size-5 shrink-0 transition-transform group-open:rotate-45" />
            </summary>
            <p className="mt-3 text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

// Shown only while the browser's workspace is anonymous; the nav's "Sign in"
// jumps here.
function SignIn({ account }: { account: Account | null }) {
  if (!account) return null;
  return (
    <section id="sign-in" className="flex scroll-mt-24 justify-center px-4 pt-10 pb-24 sm:px-6">
      <SaveYourWork account={account} />
    </section>
  );
}

// The Ploy wordmark, as drawn on ploy.ai.
function PloyLogo() {
  return (
    <svg width="65" height="24" viewBox="0 0 65 24" fill="currentColor" aria-hidden="true" className="h-6 w-auto">
      <path d="M12.8046 4.90723C24.2214 4.73166 24.2187 19.2689 12.8046 19.0928C6.05132 18.9304 5.26692 15.2347 5.26175 15.21H5.02791L5.48491 24H0V5.33301H5.48491C5.48002 5.3759 5.01708 8.79697 5.02015 8.79004H5.26175C5.26015 8.78125 6.04293 5.0646 12.8046 4.90723Z" />
      <path d="M54.9888 12.8008L58.9019 5.33301H65L55.1751 24H49.1041L52.0596 18.374L44.8709 5.33301H51.0486L54.9888 12.8008Z" />
      <path d="M37.6376 4.90723C42.7763 4.90724 46.1836 7.73329 46.1836 12C46.1836 16.2667 42.7763 19.0928 37.6376 19.0928C32.4988 19.0928 29.0905 16.2666 29.0905 12C29.0905 7.73347 32.4988 4.90723 37.6376 4.90723Z" />
      <path d="M27.9097 18.667H22.5315V0H27.9097V18.667Z" />
    </svg>
  );
}
