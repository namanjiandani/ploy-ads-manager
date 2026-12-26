"use client";

import Image from "next/image";
import { findTemplate, STORE_PHOTO, templateThumb, type ProductKind, type Template } from "@/lib/product-ads/templates";
import { cn } from "@/lib/utils";
import { useBrandLive } from "../use-brand-live";

/** Looks a template up by id, the brand's own styles included (#325). */
export function useFindTemplate(): (id: string | null) => Template | undefined {
  const { data } = useBrandLive();
  return (id) => findTemplate(id, data?.styles ?? []);
}

/**
 * A template's thumbnail, filling its parent. One of the brand's own styles
 * shows its reference picture, else the newest ad made from it, else its words.
 * Store photo shows the product's own `photo`.
 */
export function TemplateThumb({ id, kind, photo, alt = "", className }: { id: string; /** What the example shows. */ kind: ProductKind; photo: string | null | undefined; alt?: string; className?: string }) {
  const { data } = useBrandLive();
  const style = data?.styles.find((s) => s.id === id);
  if (id === STORE_PHOTO) {
    if (!photo) return null;
    return (
      <span className={cn("block size-full bg-white", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- store CDN image */}
        <img src={photo} alt={alt} className="size-full object-contain" />
      </span>
    );
  }
  if (!style) {
    // eslint-disable-next-line @next/next/no-img-element -- small static file
    return <img src={templateThumb(id, kind)} alt={alt} className={cn("size-full object-cover object-[50%_85%]", className)} />; // low, where the product is
  }
  const src = style.image_url ?? data?.ads.findLast((a) => a.template === id && a.image_url && !a.rejected_at)?.image_url;
  if (src) return <Image src={src} alt={alt} fill sizes="(min-width: 640px) 280px, 50vw" className={cn("object-cover", className)} />;
  return (
    <span className={cn("block size-full overflow-hidden bg-secondary p-3 text-left text-sm leading-snug text-secondary-foreground", className)}>
      <span className="line-clamp-5">{style.description}</span>
    </span>
  );
}
