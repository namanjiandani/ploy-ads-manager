// Prices are formatted in code from Shopify data, never by a model (spec §3.1,
// §4.3). Pure functions, safe in the browser.

export function formatMoney(amount: number | string | null, currency: string | null): string | null {
  if (amount === null || amount === "") return null;
  const n = Number(amount);
  if (!Number.isFinite(n)) return null;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD" }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency ?? ""}`.trim(); // unknown currency code
  }
}

/** "$27.99 (was $39.99)" on sale, otherwise "$42.99" (spec §4.3). */
export function priceText(
  price: number | string | null,
  compareAt: number | string | null,
  currency: string | null,
): string | null {
  const now = formatMoney(price, currency);
  if (!now) return null;
  const was = formatMoney(compareAt, currency);
  return was ? `${now} (was ${was})` : now;
}
