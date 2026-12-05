// Turning what the user typed into a store address. Pure functions, no network.

export type StoreAddress = {
  /** https origin, e.g. "https://www.loopycases.com" */
  origin: string;
  /** Normalized host, the brand's identity: lowercase, no "www." */
  domain: string;
};

/**
 * Parse "loopycases.com", "https://www.loopycases.com/products/x" and the
 * like into an https origin plus a normalized domain. Returns null when the
 * input isn't a public web address (spec §1.2 "Not a URL").
 *
 * The path is dropped: we read the store from its root endpoints. http is
 * upgraded to https. IP literals, localhost and single-label hosts are
 * rejected, so the server never fetches a private address the user typed.
 */
export function parseStoreUrl(input: string): StoreAddress | null {
  const raw = input.trim();
  if (!raw || /\s/.test(raw)) return null;

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.port) return null;

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!isPublicHostname(host)) return null;

  return { origin: `https://${host}`, domain: normalizeDomain(host) };
}

/** "WWW.LoopyCases.com" -> "loopycases.com". Used as `brands.domain`. */
export function normalizeDomain(host: string): string {
  return host.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
}

function isPublicHostname(host: string): boolean {
  // IPv6 literal, or IPv4 literal (all-numeric labels).
  if (host.startsWith("[") || /^[\d.]+$/.test(host)) return false;
  const labels = host.split(".");
  if (labels.length < 2 || labels.some((l) => !/^[a-z0-9-]{1,63}$/.test(l))) return false;
  const tld = labels.at(-1)!;
  if (!/^[a-z][a-z0-9-]*$/.test(tld)) return false;
  return !["localhost", "local", "internal", "test", "invalid", "example"].includes(tld);
}
