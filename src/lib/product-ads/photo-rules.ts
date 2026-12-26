// Which of a store's own photos can be an ad as they are (spec §1.5d,
// docs/research/real-photos.md): the photo has to fill the 9:16 frame, with
// the headline and button clear of the product. A vision model says what is
// in the photo and where; everything else is decided here, in code. Pure, so
// it has unit tests.
import { AD_SIZE, HEADLINE_ZONE } from "../ads/text-layer.ts";

/** What the vision model read off one photo. Boxes are shares of the photo, 0 to 1. */
export type PhotoRead = {
  /** `styled`: a real shoot (a set, a surface, people). `cutout`: the product alone on blank white. `graphic`: text, charts, collages, screenshots. */
  kind: "styled" | "cutout" | "graphic";
  /** One sentence, for the writer: the headline has to suit the photo. */
  shows: string;
  showsProduct: boolean;
  product: Box;
  /** A person's face is in the photo: then the button may sit on their body. */
  face: Box | null;
};
export type Box = { left: number; top: number; right: number; bottom: number };

export type PhotoSize = { width: number; height: number };
/** Whether the photo's own top and bottom edges are plain enough to be carried on in code. */
export type PlainEdges = { top: boolean; bottom: boolean };

/** Where the photo goes. `crop`: this part fills the ad. `extend`: at full width, its top edge `y` px down the ad. */
export type PhotoFit = { how: "crop"; left: number; width: number } | { how: "extend"; y: number; height: number };

const RATIO = AD_SIZE.width / AD_SIZE.height;
/** Half of what the ad is drawn at: smaller than this looks soft. */
export const MIN_CROP_PX = 540;
export const MIN_EXTEND_PX = 700;
/** A three-line headline's end, and the button's top edge, as shares of the ad's height. */
const CLEAR_TOP = HEADLINE_ZONE.bottomTypical;
const CLEAR_BOTTOM = 0.86;
/** A vision model's box is a few points off. */
const SLACK = 0.02;
/** The product may lose this much of its width to a crop. */
const MAX_CUT = 0.08;

/** Shopify says how big a photo is, so the ones that can't work are never looked at. */
export function worthReading(s: PhotoSize): boolean {
  return s.width >= MIN_EXTEND_PX && s.height >= MIN_EXTEND_PX;
}

export function fitPhoto(size: PhotoSize, read: PhotoRead, plain: PlainEdges): PhotoFit | null {
  if (read.kind === "graphic" || read.kind === "cutout" || !read.showsProduct) return null;
  return crop(size, read) ?? extend(size, read, plain);
}

const highest = (r: PhotoRead) => Math.min(r.product.top, r.face?.top ?? 1);

function crop(size: PhotoSize, r: PhotoRead): PhotoFit | null {
  const width = Math.round(size.height * RATIO);
  if (width < MIN_CROP_PX || width > size.width) return null;
  if (highest(r) < CLEAR_TOP - SLACK) return null;
  if (r.product.bottom > CLEAR_BOTTOM + SLACK && !r.face) return null;
  const share = width / size.width;
  const { left: l, right } = r.product;
  const left = Math.min(1 - share, Math.max(0, (l + right) / 2 - share / 2));
  const cut = Math.max(0, left - l) + Math.max(0, right - left - share);
  if (cut > MAX_CUT * (right - l)) return null;
  // Half a face at the edge looks like a mistake.
  if (r.face && (r.face.left < left || r.face.right > left + share)) return null;
  return { how: "crop", left: Math.round(left * size.width), width };
}

function extend(size: PhotoSize, r: PhotoRead, plain: PlainEdges): PhotoFit | null {
  if (size.width < MIN_EXTEND_PX || !plain.top) return null;
  const height = Math.round((size.height * AD_SIZE.width) / size.width);
  const room = AD_SIZE.height - height;
  if (room <= 0) return null;
  const top = highest(r) * height;
  const bottom = r.product.bottom * height;
  const minY = Math.max(0, (CLEAR_TOP - SLACK) * AD_SIZE.height - top);
  // Someone cut off by the photo's foot has to stand on the ad's foot.
  const maxY = r.face ? room : Math.min(room, (CLEAR_BOTTOM + SLACK) * AD_SIZE.height - bottom);
  if (minY > maxY) return null;
  if (!plain.bottom || r.face) return room <= maxY ? { how: "extend", y: room, height } : null;
  // Centred between the headline and the button.
  const centre = ((CLEAR_TOP + CLEAR_BOTTOM) / 2) * AD_SIZE.height;
  return { how: "extend", y: Math.round(Math.min(maxY, Math.max(minY, centre - (top + bottom) / 2))), height };
}
