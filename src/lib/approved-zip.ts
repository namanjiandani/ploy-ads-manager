// The approved-ads .zip (spec §1.6, §1.9): each ad's approved version at full
// resolution. Shared by the per-campaign route and the brand-wide one.
import "server-only";
import { zipSync } from "fflate";

export type ZipAd = {
  id: string;
  /** A folder in the zip (the brand zip puts each campaign in its own). */
  folder?: string | null;
  handle: string | null;
  angle: string | null;
  versionNo: number;
  imageUrl: string;
};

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
  ads.forEach((a, i) => {
    const base = [a.handle, a.angle, `v${a.versionNo}`].filter(Boolean).join("-");
    const dir = a.folder ? `${a.folder}/` : "";
    let name = `${dir}${base}.png`;
    for (let n = 2; files[name]; n++) name = `${dir}${base}-${n}.png`;
    files[name] = images[i];
  });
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
