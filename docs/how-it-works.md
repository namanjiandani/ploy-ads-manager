# How it works: plain-English walkthrough of every pipeline, updated in the same PR as the code.

## Storage (scaffold)
Images live in one public Supabase Storage bucket, `ad-images`, created by the
migration in `supabase/migrations/`. Only the server writes to it, using the
secret key (`src/lib/supabase/admin.ts`). Anyone can read an object by its
public URL, so the browser just renders `<img src={publicUrl}>`.

`/storage-check` proves this end to end: pressing the button runs a Server
Action that uploads a fixed 9:16 PNG to `healthcheck/sample.png`; the page then
looks up that object on the server and shows it from its public URL, with the
upload time appended as a cache-buster so a re-upload is visible.
