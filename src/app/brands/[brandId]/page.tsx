import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

// Placeholder workspace so a new brand has somewhere to land. E3 (#30)
// replaces this with the chat + work panel layout and starts research here.
export default function BrandPage({ params }: PageProps<"/brands/[brandId]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← All brands
      </Link>
      <Suspense fallback={<div className="h-16 animate-pulse rounded-lg bg-muted" />}>
        <BrandHeader params={params} />
      </Suspense>
    </main>
  );
}

async function BrandHeader({ params }: Pick<PageProps<"/brands/[brandId]">, "params">) {
  const { brandId } = await params;
  const supabase = await createClient();
  const { data: brand } = await supabase
    .from("brands")
    .select("domain, store_url, brand_kits(name)")
    .eq("id", brandId)
    .maybeSingle();
  if (!brand) notFound();

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">
        {brand.brand_kits?.name ?? brand.domain}
      </h1>
      <p className="text-sm text-muted-foreground">
        <a href={brand.store_url} target="_blank" rel="noreferrer" className="hover:underline">
          {brand.domain}
        </a>
      </p>
      <p className="text-sm text-muted-foreground">
        Brand created. The workspace, where the agent researches the store, is
        coming next.
      </p>
    </div>
  );
}
