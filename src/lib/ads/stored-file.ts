// Reading files back from our own storage. The URLs come from rows the
// visitor can write (RLS lets owners update their rows), so the server only
// ever fetches our own bucket with them, and never follows a redirect.
import "server-only";
import { isStoredUrl } from "./stored-url";

export async function fetchStored(url: string): Promise<ArrayBuffer> {
  if (!isStoredUrl(url, process.env.NEXT_PUBLIC_SUPABASE_URL!)) throw new Error("not a stored file");
  const res = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`stored file ${res.status}`);
  return res.arrayBuffer();
}
