// Logo candidates (spec §1.4, §4.3 step 3): the header logo first, unless
// its file name marks it seasonal (Loopy's 2026-xmas logo, S1), then
// og:image (#223, `orderLogoCandidates` in look.ts). The user picks one on
// the setup screen, so research only finds, measures and screens them.
import "server-only";
import sharp from "sharp";
import { LIMITS } from "@/lib/limits";
import { looksBlank } from "./look";

export type LogoCandidate = { url: string; width: number | null; height: number | null; source: "og" | "header" };

/** The og:image URL from the store's homepage HTML. Null on any failure. */
export async function findOgImage(origin: string): Promise<string | null> {
  try {
    const res = await fetch(origin, {
      signal: AbortSignal.timeout(LIMITS.firecrawlTimeoutMs),
      headers: { accept: "text/html" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 300_000); // the <head> is near the top
    const content = metaContent(html, "og:image:secure_url") ?? metaContent(html, "og:image");
    return content ? absoluteHttps(content, origin) : null;
  } catch {
    return null;
  }
}

export type LogoProbe = { width: number; height: number; blank?: boolean };

/**
 * Measure each candidate. Unmeasurable ones are kept with null sizes; blank
 * ones (fully transparent or one flat colour) are dropped, so an empty
 * canvas is never saved as the Scraped logo (#223).
 */
export async function measureCandidates(
  candidates: { url: string; source: LogoCandidate["source"] }[],
  probe: (url: string) => Promise<LogoProbe | null> = probeLogo,
): Promise<LogoCandidate[]> {
  const seen = new Set<string>();
  const unique = candidates.filter((c) => {
    const key = c.url.split("?")[0];
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const measured = await Promise.all(
    unique.map(async (c) => {
      const size = await probe(c.url);
      return { c: { ...c, width: size?.width ?? null, height: size?.height ?? null }, blank: !!size?.blank };
    }),
  );
  return measured.filter((m) => !m.blank).map((m) => m.c);
}

const LOGO_MAX_BYTES = 5_000_000;

/**
 * A candidate's pixel size and whether it's blank. Downloads the image (up
 * to 5 MB, 10 s): the size from its header as `probeImageSize` reads it,
 * then sharp's per-channel stats for the blank check. SVGs and anything
 * sharp can't decode count as not blank. Null when the image can't be read.
 */
export async function probeLogo(url: string): Promise<LogoProbe | null> {
  let buf: Buffer;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (!res.ok || !res.body) return null;
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (total < LOGO_MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
    await reader.cancel().catch(() => {});
    buf = Buffer.concat(chunks);
  } catch {
    return null;
  }
  const size = imageSize(buf.subarray(0, 65_536));
  if (!size) return null;
  let blank = false;
  try {
    const img = sharp(buf);
    const [meta, stats] = await Promise.all([img.metadata(), img.stats()]);
    blank = looksBlank(stats, !!meta.hasAlpha);
  } catch {}
  return { ...size, blank };
}

function metaContent(html: string, property: string): string | null {
  // <meta property="og:image" content="..."> in either attribute order.
  const p = property.replace(/[.:]/g, "\\$&");
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${p}["']`,
    "i",
  );
  const m = html.match(re);
  return m ? decodeEntities(m[1] ?? m[2]) : null;
}

function decodeEntities(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

export function absoluteHttps(url: string, base: string): string | null {
  try {
    const u = new URL(url, base);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    u.protocol = "https:";
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * Pixel size of a PNG, GIF, WebP or JPEG from its first 64 KB. Reimplements
 * the S1 spike's reader (spikes/extraction/lib.mjs) so no image library is
 * needed (D2.8).
 */
export async function probeImageSize(url: string): Promise<{ width: number; height: number } | null> {
  try {
    const res = await fetch(url, {
      headers: { range: "bytes=0-65535" },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const reader = res.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (total < 65_536) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
    await reader.cancel().catch(() => {});
    return imageSize(Buffer.concat(chunks));
  } catch {
    return null;
  }
}

export function imageSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  if (buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.toString("ascii", 0, 3) === "GIF") {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (chunk === "VP8L") {
      const b = buf.readUInt32LE(21);
      return { width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) };
    }
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) return null;
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      // SOF0..SOF15, except DHT (C4), JPG (C8) and DAC (CC)
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      }
      i += 2 + len;
    }
  }
  return null;
}
