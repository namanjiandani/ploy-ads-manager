"use client";

// An ad as the browser shows it (spec §4.4, R11 D4). A layered ad is its
// text-free picture with the words set over it, so typing shows at once. The
// numbers come from lib/ads/text-layer, as they do for the finished PNG in
// lib/ads/render.tsx: change both together.
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { buttonColors, FALLBACK_WIDTHS, layoutText, shadeCss, TONES, type AdFont, type TextTone } from "@/lib/ads/text-layer";
import type { LibraryAd } from "@/lib/jobs/library-types";
import { useBrandLive } from "../use-brand-live";

const loading = new Map<string, Promise<unknown>>();

/** The font family to draw with, once the browser has the file; null until then. */
export function useAdFont(font: AdFont | null): string | null {
  const family = font ? `ad-${font.url.replace(/\W/g, "").slice(-48)}` : null;
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => {
    if (!font || !family) return;
    let cancelled = false;
    if (!loading.has(family)) {
      const face = new FontFace(family, `url(${JSON.stringify(font.url)})`);
      loading.set(family, face.load().then((f) => document.fonts.add(f)));
    }
    loading
      .get(family)!
      .then(() => !cancelled && setReady(family))
      .catch(() => loading.delete(family));
    return () => {
      cancelled = true;
    };
  }, [font, family]);
  return ready === family ? family : null;
}

export type AdWords = { headline: string; cta: string; price: string | null };

/** The words over the picture. Sizes are shares of the ad's width, so 1 share = 100cqw. */
function TextLayer({ words, tone }: { words: AdWords; tone: TextTone }) {
  const { data, primary } = useBrandLive();
  const font = data?.font ?? null;
  const family = useAdFont(font);
  const t = useMemo(() => layoutText({ ...words, widths: font?.widths ?? FALLBACK_WIDTHS }), [words, font]);
  const button = buttonColors(primary);
  const w = (share: number) => `${share * 100}cqw`;
  const row = "absolute inset-x-0 flex justify-center whitespace-nowrap";
  return (
    <div
      aria-hidden
      className="absolute inset-0 overflow-hidden [container-type:inline-size]"
      style={{ fontFamily: family ? `"${family}", var(--font-sans)` : "var(--font-sans)", fontWeight: family ? 400 : 700, backgroundImage: shadeCss(tone) }}
    >
      <div
        className="absolute inset-x-0 flex flex-col items-center whitespace-nowrap"
        style={{ top: `${t.headline.top * 100}%`, color: TONES[tone].text, fontSize: w(t.headline.size), lineHeight: t.headline.lineHeight }}
      >
        {t.headline.lines.map((line, i) => (
          <span key={i}>{line}</span>
        ))}
      </div>
      {t.price && (
        <div className={row} style={{ bottom: `${t.price.bottom * 100}%` }}>
          <span className="rounded-full bg-white/92 text-[#17171a]" style={{ padding: `${w(0.008)} ${w(0.024)}`, fontSize: w(t.price.size), lineHeight: 1.2 }}>
            {t.price.text}
          </span>
        </div>
      )}
      {t.button && (
        <div className={row} style={{ bottom: `${t.button.bottom * 100}%` }}>
          <span
            className="flex items-center rounded-full"
            style={{ height: w(t.button.height), padding: `0 ${w(t.button.padX)}`, backgroundColor: button.background, color: button.text, fontSize: w(t.button.size), lineHeight: 1.2 }}
          >
            {t.button.text}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Fills its positioned parent. `words` and `version` stand in for the ad's
 * own while it's edited or an older version is looked at.
 */
export function AdCanvas({
  ad,
  words,
  version,
  sizes,
  eager,
  onLoad,
}: {
  ad: LibraryAd;
  words?: AdWords;
  version?: { image_url: string; layered: boolean; tone: TextTone } | null;
  /** The width it's shown at, for the picture's `sizes`. */
  sizes: string;
  eager?: boolean;
  /** The picture is on screen, or won't load. */
  onLoad?: () => void;
}) {
  const own = useMemo<AdWords>(
    () => ({ headline: ad.headline ?? "", cta: ad.cta ?? "", price: ad.show_price ? ad.price : null }),
    [ad.headline, ad.cta, ad.show_price, ad.price],
  );
  const url = version?.image_url ?? ad.image_url;
  const layered = version ? version.layered : ad.layered;
  const text = words ?? own;
  if (!url) return null;
  const img = { alt: "", fill: true, sizes, loading: eager ? ("eager" as const) : ("lazy" as const), className: "object-cover" };
  return (
    <div role="img" aria-label={[text.headline, text.cta].filter(Boolean).join(". ") || "Ad"} className="absolute inset-0">
      <Image {...img} src={url} alt="" onLoad={onLoad} onError={onLoad} />
      {layered && <TextLayer words={text} tone={version?.tone ?? ad.text_tone} />}
      {/* Approved: the finished file, over its own twin so nothing blinks while it loads. */}
      {!version && ad.final_url && <Image {...img} src={ad.final_url} alt="" />}
    </div>
  );
}
