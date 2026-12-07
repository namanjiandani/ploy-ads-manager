-- R10-1 (#155): Brand → Product → Ad, expand step (spec §3.6, R10 D11).
-- Additive only. The deployed campaign app reads and writes nothing whose
-- shape changes here: it keeps writing campaign_id, and the new columns are
-- nullable until the contract migration.

-- ---------------------------------------------------------------------------
-- Enum (§3.3)
-- ---------------------------------------------------------------------------
create type public.run_status as enum ('briefing', 'review', 'generated', 'cancelled');

-- ---------------------------------------------------------------------------
-- Saved artifacts (R10 D5): reusable Create ad settings, product-agnostic.
-- ---------------------------------------------------------------------------
create table public.ad_artifacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  brand_id uuid not null references public.brands on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  goal_preset text check (goal_preset in ('launch', 'sale', 'seasonal', 'evergreen')),
  goal text,
  offer jsonb,
  ideas_count smallint not null default 3 check (ideas_count between 1 and 6),
  preferred_angles public.ad_angle[] not null default '{}',
  rules text[] not null default '{}',
  archived_at timestamptz
);

-- Unique among the brand's active artifacts, ignoring case.
create unique index ad_artifacts_active_name_idx
  on public.ad_artifacts (brand_id, lower(btrim(name))) where archived_at is null;
create index on public.ad_artifacts (owner_id);

-- ---------------------------------------------------------------------------
-- Runs (R10 D1, D4): one Create ad on one product, with a settings snapshot.
-- ---------------------------------------------------------------------------
create table public.ad_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  brand_id uuid not null references public.brands on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  artifact_id uuid references public.ad_artifacts on delete set null,
  parent_run_id uuid references public.ad_runs on delete set null,
  status public.run_status not null default 'briefing',
  goal_preset text check (goal_preset in ('launch', 'sale', 'seasonal', 'evergreen')),
  goal text,
  offer jsonb,
  ideas_count smallint not null default 3 check (ideas_count between 1 and 6),
  preferred_angles public.ad_angle[] not null default '{}',
  rules text[] not null default '{}',
  reference_image_url text,
  exclude_angles public.ad_angle[] not null default '{}'
);

create index on public.ad_runs (brand_id, product_id, created_at);
create index on public.ad_runs (owner_id);
create index on public.ad_runs (product_id);
create index on public.ad_runs (artifact_id);
create index on public.ad_runs (parent_run_id);

create trigger set_updated_at before update on public.ad_artifacts for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.ad_runs for each row execute function public.set_updated_at();

-- RLS, same policies as every other table (§3.5).
do $$
declare
  t text;
begin
  foreach t in array array['ad_artifacts', 'ad_runs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format(
      'create policy "owner can select" on public.%I for select to authenticated using ((select auth.uid()) = owner_id)', t);
    execute format(
      'create policy "owner can insert" on public.%I for insert to authenticated with check ((select auth.uid()) = owner_id)', t);
    execute format(
      'create policy "owner can update" on public.%I for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t);
    execute format(
      'create policy "owner can delete" on public.%I for delete to authenticated using ((select auth.uid()) = owner_id)', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- brand_id / run_id on briefs, ads and feedback. Nullable until contract.
-- ---------------------------------------------------------------------------
alter table public.briefs
  add column brand_id uuid references public.brands on delete cascade,
  add column run_id uuid references public.ad_runs on delete cascade,
  alter column campaign_id drop not null;

alter table public.ads
  add column brand_id uuid references public.brands on delete cascade,
  add column run_id uuid references public.ad_runs on delete cascade,
  alter column campaign_id drop not null;

alter table public.feedback
  add column brand_id uuid references public.brands on delete cascade,
  alter column campaign_id drop not null;

create index on public.briefs (brand_id);
create index on public.briefs (run_id);
create index on public.ads (brand_id, created_at);
create index on public.ads (run_id);
create index on public.feedback (brand_id);

-- ---------------------------------------------------------------------------
-- Chats: one per run (run session) or per ad (ad session) [R10 D2].
-- Legacy brand chats have neither. While they exist, a partial unique index
-- keeps "one legacy chat per brand", which the campaign app relies on.
-- ---------------------------------------------------------------------------
alter table public.chats
  drop constraint chats_brand_id_key,
  add column run_id uuid unique references public.ad_runs on delete cascade,
  add column ad_id uuid unique references public.ads on delete cascade,
  add constraint chats_one_subject check (num_nonnulls(run_id, ad_id) <= 1);

create unique index chats_legacy_brand_idx on public.chats (brand_id)
  where run_id is null and ad_id is null;
create index on public.chats (brand_id);

-- ---------------------------------------------------------------------------
-- Research claim (§5.4).
-- ---------------------------------------------------------------------------
alter table public.brands add column research_claimed_at timestamptz;

-- ---------------------------------------------------------------------------
-- Realtime (§3.4): run status drives the product cards' status line.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.ad_runs;

-- ---------------------------------------------------------------------------
-- Backfill (§3.6). Idempotent: run it as often as you like.
-- One run per (campaign, product) that has briefs. A group that already has
-- a run (any of its briefs carries run_id) reuses it, so briefs the campaign
-- app writes later join the same run.
-- ---------------------------------------------------------------------------
create function public.r10_backfill()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g record;
  rid uuid;
begin
  for g in
    select b.campaign_id, b.product_id, c.brand_id, c.owner_id,
           c.goal, c.goal_preset, c.offer, c.ideas_per_product,
           min(b.created_at) as first_at
    from public.briefs b
    join public.campaigns c on c.id = b.campaign_id
    where b.campaign_id is not null
    group by b.campaign_id, b.product_id, c.brand_id, c.owner_id,
             c.goal, c.goal_preset, c.offer, c.ideas_per_product
  loop
    select b.run_id into rid
    from public.briefs b
    where b.campaign_id = g.campaign_id and b.product_id = g.product_id
      and b.run_id is not null
    limit 1;

    if rid is null then
      insert into public.ad_runs (
        owner_id, created_at, brand_id, product_id, status,
        goal_preset, goal, offer, ideas_count, rules
      ) values (
        g.owner_id, g.first_at, g.brand_id, g.product_id,
        case when exists (
          select 1 from public.ads a
          where a.campaign_id = g.campaign_id and a.product_id = g.product_id
        ) then 'generated'::public.run_status else 'review'::public.run_status end,
        g.goal_preset, g.goal, g.offer, g.ideas_per_product,
        coalesce((
          select array_agg(n.text order by n.created_at)
          from public.standing_notes n
          where n.campaign_id = g.campaign_id and n.status = 'active'
        ), '{}')
      )
      returning id into rid;
    end if;

    update public.briefs
    set brand_id = g.brand_id, run_id = rid
    where campaign_id = g.campaign_id and product_id = g.product_id
      and (run_id is null or brand_id is null);
  end loop;

  update public.ads a
  set brand_id = b.brand_id, run_id = b.run_id
  from public.briefs b
  where b.id = a.brief_id and b.run_id is not null
    and (a.run_id is null or a.brand_id is null);

  -- A run whose ads arrived after it was backfilled as 'review'.
  update public.ad_runs r
  set status = 'generated'
  where r.status = 'review'
    and exists (select 1 from public.ads a where a.run_id = r.id);

  update public.feedback f
  set brand_id = c.brand_id
  from public.campaigns c
  where c.id = f.campaign_id and f.brand_id is null;
end;
$$;

revoke all on function public.r10_backfill() from public, anon, authenticated;

-- The updated_at trigger is off while backfilling: these rows didn't change
-- for the user, and updated_at feeds "last activity".
alter table public.briefs disable trigger set_updated_at;
alter table public.ads disable trigger set_updated_at;
select public.r10_backfill();
alter table public.briefs enable trigger set_updated_at;
alter table public.ads enable trigger set_updated_at;
