import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 p-8">
      <h1 className="text-2xl font-semibold">Ploy Ads Manager</h1>
      <p className="text-muted-foreground">
        Store URL in, 9:16 image ads out. Scaffold only; product features come
        next.
      </p>
      <Link href="/storage-check" className="text-sm underline">
        Storage round-trip check
      </Link>
      <Link href="/auth-check" className="text-sm underline">
        Auth and RLS check
      </Link>
    </main>
  );
}
