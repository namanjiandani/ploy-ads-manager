import type { Metadata } from "next";
import { SafeAreaDemo } from "@/components/safe-area/safe-area-demo";
import { SAFE_BAND } from "@/lib/config";

export const metadata: Metadata = {
  title: "The safe area · Ploy Ads Manager",
  description: "Where to put headline and CTA text in a 9:16 ad so Instagram's buttons don't cover it.",
};

const W = 1080;
const H = 1920;
const px = (f: number, total: number) => Math.round(f * total);

/**
 * The safe-area explainer for marketers (spec §1.7): what the band is, why
 * it exists, where copy and CTA go, with visual examples and sources.
 * Numbers come from SAFE_BAND, the same band the OCR check uses.
 */
export default function SafeAreaPage() {
  const { top, bottom, side, rail } = SAFE_BAND;
  const zones = [
    {
      name: "Top",
      share: top,
      size: `${px(top, H)} px`,
      covers: "Progress bar, your profile picture and name, “Sponsored”, the menu and close buttons.",
    },
    {
      name: "Bottom",
      share: bottom,
      size: `${px(bottom, H)} px`,
      covers: "Your caption, the audio line, the call-to-action button (Shop now, Learn more) and the reply bar.",
    },
    {
      name: "Each side",
      share: side,
      size: `${px(side, W)} px`,
      covers: "Screen edges and rounded corners.",
    },
    {
      name: "Side buttons",
      share: 1 - rail.x,
      shareNote: `of the width, from ${Math.round(rail.y * 100)}% down`,
      size: `${px(1 - rail.x, W)} px, from y ${px(rail.y, H)}`,
      covers: "On Reels the like, comment and share buttons sit on the right, low down. The safe area steps in around them.",
    },
  ];

  return (
    <main className="mx-auto w-full max-w-3xl space-y-14 px-4 py-10 sm:px-6 sm:py-16">
      <header className="space-y-4">
        <p className="text-sm font-medium text-muted-foreground">Guide for marketers</p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">The safe area: where your words won&apos;t get covered</h1>
        <p className="text-lg text-pretty text-muted-foreground">
          A Story or Reel ad fills the whole phone screen, but the app draws its own buttons on top of it: your brand name at the
          top, the caption and a Shop now button at the bottom. The <strong className="text-foreground">safe area</strong> is the
          part of the image nothing covers. Headline, CTA, logo and the product&apos;s key detail belong inside it.
        </p>
      </header>

      <section className="space-y-5" aria-labelledby="see-it">
        <h2 id="see-it" className="text-xl font-semibold">
          See it
        </h2>
        <p className="text-muted-foreground">
          The same ad twice, with Instagram&apos;s Reels buttons drawn on top. Turn the buttons and the outline on and off to see
          what a viewer actually sees.
        </p>
        <SafeAreaDemo band={SAFE_BAND} />
        <p className="text-xs text-muted-foreground">Illustration. Instagram&apos;s real layout shifts a little between phones and app versions.</p>
      </section>

      <section className="space-y-5" aria-labelledby="numbers">
        <h2 id="numbers" className="text-xl font-semibold">
          The numbers
        </h2>
        <p className="text-muted-foreground">
          Meta asks advertisers to keep text, logos and other key elements out of these strips on Instagram and Facebook Stories
          and Reels. Sizes are for a {W}×{H} image; the percentages work at any size.
        </p>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="p-3 font-medium">Keep clear</th>
                <th className="p-3 font-medium">Share</th>
                <th className="p-3 font-medium">At {W}×{H}</th>
                <th className="p-3 font-medium">What sits there</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.name} className="border-t align-top">
                  <td className="p-3 font-medium">{z.name}</td>
                  <td className="p-3 tabular-nums">
                    {Math.round(z.share * 100)}%{"shareNote" in z && <span className="block text-xs text-muted-foreground">{z.shareNote}</span>}
                  </td>
                  <td className="p-3 tabular-nums">{z.size}</td>
                  <td className="p-3 text-muted-foreground">{z.covers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          That leaves a box from {px(top, H)} to {px(1 - bottom, H)} px down and {px(side, W)} to {px(1 - side, W)} px across:
          roughly the middle half of the screen. This is the box the app checks every ad against, and what <em>Show safe area</em>{" "}
          outlines in the ad drawer.
        </p>
      </section>

      <section className="space-y-5" aria-labelledby="placing">
        <h2 id="placing" className="text-xl font-semibold">
          Placing copy and the CTA
        </h2>
        <ul className="space-y-4">
          <Tip title="Headline in the upper part of the safe area.">
            Start it just below the top strip. People read the top of the frame first, and nothing covers it once it clears the
            profile bar.
          </Tip>
          <Tip title="In-image CTA above the bottom 35%.">
            Your own CTA (“Get in the Loop”) must clear the caption and Meta&apos;s Shop now button. Put it in the middle band, under
            the product. A CTA near the bottom edge is the most common way ads lose their words.
          </Tip>
          <Tip title="Don&apos;t repeat Meta&apos;s button.">
            Meta adds its own CTA button at the bottom. Your image&apos;s CTA should say something it can&apos;t, like the offer or a
            reason to act.
          </Tip>
          <Tip title="Keep the product&apos;s key detail inside too.">
            Meta&apos;s rule covers “key creative elements”, not only text. If the strap, label or price is what sells it, keep it
            out of the bottom strip.
          </Tip>
          <Tip title="Edge to edge is fine for the background.">
            Colour, scenery and texture can fill the whole frame. Only what must be read or recognised needs the safe area.
          </Tip>
        </ul>
      </section>

      <section className="space-y-5" aria-labelledby="other">
        <h2 id="other" className="text-xl font-semibold">
          Running the same ad elsewhere
        </h2>
        <p className="text-muted-foreground">
          This app checks against Meta&apos;s band. Other vertical placements cover similar strips, but TikTok and YouTube Shorts
          put a column of buttons down the right side, so leave more room there.
        </p>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="p-3 font-medium">Placement</th>
                <th className="p-3 font-medium">Top</th>
                <th className="p-3 font-medium">Bottom</th>
                <th className="p-3 font-medium">Sides</th>
                <th className="p-3 font-medium">Source</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              <tr className="border-t align-top">
                <td className="p-3 font-medium">Instagram &amp; Facebook Stories, Instagram Reels</td>
                <td className="p-3">14%</td>
                <td className="p-3">35%</td>
                <td className="p-3">6% each</td>
                <td className="p-3 text-muted-foreground">Meta, official</td>
              </tr>
              <tr className="border-t align-top">
                <td className="p-3 font-medium">YouTube Shorts</td>
                <td className="p-3">15%</td>
                <td className="p-3">35%</td>
                <td className="p-3">4% left, 18% right</td>
                <td className="p-3 text-muted-foreground">Google, official</td>
              </tr>
              <tr className="border-t align-top">
                <td className="p-3 font-medium">TikTok In-Feed</td>
                <td className="p-3">≈12.5%</td>
                <td className="p-3">≈34%, up to ≈53% with long captions</td>
                <td className="p-3">≈11%, right column ≈17%</td>
                <td className="p-3 text-muted-foreground">Measured from TikTok&apos;s templates (TikTok publishes templates, not numbers)</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          One band that covers Meta and YouTube: top 15%, bottom 35%, left 6%, right 18%. Whatever the placement, check the ad
          in the platform&apos;s own preview before it goes live: layouts differ by phone and app version.
        </p>
      </section>

      <section className="space-y-4" aria-labelledby="sources">
        <h2 id="sources" className="text-xl font-semibold">
          Sources
        </h2>
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Official</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <Source href="https://www.facebook.com/business/ads-guide/update/image/instagram-reels">Meta Ads Guide: Instagram Reels image ads</Source>
            <Source href="https://www.facebook.com/business/ads-guide/update/image/instagram-story">Meta Ads Guide: Instagram Stories image ads</Source>
            <Source href="https://www.facebook.com/business/ads-guide/update/image/facebook-story">Meta Ads Guide: Facebook Stories image ads</Source>
            <Source href="https://developers.facebook.com/documentation/ads-commerce/marketing-api/creative/reels-ads">Meta Marketing API: Reels ads (bottom 35%)</Source>
            <Source href="https://developers.facebook.com/blog/post/2024/11/07/unlock-the-power-of-reel-ads/">Meta for Developers: Unlock the power of Reels ads</Source>
            <Source href="https://services.google.com/fh/files/misc/universalsafezones-youtube.pdf">Google: YouTube safe zones (PDF, vertical 1080×1920 diagram)</Source>
            <Source href="https://support.google.com/google-ads/answer/13704860?hl=en">Google Ads: Demand Gen image specs (9:16 for Shorts)</Source>
            <Source href="https://ads.tiktok.com/help/article/video-ads-specifications?lang=en">TikTok Ads: video ad specs and safe-zone templates</Source>
          </ul>
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Further reading (not official)</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <Source href="https://www.manypixels.co/blog/social-media-design/tiktok-ad-specs">ManyPixels: TikTok ad specs, safe zones measured from TikTok&apos;s templates</Source>
            <Source href="https://strikesocial.com/blog/maximize-ad-visibility-and-cut-through-the-noise-with-safe-zone-guides/">Strike Social: safe-zone templates across platforms</Source>
            <Source href="https://houseofmarketers.com/guide-to-safe-zones-tiktok-facebook-instagram-stories-reels/">House of Marketers: safe zones for Stories, Reels and TikTok</Source>
          </ul>
        </div>
      </section>
    </main>
  );
}

function Tip({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="space-y-1">
      <p className="font-medium">{title}</p>
      <p className="text-muted-foreground">{children}</p>
    </li>
  );
}

function Source({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-3 hover:no-underline">
        {children}
      </a>
    </li>
  );
}
