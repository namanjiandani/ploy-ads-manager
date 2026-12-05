import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { addTestBrand, deleteTestBrands } from "./actions";

export const metadata = { title: "Auth check" };

// Scaffold check (issue #28): shows this visitor's anonymous user id and the
// brands RLS lets them see. Open it in two browsers (or a private window): each
// gets its own id and sees only its own test brands. Paste a brand id from the
// other browser into the probe box to confirm it reads as "not visible".
export default function AuthCheckPage({ searchParams }: PageProps<"/auth-check">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Auth and RLS check</h1>
        <p className="text-sm text-muted-foreground">
          Every visitor is signed in anonymously and sees only their own rows.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm">Loading session…</p>}>
        <Workspace searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Workspace({ searchParams }: Pick<PageProps<"/auth-check">, "searchParams">) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    // First visit: AnonymousSignIn (in the root layout) is signing in and will
    // refresh this page.
    return <p className="text-sm">Signing you in…</p>;
  }

  const { data: brands, error } = await supabase
    .from("brands")
    .select("id, domain, owner_id, created_at")
    .order("created_at");

  const probe = (await searchParams).probe;
  const probeId = typeof probe === "string" ? probe.trim() : "";
  const probeResult = probeId
    ? await supabase.from("brands").select("id, domain").eq("id", probeId).maybeSingle()
    : null;

  return (
    <div className="space-y-6">
      <dl className="space-y-1 text-sm">
        <dt className="text-muted-foreground">Your auth.uid()</dt>
        <dd className="font-mono" data-testid="uid">{userId}</dd>
        <dt className="text-muted-foreground">Anonymous</dt>
        <dd>{claims.claims.is_anonymous ? "yes" : "no"}</dd>
      </dl>

      <div className="flex gap-2">
        <form action={addTestBrand}>
          <Button type="submit">Add test brand</Button>
        </form>
        <form action={deleteTestBrands}>
          <Button type="submit" variant="outline">Delete my test brands</Button>
        </form>
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-medium">Brands you can see ({brands?.length ?? 0})</h2>
        {error && <p className="text-sm text-destructive">Error: {error.message}</p>}
        <ul className="space-y-1 text-xs font-mono" data-testid="brands">
          {brands?.map((b) => (
            <li key={b.id}>
              {b.id} · {b.domain} · {b.owner_id === userId ? "mine" : `OTHER OWNER ${b.owner_id}`}
            </li>
          ))}
        </ul>
      </section>

      <form className="space-y-2" method="get">
        <label className="block text-sm font-medium" htmlFor="probe">
          Read a brand by id (paste one from another browser)
        </label>
        <div className="flex gap-2">
          <input
            id="probe"
            name="probe"
            defaultValue={probeId}
            className="flex-1 rounded-md border px-2 py-1 font-mono text-xs"
          />
          <Button type="submit" variant="outline">Read</Button>
        </div>
        {probeResult && (
          <p className="text-sm" data-testid="probe-result">
            {probeResult.error
              ? `Error: ${probeResult.error.message}`
              : probeResult.data
                ? `Visible: ${probeResult.data.domain}`
                : "Not visible (RLS hid it, or it does not exist)."}
          </p>
        )}
      </form>
    </div>
  );
}
