/** True only for a public URL of our `ad-images` bucket, after the URL is resolved ("..", other hosts, user info). Pure, so it has unit tests. */
export function isStoredUrl(url: string, supabaseUrl: string): boolean {
  try {
    const u = new URL(url);
    return u.origin === new URL(supabaseUrl).origin && !u.username && u.pathname.startsWith("/storage/v1/object/public/ad-images/");
  } catch {
    return false;
  }
}
