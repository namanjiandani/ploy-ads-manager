-- R11 (#295): campaigns with ready-made ads and a text layer, expand step
-- (spec §3.7). Additive only: the deployed R10 app keeps working while this
-- is applied. The contract step (dropping runs, artifacts and default_cta)
-- deletes data and waits for the owner.

create type public.campaign_status as enum ('writing', 'review', 'live', 'failed');
alter type public.feedback_route add value if not exists 'text';

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  brand_id uuid not null references public.brands on delete cascade,
  origin text not null default 'prompt' check (origin in ('suggested', 'prompt')),
  status public.campaign_status not null default 'writing',
  title text not null,
  description text not null default '',
  -- The user's own words; every later scene for this campaign sees them.
  prompt text,
  goal text,
  offer jsonb,
  rules text[] not null default '{}',
  placement text not null default 'website' check (placement in ('website', 'instagram')),
  -- 1-3 for suggested campaigns.
  position smallint,
  error text
);
create index on public.campaigns (brand_id, created_at);
create index on public.campaigns (owner_id);

create table public.campaign_products (
  campaign_id uuid not null references public.campaigns on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  position smallint not null default 0,
  primary key (campaign_id, product_id)
);
create index on public.campaign_products (product_id);
create index on public.campaign_products (owner_id);

create trigger set_updated_at before update on public.campaigns for each row execute function public.set_updated_at();

do $$
declare
  t text;
begin
  foreach t in array array['campaigns', 'campaign_products']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy "owner can select" on public.%I for select to authenticated using ((select auth.uid()) = owner_id)', t);
    execute format('create policy "owner can insert" on public.%I for insert to authenticated with check ((select auth.uid()) = owner_id)', t);
    execute format('create policy "owner can update" on public.%I for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t);
    execute format('create policy "owner can delete" on public.%I for delete to authenticated using ((select auth.uid()) = owner_id)', t);
  end loop;
end;
$$;

alter publication supabase_realtime add table public.campaigns;

alter table public.briefs
  add column campaign_id uuid references public.campaigns on delete cascade,
  alter column run_id drop not null;
create index on public.briefs (campaign_id);

alter table public.ads
  add column campaign_id uuid references public.campaigns on delete cascade,
  alter column run_id drop not null,
  -- True: the text is a layer over the picture. False: it is drawn in (before R11).
  add column layered boolean not null default false,
  add column headline text,
  add column cta text,
  add column show_price boolean not null default false,
  add column text_tone text not null default 'dark' check (text_tone in ('dark', 'light')),
  add column text_by_user boolean not null default false,
  -- A brand edit is rewriting this ad's text; and the text before it, for Undo.
  add column text_updating_at timestamptz,
  add column text_before jsonb,
  -- The finished PNG, with the text in it.
  add column final_path text,
  add column final_url text;
create index on public.ads (campaign_id);

alter table public.ai_calls add column campaign_id uuid references public.campaigns on delete set null;
create index on public.ai_calls (campaign_id);

alter table public.brands
  add column screenshot_url text,
  add column starter_claimed_at timestamptz;

alter table public.brand_kits
  -- { family, weight, url, widths }: the heading font as the text layer uses it.
  add column ad_font jsonb,
  -- Set when the picture style changes and unapproved ads still show the old one.
  add column picture_style_changed_at timestamptz;

-- Every run with ads becomes a campaign with the run's id (old ?run= links).
-- Idempotent: run again after the R11 app is live.
create function public.r11_backfill()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.campaigns (id, owner_id, created_at, brand_id, origin, status, title, prompt, goal, offer, rules, placement)
  select r.id, r.owner_id, r.created_at, r.brand_id, 'prompt', 'live',
         left(coalesce(nullif(btrim(a.name), ''), p.title), 60),
         r.direction, r.goal, r.offer, r.rules, coalesce(r.placement, 'website')
  from public.ad_runs r
  join public.products p on p.id = r.product_id
  left join public.ad_artifacts a on a.id = r.artifact_id
  where exists (select 1 from public.ads x where x.run_id = r.id)
  on conflict (id) do nothing;

  insert into public.campaign_products (campaign_id, product_id, owner_id)
  select r.id, r.product_id, r.owner_id
  from public.ad_runs r
  join public.campaigns c on c.id = r.id
  on conflict do nothing;

  update public.briefs b set campaign_id = b.run_id
  where b.campaign_id is null and exists (select 1 from public.campaigns c where c.id = b.run_id);

  update public.ads a
  set campaign_id = a.run_id,
      headline = coalesce(v.brief_snapshot->>'headline', b.headline),
      cta = coalesce(v.brief_snapshot->>'cta', b.cta),
      show_price = coalesce((v.brief_snapshot->>'show_price')::boolean, b.show_price)
  from public.briefs b, public.ads x
  left join public.ad_versions v on v.id = x.current_version_id
  where x.id = a.id and b.id = a.brief_id and a.campaign_id is null and not a.layered
    and exists (select 1 from public.campaigns c where c.id = a.run_id);

  -- Brands already in use never get surprise starter campaigns.
  update public.brands b set starter_claimed_at = now()
  where b.starter_claimed_at is null
    and exists (select 1 from public.brand_kits k where k.brand_id = b.id and k.kit_status = 'approved')
    and exists (select 1 from public.ads a where a.brand_id = b.id);
end;
$$;
revoke all on function public.r11_backfill() from public, anon, authenticated;

alter table public.briefs disable trigger set_updated_at;
alter table public.ads disable trigger set_updated_at;
alter table public.brands disable trigger set_updated_at;
select public.r11_backfill();
alter table public.briefs enable trigger set_updated_at;
alter table public.ads enable trigger set_updated_at;
alter table public.brands enable trigger set_updated_at;
