import { Suspense } from "react";
import { BrandCard, type BrandCardData } from "@/components/home/brand-card";
import { relativeTime } from "@/lib/relative-time";
import { SaveYourWork, type Account } from "@/components/home/save-your-work";
import { StartBrandForm } from "@/components/home/start-brand-form";
import { isSharedWorkspace } from "@/lib/demo-workspace";
import { createClient } from "@/lib/supabase/server";

// startBrand (a Server Action on this page) runs research in after() (spec
// §5.4), within this budget.
export const maxDuration = 300;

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
  const [brands, email] = await Promise.all([loadBrands(), loadEmail()]);
  // R7 D10: an empty Home in a new browser is where "Save your work" matters most.
  // Hidden while everyone shares the demo workspace (#133); null hides it.
  const account: Account | null = isSharedWorkspace() ? null : { email, brandNames: brands.map((b) => b.name) };
  if (brands.length === 0) return <EmptyState account={account} />;

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h1 className="font-display text-4xl sm:text-5xl">Make ads for a store</h1>
        <StartBrandForm />
      </section>
      <section className="space-y-3">
        <h2 className="eyebrow">Your brands</h2>
        <ul className="grid gap-3">
          {brands.map((brand) => (
            <li key={brand.id}>
              <BrandCard brand={brand} />
            </li>
          ))}
        </ul>
      </section>
      {account && <SaveYourWork account={account} />}
    </div>
  );
}

function EmptyState({ account }: { account: Account | null }) {
  const steps = [
    ["Read", "We read your store"],
    ["Check", "You check the brand"],
    ["Approve", "You approve the ads"],
  ];
  return (
    <div className="flex flex-1 flex-col justify-center gap-8 pb-16">
      <h1 className="font-display text-5xl text-balance sm:text-7xl">Turn your store into ads you&apos;d actually run.</h1>
      <StartBrandForm autoFocus />
      <ol className="flex flex-col gap-3 text-sm sm:flex-row sm:gap-8">
        {steps.map(([label, step]) => (
          <li key={label} className="flex flex-col gap-0.5">
            <span className="eyebrow">{label}</span>
            {step}
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">Shopify stores only for now.</p>
      {account && <SaveYourWork account={account} />}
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

/** The linked email (R7 D10), or null while the workspace is anonymous. */
async function loadEmail(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims || claims.is_anonymous) return null;
  return typeof claims.email === "string" && claims.email ? claims.email : null;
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
      "id, domain, research_status, updated_at, brand_kits(name, logo, kit_status), campaigns(id, name, created_at, archived_at, ads(status, approved_version_id, status_changed_at))",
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
        kitStatus: b.brand_kits?.kit_status ?? null,
        // R7 D8: archived campaigns aren't linked from Home.
        campaigns: b.campaigns
          .filter((c) => !c.archived_at)
          .sort((x, y) => y.created_at.localeCompare(x.created_at))
          .slice(0, 3)
          .map((c) => ({ id: c.id, name: c.name })),
      };
    })
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}
