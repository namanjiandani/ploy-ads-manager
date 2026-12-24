// Keeps pictures out of Braintrust (tracing.ts). Everything logged passes
// through here before it is sent, as JSON: whichever field an SDK puts a file
// in, its bytes are one unbroken run of base64, which no prompt or reply is.
const FILE_BYTES = /(?:data:[\w.+/-]+;base64,)?[A-Za-z0-9+/_-]{1000,}={0,2}/g;

export function omitFiles(value: unknown): unknown {
  if (typeof value === "string") return value.length < 1000 ? value : value.replace(FILE_BYTES, "[file omitted]");
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return "[file omitted]";
  if (Array.isArray(value)) return value.map(omitFiles);
  if (value && typeof value === "object") {
    // A Buffer or Uint8Array that has already been through JSON.
    if ("type" in value && value.type === "Buffer") return "[file omitted]";
    const entries = Object.entries(value);
    if (entries.length > 1000 && entries.every(([k, v]) => /^\d+$/.test(k) && typeof v === "number")) return "[file omitted]";
    return Object.fromEntries(entries.map(([k, v]) => [k, omitFiles(v)]));
  }
  return value;
}
