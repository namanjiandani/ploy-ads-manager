"use client";

import type { ReactNode } from "react";

/**
 * The store as a small browser window (spec §1.3), over one status line. Shown
 * the moment an address is submitted and through all of research, so the
 * screen doesn't change underneath while the server catches up.
 */
export function StoreCard({ domain, screenshot = null, photos = [], still = false, children }: { domain: string; screenshot?: string | null; photos?: string[]; still?: boolean; children?: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 p-4 text-center sm:p-8">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-card text-left shadow-[0_12px_40px_rgb(33_33_33/0.13)]">
        <div className="flex items-center gap-1.5 px-4 py-3 text-[13px] text-muted-foreground">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-2.5 rounded-full bg-muted" aria-hidden />
          ))}
          <span className="ml-2 truncate">{domain}</span>
        </div>
        <div className="relative h-60 overflow-hidden bg-muted">
          {screenshot ? (
            // eslint-disable-next-line @next/next/no-img-element -- Firecrawl's screenshot of the store
            <img src={screenshot} alt={`The ${domain} homepage`} className="size-full animate-in object-cover object-top duration-500 fade-in-0" />
          ) : (
            !still && <div className="sweep absolute inset-0" />
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 p-3">
          {[0, 1, 2].map((i) =>
            photos[i] ? (
              // eslint-disable-next-line @next/next/no-img-element -- Shopify CDN thumbnail
              <img key={i} src={photos[i]} alt="" className="aspect-square w-full animate-in rounded-xl object-contain duration-300 fade-in-0" />
            ) : (
              <div key={i} className={`aspect-square rounded-xl bg-muted ${still ? "" : "sweep"}`} />
            ),
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

export function StatusLine({ line, hint }: { line: string; hint: string }) {
  return (
    <>
      <p className="font-semibold">{line}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </>
  );
}

// The address just submitted in this tab. The brand page's loading state reads
// it, so the same card stays up while that page loads.
let opening: string | null = null;
export const setOpening = (domain: string | null) => {
  opening = domain;
};

/** The brand page while it loads: the store card after a submit, else a quiet page. */
export function BrandLoading() {
  return (
    <div className="h-dvh bg-background" aria-busy>
      {opening ? <OpeningStore domain={opening} /> : null}
    </div>
  );
}

export function OpeningStore({ domain }: { domain: string }) {
  return (
    <StoreCard domain={domain}>
      <div role="status" className="space-y-1">
        <StatusLine line="Opening your store" hint="Usually about a minute" />
      </div>
    </StoreCard>
  );
}
