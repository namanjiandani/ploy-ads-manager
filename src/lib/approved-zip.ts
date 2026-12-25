// The approved-ads .zip (spec §1.6, R8 D7, R10 D1): each ad's approved
// version at full resolution, one folder per campaign, with ads.csv. Used by
// the brand route (the Ads tab).
import "server-only";
import { zipSync } from "fflate";

export type ZipAd = {
  id: string;
  product: { handle: string | null; title: string; url: string | null };
  angle: string | null;
  imageUrl: string;
  headline: string;
  cta: string;
  campaign: string;
  offerText: string;
  offerCode: string;
  approvedAt: string | null;
};

/** The columns the route selects for an approved ad: a layered ad's own words and finished file. */
export const ZIP_AD_SELECT =
  "id, approved_at, layered, headline, cta, final_url, brands(store_url), campaigns(title, offer), briefs(angle), products(handle, title), ad_versions!ads_approved_version_id_fkey(image_url, brief_snapshot)" as const;

type ZipRow = {
  id: string;
  approved_at: string | null;
  layered: boolean;
  headline: string | null;
  cta: string | null;
  final_url: string | null;
  brands: { store_url: string } | null;
  campaigns: { title: string; offer: unknown } | null;
  briefs: { angle: string | null } | null;
  products: { handle: string | null; title: string } | null;
  ad_versions: { image_url: string; brief_snapshot: unknown } | null;
};

/** A selected row as a ZipAd; null when it has no approved image. */
export function zipAdFrom(row: ZipRow): ZipAd | null {
  const v = row.ad_versions;
  // A layered ad is only whole as its finished file: never hand over the bare picture.
  if (!v || (row.layered && !row.final_url)) return null;
  // The approved version's own text: the brief may say something else later.
  const snap = (v.brief_snapshot ?? {}) as { headline?: string; cta?: string; angle?: string };
  const offer = (row.campaigns?.offer ?? {}) as { text?: string; code?: string };
  const store = row.brands?.store_url?.replace(/\/+$/, "") ?? null;
  const handle = row.products?.handle ?? null;
  return {
    id: row.id,
    product: { handle, title: row.products?.title ?? "", url: store && handle ? `${store}/products/${handle}` : null },
    angle: snap.angle ?? row.briefs?.angle ?? null,
    imageUrl: row.final_url ?? v.image_url,
    headline: (row.layered ? row.headline : snap.headline) ?? "",
    cta: (row.layered ? row.cta : snap.cta) ?? "",
    campaign: row.campaigns?.title ?? "",
    offerText: offer.text ?? "",
    offerCode: offer.code ?? "",
    approvedAt: row.approved_at,
  };
}

/**
 * The handoff package (R8 D7, spec §1.6): `<campaign>/<product-handle>-<angle>-<n>.png`,
 * plus `ads.csv` at the top with one row per image, for whoever uploads them
 * to Meta.
 */
export async function approvedZipResponse(ads: ZipAd[], filename: string): Promise<Response> {
  if (!ads.length) return new Response("Nothing approved yet.", { status: 404 });
  const images = await Promise.all(
    ads.map(async (a) => {
      const res = await fetch(a.imageUrl, { cache: "no-store" });
      if (!res.ok) throw new Error(`image ${a.id}: ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    }),
  ).catch((error) => {
    console.error("[approved.zip] fetching images failed", error);
    return null;
  });
  if (!images) return new Response("We couldn't fetch the images. Try again.", { status: 502 });

  const files: Record<string, Uint8Array> = {};
  const rows: string[][] = [
    ["file", "campaign", "product", "product_url", "angle", "headline", "button", "offer", "offer_code", "approved_at"],
  ];
  ads.forEach((a, i) => {
    const dir = `${slug(a.campaign) || "campaign"}/`;
    const base = [slug(a.product.handle ?? a.product.title), slug(a.angle ?? "")].filter(Boolean).join("-") || "ad";
    let n = 1;
    while (files[`${dir}${base}-${n}.png`]) n++;
    const name = `${dir}${base}-${n}.png`;
    files[name] = images[i];
    rows.push([
      name,
      a.campaign,
      a.product.title,
      a.product.url ?? "",
      a.angle ?? "",
      a.headline,
      a.cta,
      a.offerText,
      a.offerCode,
      a.approvedAt ?? "",
    ]);
  });
  files["ads.csv"] = new TextEncoder().encode(toCsv(rows));
  // PNGs are already compressed: store them as they are (level 0).
  const zip = zipSync(files, { level: 0 });
  return new Response(zip as Uint8Array<ArrayBuffer>, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}

export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/**
 * RFC 4180 CSV: a field with a comma, quote or line break is quoted, with
 * quotes doubled. A field starting with =, + or @ gets a leading ' so a
 * spreadsheet doesn't run it as a formula. "-" is left alone: "-20%" is a
 * normal headline. CRLF line ends and a BOM, so Excel reads it as UTF-8.
 */
export function toCsv(rows: string[][]): string {
  const cell = (raw: string) => {
    const v = /^[=+@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
