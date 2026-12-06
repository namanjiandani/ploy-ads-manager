// "5 minutes ago", "yesterday". Pure: safe on the server and in the browser.
const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** `now` is passed in, so a server render and the browser agree. */
export function relativeTime(iso: string, now: number): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "just now";
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), "hour");
  return rtf.format(Math.round(seconds / 86400), "day");
}
