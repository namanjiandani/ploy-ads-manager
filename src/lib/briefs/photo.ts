// The brief's reference photo, for the briefs model to look at (#255). The
// image model draws the ad from this photo, so the scene the briefs model
// writes must fit it (same person, same variant). Sent small: the model
// only needs to see who and what is in it, and a 1024 px JPEG is about
// 1,000-1,500 input tokens.
import "server-only";
import sharp from "sharp";

const MAX_SIDE = 1024;
const TIMEOUT_MS = 8_000;

/**
 * The photo as a JPEG of at most 1024 px a side, or null when there is no
 * URL, it is a GIF, or the fetch or decode fails. Never throws: brief
 * writing then runs text-only, as before #255.
 */
export async function loadBriefPhoto(url: string | null | undefined): Promise<Buffer | null> {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (/\.gif$/i.test(u.pathname)) return null;
    // Shopify's CDN resizes on `width`; other hosts ignore it.
    u.searchParams.set("width", String(MAX_SIDE));
    const res = await fetch(u, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if ((res.headers.get("content-type") ?? "").includes("gif")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return await sharp(buf)
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch (error) {
    console.warn(`[briefs] photo unreadable, writing text-only (${url}):`, error instanceof Error ? error.message : error);
    return null;
  }
}

/**
 * The product's photo URLs, packshots first: what a brief's photo may be
 * (brief card and ad drawer pickers, R9 D2, #267). Anything else is refused,
 * so a brief can't point the image job at an arbitrary URL.
 */
export function productPhotoUrls(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  const list = images as { url?: string; kind?: string }[];
  const urls = [...list.filter((i) => i?.kind === "packshot"), ...list.filter((i) => i?.kind !== "packshot")]
    .map((i) => i?.url)
    .filter((u): u is string => typeof u === "string");
  return [...new Set(urls)];
}
