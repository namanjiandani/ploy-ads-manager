import { Suspense } from "react";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/admin";
import { uploadSample } from "./actions";
import { BUCKET, SAMPLE_FOLDER, SAMPLE_NAME, SAMPLE_PATH } from "./constants";

export const metadata = { title: "Storage check" };

// Scaffold check (issue #5): upload an image to Supabase Storage on the
// server, then render it in the browser from its public URL.
export default function StorageCheckPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Storage round trip</h1>
        <p className="text-sm text-muted-foreground">
          Uploads a fixed 9:16 PNG to the <code>{BUCKET}</code> bucket, then
          renders it from its public URL.
        </p>
      </div>
      <form action={uploadSample}>
        <Button type="submit">Upload sample image</Button>
      </form>
      <Suspense fallback={<p className="text-sm">Checking storage…</p>}>
        <StoredImage />
      </Suspense>
    </main>
  );
}

async function StoredImage() {
  await connection(); // read the bucket at request time, never at build
  // Listing objects needs a select policy on storage.objects, which we do not
  // grant to the publishable key. Reading the public URL does not. So list
  // with the server-only secret client; the browser only ever sees the URL.
  const supabase = createAdminClient();

  const { data: files, error } = await supabase.storage
    .from(BUCKET)
    .list(SAMPLE_FOLDER, { search: SAMPLE_NAME });

  if (error) {
    return <p className="text-sm text-destructive">Error: {error.message}</p>;
  }
  const file = files?.find((f) => f.name === SAMPLE_NAME);
  if (!file) {
    return <p className="text-sm">No image yet. Upload one above.</p>;
  }

  const { publicUrl } = supabase.storage.from(BUCKET).getPublicUrl(SAMPLE_PATH).data;
  // Cache-bust with the object's update time so a re-upload shows up.
  const src = `${publicUrl}?v=${encodeURIComponent(file.updated_at ?? "")}`;

  return (
    <figure className="space-y-2">
      {/* Plain <img>: this checks the raw public URL, not next/image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="Sample image loaded from Supabase Storage"
        className="aspect-[9/16] w-40 rounded-md border object-cover"
      />
      <figcaption className="break-all text-xs text-muted-foreground">
        {publicUrl}
        <br />
        Uploaded {file.updated_at}
      </figcaption>
    </figure>
  );
}
