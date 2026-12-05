import { Suspense } from "react";
import { BrandCard, relativeTime, type BrandCardData } from "@/components/home/brand-card";
import { StartBrandForm } from "@/components/home/start-brand-form";
import { createClient } from "@/lib/supabase/server";

// Home (spec §1.2): the URL input, and the visitor's brands once they have any.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-10 sm:px-6 sm:py-16">
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>
    </main>
  );
}

async function HomeContent() {
  const brands = await loadBrands();
  if (brands.length === 0) return <EmptyState />;

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Make ads for a store</h1>
        <StartBrandForm />
      </section>
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Your brands</h2>
        <ul className="grid gap-3">
          {brands.map((brand) => (
            <li key={brand.id}>
              <BrandCard brand={brand} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function EmptyState() {
  const steps = ["We read your store", "you check the brand", "you approve ads"];
  return (
    <div className="flex flex-1 flex-col justify-center gap-8 pb-16">
      <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        Turn your store into ads you&apos;d actually run.
      </h1>
      <StartBrandForm autoFocus />
      <ol className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:gap-0">
        {steps.map((step, i) => (
          <li key={step} className="flex items-center">
            <span className="mr-2 flex size-5 items-center justify-center rounded-full border text-xs">
              {i + 1}
            </span>
            {i === 0 ? step : step.charAt(0).toUpperCase() + step.slice(1)}
            {i < steps.length - 1 && (
              <span aria-hidden className="mx-3 hidden sm:inline">
                →
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">Shopify stores only for now.</p>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex flex-1 flex-col justify-center gap-8 pb-16" aria-busy>
      <div className="h-24 w-3/4 animate-pulse rounded-lg bg-muted" />
      <div className="h-11 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}

/** The visitor's brands, newest activity first. RLS limits this to their own. */
async function loadBrands(): Promise<BrandCardData[]> {
  const supabase = await createClient();
  // First visit: no session until AnonymousSignIn finishes and refreshes.
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub) return [];

  const { data, error } = await supabase
    .from("brands")
    .select(
      "id, domain, research_status, updated_at, brand_kits(name, logo), campaigns(ads(status, approved_version_id, status_changed_at))",
    );
  if (error) {
    console.error("Home: loading brands failed", error);
    return [];
  }

  const now = Date.now();
  return data
    .map((b) => {
      const ads = b.campaigns.flatMap((c) => c.ads);
      const logo = b.brand_kits?.logo as { url?: string } | null;
      const lastActivity = new Date(
        Math.max(...[b.updated_at, ...ads.map((a) => a.status_changed_at)].map(Date.parse)),
      ).toISOString();
      return {
        id: b.id,
        name: b.brand_kits?.name ?? b.domain,
        domain: b.domain,
        logoUrl: typeof logo?.url === "string" ? logo.url : null,
        researchStatus: b.research_status,
        // "Ready" means ready for review: approved ads are counted apart.
        readyCount: ads.filter((a) => a.status === "ready" && !a.approved_version_id).length,
        approvedCount: ads.filter((a) => a.approved_version_id).length,
        lastActivity,
        lastActivityLabel: relativeTime(lastActivity, now),
      };
    })
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}
