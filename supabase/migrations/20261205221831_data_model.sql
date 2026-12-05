-- E1 (#28): the data model from docs/spec.md §3.
-- Every table: uuid id, owner_id (defaults to the signed-in user), created_at.
-- Mutable tables also get updated_at, kept current by a trigger.
-- RLS: the `authenticated` role (which anonymous users have) can select,
-- insert, update and delete only its own rows. `anon` gets no policies and
-- no table privileges. Background jobs use the secret key (bypasses RLS).

-- ---------------------------------------------------------------------------
-- Enums (§3.3)
-- ---------------------------------------------------------------------------
create type public.brand_status as enum ('researching', 'needs_confirmation', 'ready', 'research_failed');
create type public.research_step as enum ('detect', 'catalog', 'branding', 'inferring', 'suggesting', 'done');
create type public.brief_status as enum ('proposed', 'approved', 'discarded');
create type public.ad_angle as enum ('offer', 'problem-solution', 'social-proof', 'lifestyle', 'gift', 'feature');
create type public.ad_status as enum ('queued', 'generating', 'checking_text', 'ready', 'failed');
create type public.version_kind as enum ('generate', 'edit', 'regenerate');
create type public.job_kind as enum ('generate', 'edit', 'regenerate');
create type public.job_status as enum ('queued', 'running', 'succeeded', 'failed');
create type public.feedback_route as enum ('edit', 'regenerate', 'standing_note', 'clarify');
create type public.note_kind as enum ('avoid', 'rule');
create type public.note_status as enum ('active', 'archived');

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ads.status_changed_at drives the "generating for 40 s" label, so it moves
-- whenever status actually changes, whoever writes the row.
create function public.set_status_changed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.status_changed_at = now();
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables (§3.2). Foreign keys cascade from the brand downwards.
-- ---------------------------------------------------------------------------
create table public.brands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  domain text not null,
  store_url text not null,
  platform text not null default 'shopify',
  currency text,
  research_status public.brand_status not null default 'researching',
  research_step public.research_step not null default 'detect',
  research_error text,
  research_warnings text[] not null default '{}',
  unique (owner_id, domain)
);

create table public.brand_kits (
  brand_id uuid primary key references public.brands on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text,
  logo jsonb,
  colors jsonb,
  fonts jsonb,
  one_liner text,
  proof_points jsonb not null default '[]',
  audience jsonb,
  voice jsonb,
  imagery_style text,
  default_cta text,
  set_aside jsonb not null default '[]',
  provenance jsonb not null default '{}',
  sources jsonb not null default '{}',
  research_model text,
  confirmed_at timestamptz
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  brand_id uuid not null references public.brands on delete cascade,
  shopify_id bigint not null,
  handle text not null,
  title text not null,
  product_type text,
  tags text[] not null default '{}',
  price numeric(10, 2),
  compare_at_price numeric(10, 2),
  available boolean not null default true,
  images jsonb not null default '[]',
  page_copy jsonb,
  published_at timestamptz,
  unique (brand_id, shopify_id)
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  brand_id uuid not null references public.brands on delete cascade,
  name text not null,
  goal text,
  offer jsonb
);

create table public.campaign_products (
  campaign_id uuid not null references public.campaigns on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  position int not null default 0,
  reason text,
  primary key (campaign_id, product_id)
);

create table public.briefs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  campaign_id uuid not null references public.campaigns on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  angle public.ad_angle not null,
  headline text not null,
  cta text not null,
  show_price boolean not null default false,
  scene text not null,
  reference_image_url text,
  status public.brief_status not null default 'proposed',
  set_no int not null default 1,
  model text
);

create table public.ads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  campaign_id uuid not null references public.campaigns on delete cascade,
  brief_id uuid not null references public.briefs on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  status public.ad_status not null default 'queued',
  status_changed_at timestamptz not null default now(),
  current_version_id uuid, -- FK added after ad_versions exists
  approved_version_id uuid, -- set means approved and locked [D2.3]
  approved_at timestamptz,
  warning text,
  error text
);

-- Feedback comes before ad_versions because versions point at it.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  ad_id uuid references public.ads on delete cascade, -- null for campaign-level feedback
  campaign_id uuid not null references public.campaigns on delete cascade,
  text text not null,
  route public.feedback_route not null,
  source text not null check (source in ('chat', 'field'))
);

-- Append-only [D1.5]: no updated_at.
create table public.ad_versions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  ad_id uuid not null references public.ads on delete cascade,
  version_no int not null,
  parent_version_id uuid references public.ad_versions on delete set null,
  kind public.version_kind not null,
  model text not null,
  prompt text not null,
  brief_snapshot jsonb not null,
  feedback_id uuid references public.feedback on delete set null,
  instruction text,
  image_path text not null,
  image_url text not null,
  width int,
  height int,
  ocr jsonb,
  cost_usd numeric(10, 4),
  latency_ms int,
  unique (ad_id, version_no)
);

alter table public.ads
  add constraint ads_current_version_id_fkey
    foreign key (current_version_id) references public.ad_versions on delete set null,
  add constraint ads_approved_version_id_fkey
    foreign key (approved_version_id) references public.ad_versions on delete set null;

create table public.standing_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  brand_id uuid not null references public.brands on delete cascade,
  campaign_id uuid references public.campaigns on delete cascade, -- null means brand-wide
  kind public.note_kind not null,
  text text not null,
  status public.note_status not null default 'active',
  feedback_id uuid references public.feedback on delete set null
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ad_id uuid not null references public.ads on delete cascade,
  kind public.job_kind not null,
  status public.job_status not null default 'queued',
  input jsonb not null default '{}',
  attempts jsonb not null default '[]',
  started_at timestamptz,
  heartbeat_at timestamptz,
  finished_at timestamptz,
  error text,
  result_version_id uuid references public.ad_versions on delete set null
);

create table public.chats (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  brand_id uuid not null unique references public.brands on delete cascade -- one chat per brand
);

-- parts and metadata are json, not jsonb: json keeps key order, which the
-- prompt cache needs [R4 §5].
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  chat_id uuid not null references public.chats on delete cascade,
  message_id text not null, -- from the AI SDK's createIdGenerator
  role text not null,
  parts json not null,
  metadata json,
  unique (chat_id, message_id)
);

-- ---------------------------------------------------------------------------
-- Indexes: owner_id on every table (RLS filters on it), foreign keys the app
-- looks up by, and the stale-job sweep. Unique constraints above already
-- index brands(owner_id, domain), products(brand_id, shopify_id),
-- chats(brand_id), chat_messages(chat_id, message_id), ad_versions(ad_id, version_no).
-- ---------------------------------------------------------------------------
create index on public.brand_kits (owner_id);
create index on public.products (owner_id);
create index on public.campaigns (owner_id);
create index on public.campaigns (brand_id);
create index on public.campaign_products (owner_id);
create index on public.campaign_products (product_id);
create index on public.briefs (owner_id);
create index on public.briefs (campaign_id);
create index on public.briefs (product_id);
create index on public.ads (owner_id);
create index on public.ads (campaign_id);
create index on public.ads (brief_id);
create index on public.ads (product_id);
create index on public.feedback (owner_id);
create index on public.feedback (campaign_id);
create index on public.feedback (ad_id);
create index on public.ad_versions (owner_id);
create index on public.ad_versions (parent_version_id);
create index on public.ad_versions (feedback_id);
create index on public.standing_notes (owner_id);
create index on public.standing_notes (brand_id);
create index on public.standing_notes (campaign_id);
create index on public.standing_notes (feedback_id);
create index on public.jobs (owner_id);
create index on public.jobs (ad_id);
create index on public.jobs (result_version_id);
create index on public.jobs (status, heartbeat_at); -- sweepStaleJobs (§5.3)
create index on public.chats (owner_id);
create index on public.chat_messages (owner_id);
create index on public.chat_messages (chat_id, created_at);

-- ---------------------------------------------------------------------------
-- updated_at and status_changed_at triggers
-- ---------------------------------------------------------------------------
create trigger set_updated_at before update on public.brands for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.brand_kits for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.products for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.campaigns for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.campaign_products for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.briefs for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.ads for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.standing_notes for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.jobs for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.chats for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.chat_messages for each row execute function public.set_updated_at();
create trigger set_status_changed_at before update on public.ads for each row execute function public.set_status_changed_at();

-- ---------------------------------------------------------------------------
-- Privileges and RLS (§3.5)
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'brands', 'brand_kits', 'products', 'campaigns', 'campaign_products',
    'briefs', 'ads', 'feedback', 'ad_versions', 'standing_notes', 'jobs',
    'chats', 'chat_messages'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);

    -- (select auth.uid()) is evaluated once per query instead of once per row.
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
-- Realtime (§3.4). Realtime applies RLS, so each visitor gets only their rows.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.ads, public.ad_versions, public.brands;
