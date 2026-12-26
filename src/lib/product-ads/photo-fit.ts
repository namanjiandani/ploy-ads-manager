// Turning one of the store's own photos into an ad's picture (spec §1.5d):
// a vision model reads the photo, ./photo-rules decides whether and how it
// fits, and sharp crops it or carries its backdrop on. The photo's own
// pixels are only resized, never redrawn.
import "server-only";
import { Output } from "ai";
import sharp from "sharp";
import { z } from "zod";
import type { AiTrace } from "@/lib/ai/calls";
import { generateTextWithFallback } from "@/lib/ai/text";
import { AD_SIZE, type TextTone } from "@/lib/ads/text-layer";
import { measureTone } from "@/lib/jobs/picture-check";
import { MIN_CONTRAST } from "@/lib/jobs/picture-rules";
import type { PhotoFit, PhotoRead, PhotoSize, PlainEdges } from "./photo-rules";

const { width: W, height: H } = AD_SIZE;

const pct = z.number().describe("Percent, 0 to 100");
const box = z.object({ left: pct, top: pct, right: pct, bottom: pct });
const Schema = z.object({
  kind: z
    .enum(["styled", "cutout", "graphic"])
    .describe("styled: photographed on a set, a surface, a coloured or lit backdrop, or with people or hands. cutout: only the product on blank white or transparent, as on a catalog page. graphic: anything with added text, icons, a chart, a collage of several pictures, a screenshot or a drawing"),
  showsProduct: z.boolean().describe("The named product (or, for food, what is made with it) is clearly the main thing in the photo"),
  product: box.describe("The smallest box round all of the product, measured from the photo's left and top edges. For clothing, the garment"),
  shows: z.string().describe("What the photo shows, in one plain sentence of at most 30 words: the product, who or what is with it, the setting and the light"),
  face: box.nullable().describe("The smallest box round the head, hair and hat included, of the main person. Null when no face shows"),
});

const prompt = (title: string) => `This is a photo from an online store's page for "${title}". We may use it as an advert, with a headline over its upper part and a button near its foot. Answer the questions in the schema. Lettering printed on the product or its packaging doesn't make a photo a graphic.`;

/** Reads one photo. Throws when the model can't be reached. */
export async function readPhoto(photo: Buffer, title: string, trace?: Omit<AiTrace, "skill">): Promise<{ read: PhotoRead; costUsd: number | null }> {
  const jpg = await sharp(photo).rotate().resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 85 }).toBuffer();
  const r = await generateTextWithFallback<z.infer<typeof Schema>>(
    "ocr",
    {
      messages: [{ role: "user", content: [{ type: "file", data: jpg, mediaType: "image/jpeg" }, { type: "text", text: prompt(title) }] }],
      temperature: 0,
      output: Output.object({ schema: Schema, name: "photo_read" }),
    },
    { timeoutMs: 30_000, fallbackTimeoutMs: 20_000, trace: trace && { ...trace, skill: "photo_read" } },
  );
  const share = (b: z.infer<typeof box>) => ({ left: b.left / 100, top: b.top / 100, right: b.right / 100, bottom: b.bottom / 100 });
  const o = r.output;
  return { read: { shows: o.shows, kind: o.kind, showsProduct: o.showsProduct, product: share(o.product), face: o.face && share(o.face) }, costUsd: r.costUsd };
}

/** An edge is plain when its colour only drifts: no step between neighbours, across or down. */
export async function plainEdges(photo: Buffer): Promise<PlainEdges> {
  const { width, height } = await sharp(photo).metadata();
  const strip = Math.max(8, Math.round(height * 0.04));
  const plain = async (top: number) => {
    const [cols, rows] = [32, 4];
    const cut = await sharp(photo).extract({ left: 0, top, width, height: strip }).toBuffer();
    const { data } = await sharp(cut).flatten({ background: "#fff" }).toColourspace("srgb").resize(cols, rows, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
    const at = (x: number, y: number, k: number) => data[(y * cols + x) * 3 + k];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++)
        for (let k = 0; k < 3; k++) {
          if (x && Math.abs(at(x, y, k) - at(x - 1, y, k)) > 10) return false;
          if (y && Math.abs(at(x, y, k) - at(x, y - 1, k)) > 10) return false;
        }
    // Fine texture (grass, knitwear) averages out above, but not here.
    const { channels } = await sharp(cut).greyscale().stats();
    const { channels: soft } = await sharp(await sharp(cut).greyscale().blur(8).toBuffer()).stats();
    return channels[0].stdev - soft[0].stdev < 4;
  };
  const [top, bottom] = await Promise.all([plain(0), plain(height - strip)]);
  return { top, bottom };
}

export type FittedPhoto = { png: Buffer; how: PhotoFit["how"]; tone: TextTone; contrast: number };

/** The photo as an ad's picture, or null when the headline couldn't be read on it. */
export async function drawFit(photo: Buffer, fit: PhotoFit): Promise<FittedPhoto | null> {
  const png = fit.how === "crop" ? await cropped(photo, fit) : await extended(photo, fit);
  const { tone, contrast } = await measureTone(png);
  return contrast >= MIN_CONTRAST ? { png, how: fit.how, tone, contrast } : null;
}

async function cropped(photo: Buffer, fit: Extract<PhotoFit, { how: "crop" }>): Promise<Buffer> {
  const { height } = await sharp(photo).metadata();
  return sharp(photo).extract({ left: fit.left, top: 0, width: fit.width, height }).resize(W, H, { fit: "fill" }).png().toBuffer();
}

/** The photo at full width, its top and bottom edge colours carried on to fill the ad. */
async function extended(photo: Buffer, { y, height }: Extract<PhotoFit, { how: "extend" }>): Promise<Buffer> {
  const img = await sharp(photo).resize(W, height, { fit: "fill" }).png().toBuffer();
  const edge = async (top: number, tall: number) => {
    // A few wide averages, so grain doesn't turn into stripes. Not a blur: that shifts the colour, and the join shows.
    const line = await sharp(await sharp(img).extract({ left: 0, top, width: W, height: 6 }).toBuffer()).resize(16, 1, { fit: "fill" }).png().toBuffer();
    return sharp(line).resize(W, tall, { fit: "fill", kernel: "cubic" }).png().toBuffer();
  };
  const below = H - y - height;
  const layers = [{ input: img, left: 0, top: y }];
  if (below > 0) layers.push({ input: await edge(height - 6, below), left: 0, top: y + height });
  if (y > 0) {
    // The first pixels of the photo fade into the carried-on backdrop, so no line shows.
    const fade = 24;
    const mask = Buffer.from(
      `<svg width="${W}" height="${y + fade}"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="${y / (y + fade)}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
    );
    layers.push({ input: await sharp(await edge(0, y + fade)).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer(), left: 0, top: 0 });
  }
  return sharp({ create: { width: W, height: H, channels: 3, background: "#fff" } }).composite(layers).removeAlpha().png().toBuffer();
}

/** Decodes a photo upright, with its real size: what the fit is measured on. */
export async function openPhoto(bytes: Buffer): Promise<{ photo: Buffer; size: PhotoSize }> {
  const photo = await sharp(bytes).rotate().flatten({ background: "#fff" }).toColourspace("srgb").png().toBuffer();
  const { width, height } = await sharp(photo).metadata();
  return { photo, size: { width, height } };
}
