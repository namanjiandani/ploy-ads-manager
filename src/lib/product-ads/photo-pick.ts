// The store's own photo for "Your photo" (spec §1.5d): looks through a
// product's photos and picks the one that makes the best ad as it is. Each
// photo's answer is cached by its address, so the page, the writer and the
// job agree, and a photo is only paid for once.
import "server-only";
import { cacheLife } from "next/cache";
import sharp from "sharp";
import type { AiTrace } from "@/lib/ai/calls";
import { fetchReference } from "@/lib/jobs/image";
import type { TextTone } from "@/lib/ads/text-layer";
import { drawFit, openPhoto, plainEdges, readPhoto } from "./photo-fit";
import { fitPhoto, worthReading, type PhotoFit } from "./photo-rules";

/** Photos looked at per product. */
const MAX_PHOTOS = 8;

export type OwnPhoto = {
  url: string;
  fit: PhotoFit;
  tone: TextTone;
  contrast: number;
  /** One sentence: what the photo shows. */
  shows: string;
  /** The fitted picture, small, as a data URL. */
  thumb: string;
};

/** One photo as an ad's picture, or null when it can't be one. Throws when it couldn't be looked at, so a failure isn't kept. */
export async function ownPhoto(url: string, title: string, brandId: string): Promise<OwnPhoto | null> {
  "use cache: remote";
  cacheLife("max");
  return look(url, title, { brandId });
}

async function look(url: string, title: string, trace: Omit<AiTrace, "skill">): Promise<OwnPhoto | null> {
  const bytes = await fetchReference(url);
  if (!bytes) return null;
  const { photo, size } = await openPhoto(bytes);
  if (!worthReading(size)) return null;
  const [{ read }, plain] = await Promise.all([readPhoto(photo, title, trace), plainEdges(photo)]);
  const fit = fitPhoto(size, read, plain);
  const drawn = fit && (await drawFit(photo, fit));
  if (!drawn) return null;
  const small = await sharp(drawn.png).resize({ width: 270 }).webp({ quality: 78 }).toBuffer();
  return { url, fit, tone: drawn.tone, contrast: drawn.contrast, shows: read.shows, thumb: `data:image/webp;base64,${small.toString("base64")}` };
}

type Image = { url?: string; width?: number; height?: number; kind?: string };

/** The product's best photo for an ad, or null. Throws only when no photo could be looked at. */
export async function pickOwnPhoto(p: { title: string; images: unknown }, brandId: string): Promise<OwnPhoto | null> {
  const list = (Array.isArray(p.images) ? (p.images as Image[]) : []).filter(
    (i): i is Image & { url: string } => typeof i?.url === "string" && (!i.width || !i.height || worthReading({ width: i.width, height: i.height })),
  );
  // Photos tied to a variant are nearly always cut-outs, and a store can have a dozen, so they come last.
  const ordered = [...list.filter((i) => i.kind !== "packshot"), ...list.filter((i) => i.kind === "packshot")];
  const looked = await Promise.allSettled(ordered.slice(0, MAX_PHOTOS).map((i) => ownPhoto(i.url, p.title, brandId)));
  const failed = looked.filter((r) => r.status === "rejected");
  if (failed.length) console.warn(`[own-photo] ${p.title}: ${failed.length} of ${looked.length} not looked at`, failed[0].reason);
  if (failed.length && failed.length === looked.length) throw new Error("no photo could be looked at");
  const usable = looked.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
  // A photo of the product in use, filling the frame, before one on a plain backdrop; then the store's own order.
  return usable.find((o) => o.fit.how === "crop") ?? usable[0] ?? null;
}
