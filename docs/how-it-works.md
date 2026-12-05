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

## Data and auth
**Who you are.** There is no login screen. The first time a browser opens the
app, `AnonymousSignIn` (in the root layout) sees there is no Supabase session
and calls `signInAnonymously()`. Supabase creates a real user with no email and
puts its session in cookies; the page then refreshes so the server renders as
that user. Every later request goes through `src/proxy.ts`, which only renews
the session cookie when it is about to expire. Clearing cookies means a new,
empty workspace.

**Where data lives.** One Postgres schema (`supabase/migrations/`, spec §3):
`brands` at the top, with its `brand_kit`, `products`, `chats` and
`campaigns`; campaigns hold `briefs`, which become `ads`; each ad keeps every
image it ever showed as an `ad_versions` row, plus its `jobs` and `feedback`.
Deleting a brand deletes everything under it. Every row carries `owner_id`,
which defaults to the signed-in user, plus `created_at` and (on rows that
change) `updated_at`, which a trigger keeps current.

**Who can see what.** Row Level Security is on for every table. A signed-in
user (anonymous users count) can read, add, change and delete only rows whose
`owner_id` is their own id. Requests with no session get nothing. The app's
server code uses the visitor's session (`src/lib/supabase/server.ts`), so the
same rules apply there. Background jobs have no session, so they use the secret
key (`admin.ts`) and only touch rows of the job's owner.

**Live updates.** `ads`, `ad_versions` and `brands` are in Supabase Realtime.
The browser can subscribe to changes on them, and Realtime applies the same
RLS, so each visitor hears only about their own rows.

**Types and config.** `src/lib/supabase/database.types.ts` is generated from
the live schema (`pnpm db:types`) and gives every query typed rows. Model ids,
image settings, the safe band and limits are in `src/lib/config.ts`; the limits
the UI also needs are in `src/lib/limits.ts`.

`/auth-check` shows this working: it prints your `auth.uid()`, lets you add
throwaway brands, and lists the brands you can see. A second browser gets a
different id and sees none of the first one's brands, even when it asks for
one by id.
