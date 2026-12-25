// The finished ad (spec §4.4, R11 D4, D12): the text layer drawn by next/og
// on a transparent canvas, placed on the picture by sharp, as one 1080x1920
// PNG. Numbers come from ./text-layer, as they do for the browser's copy in
// components/workspace/ads/ad-canvas.tsx: change both together.
import "server-only";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { AD_SIZE, buttonColors, FALLBACK_WIDTHS, layoutText, shadeCss, TONES, type AdFont, type TextTone } from "./text-layer";

export type AdText = { headline: string; cta: string; price: string | null; tone: TextTone; primary: string | null };

export async function renderAd(picture: Buffer, text: AdText, font: AdFont | null): Promise<Buffer> {
  const [layer, base] = await Promise.all([
    renderTextLayer(text, font),
    sharp(picture).resize(AD_SIZE.width, AD_SIZE.height, { fit: "cover" }).toBuffer(),
  ]);
  return sharp(base).composite([{ input: layer }]).png().toBuffer();
}

export async function renderTextLayer(text: AdText, font: AdFont | null): Promise<Buffer> {
  const { width: W, height: H } = AD_SIZE;
  const file = font ? await fetch(font.url, { cache: "no-store", signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`font ${r.status}`)))) : null;
  const t = layoutText({ headline: text.headline, cta: text.cta, price: text.price, widths: font?.widths ?? FALLBACK_WIDTHS });
  const button = buttonColors(text.primary);
  const colour = TONES[text.tone].text;
  const row = { position: "absolute", left: 0, width: W, display: "flex", justifyContent: "center", whiteSpace: "nowrap" } as const;
  const response = new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", fontFamily: font ? "Ad" : undefined }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, display: "flex", backgroundImage: shadeCss(text.tone) }} />
        <div style={{ position: "absolute", left: 0, top: t.headline.top * H, width: W, display: "flex", flexDirection: "column", alignItems: "center", color: colour, fontSize: t.headline.size * W, lineHeight: t.headline.lineHeight }}>
          {t.headline.lines.map((line, i) => (
            <div key={i} style={{ display: "flex", whiteSpace: "nowrap", height: t.headline.size * t.headline.lineHeight * W }}>
              {line}
            </div>
          ))}
        </div>
        {t.price && (
          <div style={{ ...row, bottom: t.price.bottom * H }}>
            <div style={{ display: "flex", padding: `${0.008 * W}px ${0.024 * W}px`, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.92)", color: "#17171a", fontSize: t.price.size * W, lineHeight: 1.2 }}>
              {t.price.text}
            </div>
          </div>
        )}
        {t.button && (
          <div style={{ ...row, bottom: t.button.bottom * H }}>
            <div style={{ display: "flex", alignItems: "center", height: t.button.height * W, padding: `0 ${t.button.padX * W}px`, borderRadius: 999, backgroundColor: button.background, color: button.text, fontSize: t.button.size * W, lineHeight: 1.2 }}>
              {t.button.text}
            </div>
          </div>
        )}
      </div>
    ),
    { width: W, height: H, ...(file && font ? { fonts: [{ name: "Ad", data: file, weight: 400 as const, style: "normal" as const }] } : {}) },
  );
  return Buffer.from(await response.arrayBuffer());
}
